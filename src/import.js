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
    if (/^[^/]+\.mscx$/i.test(name)) {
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
function parseXML(xml, title) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error("不支持带外部声明的文件。");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const score = doc.querySelector("museScore > Score");
  if (!score || doc.querySelector("parsererror"))
    throw Error("乐谱格式不正确。");
  const many = (el, tag) =>
    Array.from(el.children).filter((n) => n.tagName === tag);
  const val = (el, path) => el.querySelector(path)?.textContent?.trim() || "";
  const staves = many(score, "Staff");
  if (staves.length < 4 || staves.length > 6)
    throw Error("目前支持四行 SATB，可附一到两行钢琴伴奏。");
  if (
    Array.from(score.querySelectorAll("TimeSig")).some(
      (t) =>
        t.closest("Measure")?.getAttribute("len") !== "4/4" &&
        (val(t, "sigN") !== "4" || val(t, "sigD") !== "4"),
    )
  )
    throw Error("目前只支持 4/4 拍。");
  const counts = many(staves[0], "Measure").length;
  if (counts < 1 || counts > 400) throw Error("支持 1 到 400 小节的谱子。");
  const song = {
    title,
    parts: [],
    events: [],
    tempo: [],
    lines: [],
    doubleBars: [],
    key: Number(val(staves[0], "KeySig > concertKey")),
  };
  if (
    ![0, -2].includes(song.key) ||
    staves.some((t) =>
      Array.from(t.querySelectorAll("KeySig > concertKey")).some(
        (k) => Number(k.textContent) !== song.key,
      ),
    )
  )
    throw Error("目前只支持无升降号或两个降号、且不转调的练习谱。");
  const duration = {
    whole: 16,
    half: 8,
    quarter: 4,
    eighth: 2,
    "16th": 1,
    measure: 16,
  };
  for (const [j, staff] of staves.entries()) {
    const events = [],
      bars = [],
      ties = new Map(),
      measures = many(staff, "Measure");
    if (measures.length !== counts) throw Error("各声部的小节数不同。");
    for (const [m, measure] of measures.entries()) {
      const notes = [],
        voices = many(measure, "voice");
      const fail = () => {
        throw Error(
          "第 " + (m + 1) + " 小节不符合当前支持的 4/4 拍或单旋律分谱格式。",
        );
      };
      if (
        voices.some((v) => many(v, "location").length) ||
        !voices.length ||
        (j < 4 && voices.length !== 1) ||
        measure.querySelector("Tuplet,grace,startRepeat,endRepeat")
      )
        fail();
      for (const [vi, voice] of voices.entries()) {
        let start = m * 16;
        for (const el of voice.children) {
          const tag = el.tagName;
          if (j === 0 && tag === "Tempo") {
            const bpm = Math.round(Number(val(el, "tempo")) * 60);
            if (
              !Number.isInteger(bpm) ||
              bpm < 30 ||
              bpm > 240 ||
              start !== m * 16
            )
              fail();
            song.tempo.push([
              m,
              bpm,
              val(el, "text").split("(")[0].slice(0, 24),
            ]);
          }
          if (j === 0 && tag === "BarLine" && val(el, "subtype") === "double")
            song.doubleBars.push(m);
          if (tag !== "Rest" && tag !== "Chord") continue;
          let d = duration[val(el, "durationType")],
            dots = Number(val(el, "dots"));
          if (dots === 1) d *= 1.5;
          if (!Number.isInteger(d) || dots > 1) fail();
          const chord = many(el, "Note");
          if (tag === "Rest") {
            if (
              val(el, "durationType") === "measure" &&
              val(el, "duration") &&
              !["4/4", "1/1"].includes(val(el, "duration"))
            )
              fail();
            notes.push([start, d, 0, 0, "", 0, "", 23]);
          } else if (!chord.length || (j < 4 && chord.length !== 1)) fail();
          for (const note of chord) {
            const p = Number(val(note, "pitch")),
              tpc = Number(val(note, "tpc"));
            if (
              !Number.isInteger(p) ||
              p < 1 ||
              p > 127 ||
              !Number.isInteger(tpc)
            )
              fail();
            const has = (n, kind, dir) =>
              !!n.querySelector('Spanner[type="' + kind + '"] > ' + dir);
            const out = has(note, "Tie", "next"),
              into = has(note, "Tie", "prev"),
              id = vi + "-" + p;
            let event = ties.get(id);
            if (into && event && event[0] + event[1] === start) event[1] += d;
            else {
              event = [start, d, p];
              events.push(event);
            }
            if (out) ties.set(id, event);
            else ties.delete(id);
            if (j >= 4) continue;
            let word = val(el, "Lyrics > text");
            if (["begin", "middle"].includes(val(el, "Lyrics > syllabic")))
              word += "-";
            const acc =
              {
                accidentalFlat: "♭",
                accidentalNatural: "♮",
                accidentalSharp: "♯",
              }[val(note, "Accidental > subtype")] || "";
            const step = ((((tpc - 14) * 4) % 7) + 7) % 7;
            const octave = Math.round((p - [0, 2, 4, 5, 7, 9, 11][step]) / 12);
            const y =
              octave * 7 + step + (j === 2 ? 7 : 0) - (j === 3 ? 25 : 37);
            const flags =
              Number(out) +
              2 * into +
              4 * has(el, "Slur", "next") +
              8 * has(el, "Slur", "prev");
            const size = Array.from(word).reduce(
              (s, c) =>
                s +
                ("ilI'.,!".includes(c)
                  ? 3.5
                  : "tfrj-".includes(c)
                    ? 5
                    : "WwmM".includes(c)
                      ? 10.5
                      : 7),
              6,
            );
            notes.push([
              start,
              d,
              p,
              y,
              word,
              flags,
              acc,
              Math.max(18, Math.round(size)) + (acc ? 6 : 0),
            ]);
          }
          start += d;
        }
        if (start !== 16 * (m + 1)) fail();
      }
      bars.push(notes);
    }
    if (j < 4) song.parts.push(bars);
    song.events.push(events.sort((a, b) => a[0] - b[0]));
  }
  if (song.tempo[0]?.[0] !== 0) song.tempo.unshift([0, 80, "试播"]);
  song.intro =
    song.events.slice(0, 4).every((e) => e[0]?.[0] === 32) &&
    song.events.length > 4;
  return layout(song);
}
function layout(song) {
  const length = song.parts[0].length;
  for (let m = 0; m < length;) {
    let end = m + 1;
    if (
      end < length &&
      song.parts.every(
        (p) => p[m].concat(p[end]).reduce((s, n) => s + n[7], 16) < 291,
      )
    )
      end++;
    song.lines.push([m, end]);
    m = end;
  }
  return song;
}
async function readScore(file) {
  if (!file || file.size > limit) throw Error("请选择小于 12 MB 的谱子。");
  const xml = /\.mscx$/i.test(file.name)
    ? await file.text()
    : await unzipScore(new Uint8Array(await file.arrayBuffer()));
  return parseXML(xml, file.name.replace(/\.msc[zx]$/i, "").slice(0, 100));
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
