// Read one uncompressed or deflated MuseScore document from the ZIP directory.
// Never extract filenames to disk. Cap expanded data even if a ZIP entry lies.
const limit = 12 * 1024 * 1024;
const decode = new TextDecoder();
async function unzipScore(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (i) => v.getUint16(i, true),
    u32 = (i) => v.getUint32(i, true);
  let end = bytes.length - 22;
  while (end >= 0 && end >= bytes.length - 65557 && u32(end) !== 0x06054b50)
    end--;
  if (end < 0 || u32(end) !== 0x06054b50)
    throw Error("无法识别这个压缩文件，请从 MuseScore 重新保存。");
  let at = u32(end + 16);
  for (let i = 0; i < u16(end + 10); i++) {
    if (u32(at) !== 0x02014b50) break;
    const len = u16(at + 28);
    const name = decode.decode(bytes.subarray(at + 46, at + 46 + len));
    if (/^(?!META-INF\/)[^/]+\.(mscx|musicxml|xml)$/i.test(name)) {
      const offset = u32(at + 42),
        method = u16(at + 10),
        size = u32(at + 20);
      if (u32(offset) !== 0x04034b50 || u32(at + 24) > limit || u16(at + 8) & 1)
        break;
      const begin = offset + 30 + u16(offset + 26) + u16(offset + 28);
      const body = bytes.slice(begin, begin + size);
      if (method === 0) return decode.decode(body);
      if (method !== 8) break;
      let stream;
      try {
        stream = new DecompressionStream("deflate-raw");
      } catch {
        throw Error("浏览器无法解压，请改用 .mscx 文件。");
      }
      const reader = new Blob([body]).stream().pipeThrough(stream).getReader();
      const blocks = [];
      let n = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        n += value.length;
        if (n > limit) {
          await reader.cancel();
          throw Error("解压后乐谱过大。");
        }
        blocks.push(value);
      }
      if (n !== u32(at + 24)) break;
      return new Blob(blocks).text();
    }
    at += 46 + len + u16(at + 30) + u16(at + 32);
  }
  throw Error("未找到可读取的 MuseScore 主谱。");
}
// Every importer fills the same plain score, then assemble() turns it into the
// song the player already understands. Time is counted in sixteenths and may be
// fractional inside a bar (tuplets, 32nds). Unknown marks are skipped, not fatal.
//   bars:   { len, key, meter: [n, d] | null, double }
//   tempo:  [bar, bpm, word, offset?]
//   staves: { name, hint, size, clef, drums, bars: [[event]] }
//   event:  { at, d, n, v, rest, hidden, notes: [{ p, line, acc, out, into }],
//             words: [[verse, text]], slur, tup: [count, id] }      n = printed value, d = sounding
const sixteenths = {
  longa: 64,
  breve: 32,
  whole: 16,
  half: 8,
  quarter: 4,
  eighth: 2,
  "16th": 1,
  "32nd": 0.5,
  "64th": 0.25,
  "128th": 0.125,
};
const near = (a, b) => Math.abs(a - b) < 0.01;
const tidy = (n) => Math.round(n * 1e4) / 1e4;
const printed = (type, dots) => sixteenths[type] * (2 - 2 ** -dots);
const barsLimit = 1000;

function parseXML(xml, title) {
  // MusicXML files normally name a public DTD. Drop that line, refuse entities.
  const text = xml.replace(/<!DOCTYPE[^>[]*>/i, "");
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error("不支持带外部声明的文件。");
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.querySelector("parsererror")) throw Error("乐谱格式不正确。");
  const score = doc.querySelector("museScore > Score");
  if (score) return assemble(fromMuseScore(score), title);
  if (doc.documentElement.tagName === "score-partwise")
    return assemble(fromMusicXML(doc.documentElement), title);
  throw Error("乐谱格式不正确。");
}
const many = (el, tag) =>
  Array.from(el?.children || []).filter((n) => n.tagName === tag);
const val = (el, path) => el?.querySelector(path)?.textContent?.trim() || "";

function fromMuseScore(score) {
  const staves = many(score, "Staff"),
    grid = staves.map((s) => many(s, "Measure")),
    skipped = new Set();
  if (!staves.length || !grid[0].length) throw Error("乐谱格式不正确。");
  if (!grid.some((g) => g.some((m) => many(m, "voice").length)))
    throw Error("这份谱由较旧的 MuseScore 保存，请用新版打开后重新保存。");
  if (grid[0].length > barsLimit) throw Error("支持 1 到 1000 小节的谱子。");
  const fraction = (s) => {
    const [a, b] = String(s).split("/").map(Number);
    return a && b ? (a / b) * 16 : 0;
  };
  // Walk one voice, calling visit(element, tag, at, d, extra). Returns its length.
  let tupletId = 0;
  function walk(voice, barLength, visit) {
    let at = 0;
    const stack = [];
    for (const el of voice.children) {
      const tag = el.tagName,
        scale = stack.at(-1)?.scale ?? 1;
      if (tag === "Tuplet") {
        const actual = Number(val(el, "actualNotes")) || 1,
          normal = Number(val(el, "normalNotes")) || 1;
        stack.push({
          scale: (scale * normal) / actual,
          tup: [actual, ++tupletId],
        });
      } else if (tag === "endTuplet") stack.pop();
      else if (tag === "location") at += fraction(val(el, "fractions"));
      else if (tag === "Chord" || tag === "Rest") {
        if (
          Array.from(el.children).some((c) =>
            /^(acciaccatura|appoggiatura|grace)/.test(c.tagName),
          )
        ) {
          skipped.add("装饰音");
          continue;
        }
        const type = val(el, "durationType"),
          whole = type === "measure",
          n = whole ? 16 : printed(type, Number(val(el, "dots")) || 0);
        if (!Number.isFinite(n)) continue;
        const d = whole
          ? fraction(val(el, "duration")) || barLength
          : n * scale;
        visit(el, tag, at, d, { n, tup: stack.at(-1)?.tup });
        at += d;
      } else visit(el, tag, at, 0, {});
    }
    return at;
  }
  const bars = [];
  let key = 0,
    meter = [4, 4];
  grid[0].forEach((first, m) => {
    const sig = first.querySelector("TimeSig"),
      keySig = first.querySelector("KeySig"),
      given = fraction(first.getAttribute("len"));
    if (keySig)
      key = Number(val(keySig, "concertKey") || val(keySig, "accidental")) || 0;
    let declared = meter;
    if (sig)
      declared = [Number(val(sig, "sigN")) || 4, Number(val(sig, "sigD")) || 4];
    const nominal = (declared[0] * 16) / declared[1];
    let len = given || nominal;
    if (!given)
      for (const g of grid)
        for (const v of many(g[m], "voice"))
          len = Math.max(
            len,
            walk(v, 0, () => {}),
          );
    // A signature that contradicts the real bar length is a leftover: ignore it.
    if (sig && (m === 0 || near(nominal, len))) meter = declared;
    bars.push({
      len: Math.ceil(len - 0.01),
      key,
      meter,
      double: many(first, "voice").some((v) =>
        many(v, "BarLine").some((b) => val(b, "subtype") === "double"),
      ),
    });
  });
  const groups = [];
  for (const p of many(score, "Part")) {
    const inner = many(p, "Staff"),
      size = inner.length || 1,
      long = val(p, "Instrument > longName"),
      track = val(p, "trackName");
    for (let i = 0; i < size; i++)
      groups.push({
        size,
        name: knownVoice(long) || !knownVoice(track) ? long || track : track,
        hint: /^voice\./.test(val(p, "Instrument > instrumentId")),
        drums: val(p, "Instrument > useDrumset") === "1",
        kit: new Map(
          Array.from(p.querySelectorAll("Instrument > Drum")).map((d) => [
            Number(d.getAttribute("pitch")),
            { line: 8 - Number(val(d, "line")), head: val(d, "head") },
          ]),
        ),
        clef: val(inner[i], "defaultClef"),
      });
  }
  const tempos = staves.map(() => []);
  const starts = [0];
  for (const b of bars) starts.push(starts.at(-1) + b.len);
  const result = staves.map((staff, j) => {
    // Octave lines move the sound but not the pitch written in the file.
    const octaves = [];
    grid[j].slice(0, bars.length).forEach((measure, m) =>
      many(measure, "voice").forEach((v) =>
        walk(v, bars[m].len, (el, tag, at) => {
          if (tag !== "Spanner" || el.getAttribute("type") !== "Ottava") return;
          const shift = { "8va": 1, "8vb": -1, "15ma": 2, "15mb": -2 }[
            val(el, "Ottava > subtype")
          ];
          if (!shift) return;
          const to = m + (Number(val(el, "next > location > measures")) || 0);
          octaves.push({
            shift,
            from: starts[m] + at,
            to:
              (starts[to] ?? starts.at(-1)) +
              at +
              fraction(val(el, "next > location > fractions")),
          });
        }),
      ),
    );
    const info = groups[j] || { size: 1, name: "" };
    return {
      ...info,
      clef: val(grid[j][0], "Clef > concertClefType") || info.clef || "",
      bars: bars.map((bar, m) => {
        const events = [];
        many(grid[j][m], "voice").forEach((voice, v) =>
          walk(voice, bar.len, (el, tag, at, d, extra) => {
            if (tag === "Tempo") {
              const bpm = Math.round(Number(val(el, "tempo")) * 60);
              if (bpm > 0)
                tempos[j].push([
                  m,
                  bpm,
                  val(el, "text")
                    .replace(/metNote\S*.*$/, "")
                    .split("(")[0]
                    .trim()
                    .slice(0, 24),
                  Math.floor(at),
                ]);
            }
            if (tag === "Rest")
              events.push({
                at,
                d,
                v,
                ...extra,
                rest: true,
                hidden: val(el, "visible") === "0",
              });
            if (tag !== "Chord") return;
            const has = (n, kind, dir) =>
              !!n.querySelector('Spanner[type="' + kind + '"] > ' + dir);
            const notes = many(el, "Note")
              .map((note) => {
                const p = Number(val(note, "pitch")),
                  tpc = Number(val(note, "tpc") || 14),
                  step = ((((tpc - 14) * 4) % 7) + 7) % 7;
                return {
                  p,
                  line:
                    Math.round((p - [0, 2, 4, 5, 7, 9, 11][step]) / 12) * 7 +
                    step,
                  acc:
                    {
                      accidentalFlat: "♭",
                      accidentalNatural: "♮",
                      accidentalSharp: "♯",
                      accidentalDoubleSharp: "×",
                      accidentalDoubleFlat: "♭♭",
                    }[val(note, "Accidental > subtype")] || "",
                  out: has(note, "Tie", "next"),
                  into: has(note, "Tie", "prev"),
                };
              })
              .filter((n) => Number.isInteger(n.p) && n.p > 0 && n.p < 128);
            if (!notes.length) return;
            events.push({
              at,
              d,
              v,
              ...extra,
              notes,
              words: many(el, "Lyrics").map((l) => [
                Number(val(l, "no")) || 0,
                syllable(val(l, "text"), val(l, "syllabic")),
              ]),
              slur: 4 * has(el, "Slur", "next") + 8 * has(el, "Slur", "prev"),
            });
          }),
        );
        for (const e of events) {
          if (info.drums)
            e.notes = e.notes?.map((n) => drumNote(n.p, info.kit.get(n.p)));
          const at = starts[m] + e.at + 0.01,
            line = octaves.find((o) => at >= o.from && at < o.to);
          if (line && e.notes)
            e.notes = e.notes.map((n) => {
              const p = n.p + 12 * line.shift;
              // Stay on the piano keyboard.
              return p < 21 || p > 108
                ? n
                : { ...n, p, line: n.line + 7 * line.shift };
            });
        }
        return events;
      }),
    };
  });
  return {
    bars,
    staves: result,
    tempo: tempos.find((t) => t.length) || [],
    skipped,
    repeats: !!score.querySelector(
      'Measure > startRepeat, Measure > endRepeat, Spanner[type="Volta"], Measure > Jump, Measure > voice > Jump',
    ),
  };
}

const syllable = (text, place) =>
  text && ["begin", "middle"].includes(place) ? text + "-" : text;
// Percussion is written by position and head shape instead of pitch.
const drumNote = (p, place) => ({
  p,
  out: false,
  into: false,
  line: 37 + (place?.line ?? 5),
  acc: /cross|^x$/.test(place?.head)
    ? "x"
    : /circle/.test(place?.head)
      ? "o"
      : "",
});
const beatbox =
  /\bv\.?p\b|beat\s?box|vocal perc|mouth perc|口技|人声打击|人聲打擊/i;
// Scores often carry numbered notation as a first line of lyrics.
const numbered = /^[#b♯♭♮n]?[0-7][.·•・,'’\-_]*$/;

const choirNames = [
  [/sopran|女高/i, "女高声部"],
  [/\balto?\b|contralto|女低/i, "女低声部"],
  [/tenor|男高/i, "男高声部"],
  [/\bbass\b|男低/i, "男低声部"],
];
const instrument =
  /sax|guitar|clarinet|flute|recorder|trombone|drum|tuba|horn|trumpet|piano|organ|violin|viola|cello|string|synth|bells|钢琴|吉他|提琴|鼓/i;
const singing =
  /\bsolo|\bvo(x|ice|cal)|\blead\b|descant|choir|chorus|sing|\bbariton|\bmezzo|人声|独唱|领唱|合唱|声部|女声|男声|童声/i;
const sings = (name) =>
  !!name &&
  !instrument.test(name) &&
  (!!knownVoice(name) || singing.test(name));
function knownVoice(name) {
  if (!name || instrument.test(name)) return "";
  return choirNames.find(([test]) => test.test(name))?.[1] || "";
}
const standardClefs = ["treble", "treble", "treble8", "bass"];

// The written parts are never changed: one staff is one part. When two voices
// share it, the first runs through the bar and the others are drawn with it.
function voiceLines(events, len) {
  const rests = [16, 12, 8, 6, 4, 3, 2, 1.5, 1, 0.5, 0.25];
  const used = Array.from(new Set(events.map((e) => e.v))).sort();
  const sung = used.filter((v) => events.some((e) => e.v === v && e.notes));
  const lines = (sung.length ? sung : used.slice(0, 1)).map((v, i) => {
    const line = [];
    let end = 0;
    const fill = (to) => {
      while (i === 0 && to - end > 0.1) {
        const d = rests.find((n) => n <= to - end + 0.01);
        if (!d) break;
        line.push({ at: end, d, n: d, rest: true });
        end += d;
      }
    };
    for (const e of events) {
      if (e.v !== v || e.at < end - 0.01) continue;
      if (e.rest && e.hidden && i > 0) continue;
      fill(e.at);
      line.push(e);
      end = e.at + e.d;
    }
    if (line.length) fill(len);
    return line;
  });
  return lines[0]?.length
    ? lines.filter((line) => line.length)
    : [[{ at: 0, d: len, n: 16, rest: true }]];
}
// Columns of a bar: one per note, or one per attack when voices share a staff.
function columns(lines) {
  // Wide enough for the note and for its word with a gap after it.
  const need = (e) => Math.max(e[7], e[4] ? inkWidth(e[4]) + 6.5 : 0);
  if (lines.length === 1) return lines[0].map((e) => ({ t: e[0], w: need(e) }));
  const found = [];
  for (const e of lines.flat().sort((a, b) => a[0] - b[0])) {
    const last = found.at(-1);
    if (last && near(last.t, e[0])) last.w = Math.max(last.w, need(e));
    else found.push({ t: e[0], w: need(e) });
  }
  return found;
}
// About how wide a word is printed at 14.
const inkWidth = (word) =>
  Array.from(word).reduce(
    (s, c) =>
      s + (c > "⺀" ? 14 : "ilI'’.,!:;|".includes(c) ? 3.6 : "tfrj- ".includes(c) ? 5.2 : "WwmM".includes(c) ? 11.6 : /[A-Z]/.test(c) ? 9.6 : 7.6),
    0,
  );
function wordWidth(word) {
  return Array.from(word).reduce(
    (s, c) =>
      s +
      (c > "⺀"
        ? 14
        : "ilI'.,!".includes(c)
          ? 3.5
          : "tfrj-".includes(c)
            ? 5
            : "WwmM".includes(c)
              ? 10.5
              : 7),
    6,
  );
}
function assemble(raw, title) {
  const { bars, staves } = raw;
  const starts = [0];
  for (const b of bars) starts.push(starts.at(-1) + b.len);
  const syllables = staves
    .flatMap((s) => s.bars.flat(1))
    .flatMap((e) => (e.words || []).map((w) => w[1]))
    .filter(Boolean);
  const digits = syllables.filter((w) => numbered.test(w)).length;
  const hasNumbers = digits >= 20 && digits >= syllables.length * 0.15;
  // Up to two lines under the staff, as written: words lead, numbers sit above.
  const underlay = (e) => {
    const words = (e.words || [])
      .filter((w) => w[1])
      .sort((a, b) => a[0] - b[0]);
    const isNumber = (w) => hasNumbers && numbered.test(w[1]);
    const text = words.filter((w) => !isNumber(w)),
      number = words.find(isNumber);
    if (number) return [text[0]?.[1] || "", number[1], 1];
    return [text[0]?.[1] || "", text[1]?.[1] || "", 0];
  };
  const pitched = staves.filter((s) => !s.drums || beatbox.test(s.name)),
    kits = staves.filter((s) => s.drums && !beatbox.test(s.name));
  const share = (s) => {
    const sung = s.bars.flat().filter((e) => e.notes);
    return sung.length
      ? sung.filter((e) => underlay(e)[0]).length / sung.length
      : 0;
  };
  let choir = pitched.filter(
    (s) =>
      share(s) >= 0.2 || s.drums || (s.size === 1 && (s.hint || sings(s.name))),
  );
  if (choir.every((s) => s.drums))
    choir = pitched.filter((s) => s.drums || s.size === 1);
  if (!choir.length) choir = pitched;
  if (!choir.length) throw Error("没有找到可以唱的声部。");
  const song = {
    title,
    parts: [],
    events: [],
    tempo: raw.tempo.map(([m, bpm, word, at]) => {
      const mark = [m, Math.max(30, Math.min(240, bpm)), word];
      return at ? [...mark, at] : mark;
    }),
    lines: [],
    doubleBars: bars.flatMap((b, m) => (b.double ? [m] : [])),
    key: bars[0].key,
  };
  const names = [],
    clefs = [];
  // Join tied notes into the sounds that are actually struck.
  const join = (list) => {
    const events = [],
      ties = new Map();
    for (const { start, d, note, id } of list) {
      let event = ties.get(id);
      if (note.into && event && near(event[0] + event[1], start))
        event[1] = tidy(event[1] + d);
      else {
        event = [tidy(start), tidy(d), note.p];
        events.push(event);
      }
      if (note.out) ties.set(id, event);
      else ties.delete(id);
    }
    return events.sort((a, b) => a[0] - b[0]);
  };
  for (const staff of choir) {
    const staffBars = staff.bars.map((events, m) =>
      voiceLines(events, bars[m].len),
    );
    const pitches = staffBars
      .flat(2)
      .flatMap((e) => (e.notes || []).map((n) => n.p))
      .sort((a, b) => a - b);
    const middle = pitches[pitches.length >> 1] ?? 60;
    const clef = staff.drums
      ? "drums"
      : /^F/.test(staff.clef)
        ? "bass"
        : /8vb/.test(staff.clef)
          ? "treble8"
          : middle < 50
            ? "bass"
            : middle < 57
              ? "treble8"
              : "treble";
    const drop = (clef === "bass" ? 25 : 37) - (clef === "treble8" ? 7 : 0);
    clefs.push(clef);
    names.push([
      knownVoice(staff.name) || staff.name,
      staff.name.match(/\d+/)?.[0] || "",
    ]);
    const sounds = new Map();
    const written = staffBars.map((lines, m) =>
      lines.map((line) =>
        line.map((e) => {
          const start = starts[m] + e.at;
          let extra = near(e.n, e.d) && !e.tup ? [] : [e.n, ...(e.tup || [])];
          if (!e.notes)
            return [tidy(start), tidy(e.d), 0, 0, "", 0, "", 23, ...extra];
          const [note, ...chord] = e.notes.toSorted((a, b) =>
            staff.drums ? b.line - a.line : b.p - a.p,
          );
          if (chord.length)
            extra = [
              e.n,
              ...(e.tup || [0, 0]),
              chord.map((n) => [n.line - drop, n.acc]),
            ];
          for (const n of e.notes) {
            // Two voices meeting on one note sound it once, for the longer value.
            const key = tidy(start) + "/" + n.p,
              twin = sounds.get(key);
            if (!twin || twin.d < e.d)
              sounds.set(key, { start, d: e.d, note: n, id: e.v + "-" + n.p });
          }
          const [word, second, above] = underlay(e);
          if (second)
            extra = [
              e.n,
              ...(e.tup || [0, 0]),
              chord.map((n) => [n.line - drop, n.acc]),
              [second, above],
            ];
          return [
            tidy(start),
            tidy(e.d),
            note.p,
            note.line - drop,
            word,
            Number(note.out) + 2 * note.into + (e.slur || 0),
            note.acc,
            Math.max(
              18,
              Math.round(Math.max(wordWidth(word), wordWidth(second))),
            ) + (e.notes.some((n) => n.acc) ? 6 : 0),
            ...extra,
          ];
        }),
      ),
    );
    song.parts.push(written.map((lines) => lines[0]));
    if (written.some((lines) => lines.length > 1))
      (song.more ??= {})[song.parts.length - 1] = written.map((lines) =>
        lines.slice(1),
      );
    song.events.push(
      join(Array.from(sounds.values()).sort((a, b) => a.start - b.start)),
    );
  }
  const sung = song.parts.length;
  for (const staff of [...pitched.filter((s) => !choir.includes(s)), ...kits])
    song.events.push(
      join(
        staff.bars.flatMap((events, m) =>
          events.flatMap((e) =>
            (e.notes || []).map((note) => ({
              start: starts[m] + e.at,
              d: e.d,
              note,
              id: e.v + "-" + note.p,
            })),
          ),
        ),
      ),
    );
  // Only describe what differs from a plain four-part score in 4/4, so songs
  // that worked before keep the same data, saved progress and shared links.
  const plain =
    sung === 4 &&
    (names.every(([n]) => !choirNames.some((c) => c[1] === n)) ||
      names.every(([n, i], j) => n === choirNames[j][1] && !i));
  if (!plain) {
    const total = {},
      seen = {};
    // Keep the numbers from the score; add some only to tell equal names apart.
    const full = ([n, i]) => (choirNames.some((c) => c[1] === n) ? n + i : n);
    names.forEach((x) => (total[full(x)] = (total[full(x)] || 0) + 1));
    song.names = names.map((x, j) => {
      const [n, i] = x,
        known = full(x) !== n && i;
      seen[full(x)] = (seen[full(x)] || 0) + 1;
      if (!n) return ["声部", " " + (j + 1)];
      if (total[full(x)] > 1) return [n, " " + seen[full(x)]];
      return [n, known ? " " + i : ""];
    });
  }
  if (sung !== 4 || clefs.some((c, j) => c !== standardClefs[j]))
    song.clefs = clefs;
  // Which sound channels play percussion samples instead of piano.
  const order = [
    ...choir,
    ...pitched.filter((s) => !choir.includes(s)),
    ...kits,
  ];
  const drums = order.flatMap((s, j) => (s.drums ? [j] : []));
  if (drums.length) song.drums = drums;
  if (bars.some((b) => b.len !== 16)) song.starts = starts;
  if (bars.some((b) => b.meter[0] !== 4 || b.meter[1] !== 4))
    song.meters = bars.map((b) => b.meter);
  if (bars.some((b) => b.key !== song.key)) song.keys = bars.map((b) => b.key);
  const notice = [];
  if (raw.repeats) notice.push("反复记号暂时只放一遍");
  if (raw.skipped.size)
    notice.push("已略过" + Array.from(raw.skipped).join("、"));
  if (notice.length) song.notice = notice;
  if (song.tempo[0]?.[0] !== 0 || song.tempo[0][3])
    song.tempo.unshift([0, 80, "试播"]);
  song.intro =
    starts[2] === 32 &&
    song.events.slice(0, sung).every((e) => e[0]?.[0] === 32) &&
    pitched.length > choir.length;
  return layout(song);
}
const keyRoom = (key) =>
  key ? 15 + (Math.abs(key) - 1) * (Math.abs(key) > 2 ? 8 : 10) : 0;
// A phone line is 350 units and holds two bars at most. A wider line takes as
// many as fit at the same density.
// Breaks the bars into lines. With a part, only its own notes and words count,
// so one busy voice does not leave the others with a bar a line. As few lines as
// fit, and among those the ones filled most evenly.
function layout(song, width = 350, part = null) {
  const length = song.parts[0].length,
    wide = width > 350,
    most = wide ? 8 : 2,
    keyAt = (m) => song.keys?.[m] ?? song.key,
    meterAt = (m) => String(song.meters?.[m] ?? "4,4"),
    read = part === null ? song.parts.map((_, j) => j) : [part],
    needs = read.map((j) =>
      song.parts[j].map((bar, m) => columns([bar, ...(song.more?.[j]?.[m] || [])]).reduce((s, c) => s + c.w, 8)),
    ),
    worded = read.map((j) => song.parts[j].map((bar) => bar.some((e) => e[4])));
  // How full a line would be. Without words the notes can sit closer, so a busy
  // beatbox part does not leave everyone else with one bar a line.
  const fill = (m, end) => {
    const room = width - 59 - Math.max(0, keyRoom(keyAt(m)) - 25);
    return Math.max(
      ...needs.map(
        (bars, k) =>
          bars.slice(m, end).reduce((s, w) => s + w, 0) /
          (room * (wide && !worded[k].slice(m, end).some(Boolean) ? 1.3 : 1)),
      ),
    );
  };
  const best = Array(length + 1);
  best[length] = { cost: 0 };
  for (let m = length - 1; m >= 0; m--)
    for (let end = m + 1; end <= length && end - m <= most; end++) {
      // A new key or time signature is printed at the start of a line.
      if (keyAt(m) !== keyAt(end - 1) || meterAt(m) !== meterAt(end - 1)) break;
      const full = fill(m, end);
      // The gaps may close up a little, to an ordinary space between words.
      if (end > m + 1 && full >= 1.08) break;
      const cost = 1 + best[end].cost + (end === length ? 0 : (1 - Math.min(1, full)) ** 2 / length);
      if (!best[m] || cost < best[m].cost) best[m] = { cost, end };
    }
  for (let m = 0; m < length; m = best[m].end) song.lines.push([m, best[m].end]);
  return song;
}
async function readScore(file) {
  if (!file || file.size > limit) throw Error("请选择小于 12 MB 的谱子。");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const zipped = bytes[0] === 0x50 && bytes[1] === 0x4b;
  const xml =
    zipped || /\.(mscz|mxl)$/i.test(file.name)
      ? await unzipScore(bytes)
      : new TextDecoder(
          bytes[0] === 0xff
            ? "utf-16le"
            : bytes[0] === 0xfe
              ? "utf-16be"
              : "utf-8",
        ).decode(bytes);
  return parseXML(
    xml,
    file.name.replace(/\.(msc[zx]|musicxml|mxl|xml)$/i, "").slice(0, 100),
  );
}
function demo() {
  const words = [
    "晚风轻轻过山岗",
    "小河映着白月光",
    "谁在桥头轻声唱",
    "歌声飘到我身旁",
  ];
  const phrases = [
    [
      72, 74, 76, 79, 77, 76, 74, 76, 77, 79, 76, 74, 71, 72, 69, 72, 74, 76,
      77, 79, 74, 76, 74, 72, 69, 71, 74, 72,
    ],
    [
      64, 65, 67, 72, 69, 67, 67, 67, 69, 72, 67, 65, 62, 64, 65, 64, 65, 67,
      69, 72, 67, 67, 65, 64, 65, 62, 65, 64,
    ],
    [
      60, 59, 60, 64, 60, 60, 59, 60, 60, 64, 60, 57, 55, 55, 60, 60, 59, 60,
      60, 64, 59, 60, 59, 60, 60, 55, 59, 55,
    ],
    [
      48, 43, 48, 48, 41, 48, 43, 48, 41, 48, 48, 50, 43, 48, 41, 45, 43, 48,
      41, 48, 43, 48, 43, 45, 41, 43, 43, 48,
    ],
  ];
  const song = {
    title: "晚风里的歌",
    key: 0,
    tempo: [[0, 88, "Andante"]],
    parts: [],
    events: [],
    lines: [],
    doubleBars: [],
    demo: true,
  };
  for (let j = 0; j < 4; j++) {
    const notes = Array.from({ length: 16 }, () => []),
      events = [];
    for (let i = 0; i < 56; i++) {
      const at = Math.floor(i / 7) * 32 + (i % 7) * 4,
        d = i % 7 === 6 ? 8 : 4,
        p = phrases[j][i % 28];
      const y =
        Math.floor(p / 12) * 7 +
        [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][p % 12] +
        (j === 2 ? 7 : 0) -
        (j === 3 ? 25 : 37);
      notes[Math.floor(at / 16)].push([
        at,
        d,
        p,
        y,
        words[Math.floor(i / 7) % 4][i % 7],
        0,
        "",
        23,
      ]);
      events.push([at, d, p]);
    }
    song.parts.push(notes);
    song.events.push(events);
  }
  return layout(song);
}

function warmupDemo() {
  const song = demo();
  song.title = "清晨练声";
  song.demo = false;
  song.demoId = "warmup-demo";
  song.tempo = [[0, 76, "Andante"]];
  for (const part of song.parts)
    for (const bar of part)
      for (const note of bar) {
        note[4] = "la";
        note[7] = 18;
      }
  song.lines = [];
  return layout(song);
}
