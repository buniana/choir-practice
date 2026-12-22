// MusicXML, exported by Sibelius, Finale, Dorico, MuseScore and others.
// Produces the same plain score as fromMuseScore() in import.js.
function fromMusicXML(root) {
  const skipped = new Set(),
    bars = [],
    tempo = [],
    staves = [];
  const info = new Map();
  for (const p of root.querySelectorAll("part-list > score-part"))
    info.set(p.getAttribute("id"), {
      name: val(p, "part-name"),
      kit: new Map(
        many(p, "midi-instrument").map((i) => [
          i.getAttribute("id"),
          (Number(val(i, "midi-unpitched")) || 39) - 1,
        ]),
      ),
      hint: /^voice\./.test(val(p, "instrument-sound")),
      drums: Array.from(p.querySelectorAll("midi-channel")).some(
        (c) => c.textContent.trim() === "10",
      ),
    });
  const parts = many(root, "part");
  if (!parts.length || !many(parts[0], "measure").length)
    throw Error("乐谱格式不正确。");
  if (many(parts[0], "measure").length > barsLimit)
    throw Error("支持 1 到 1000 小节的谱子。");
  let tupletId = 0;
  parts.forEach((part, pi) => {
    let divisions = 1,
      key = 0,
      meter = [4, 4],
      shift = 0;
    const clefs = [],
      found = [],
      voices = new Map();
    const staffAt = (i) =>
      (found[i] ??= Array.from(many(part, "measure"), () => []));
    staffAt(0);
    many(part, "measure").forEach((measure, m) => {
      let at = 0,
        end = 0,
        last = null,
        double = false;
      const open = new Map();
      for (const el of measure.children) {
        const tag = el.tagName,
          d = ((Number(val(el, "duration")) || 0) / divisions) * 4;
        if (tag === "attributes") {
          divisions = Number(val(el, "divisions")) || divisions;
          if (el.querySelector("key"))
            key = Number(val(el, "key > fifths")) || 0;
          const beats = val(el, "time > beats");
          if (beats)
            meter = [
              beats.split("+").reduce((s, n) => s + Number(n), 0) || 4,
              Number(val(el, "time > beat-type")) || 4,
            ];
          for (const c of many(el, "clef")) {
            const i = (Number(c.getAttribute("number")) || 1) - 1;
            clefs[i] ??=
              val(c, "sign") +
              (Number(val(c, "clef-octave-change")) < 0 ? "8vb" : "");
          }
          const move = el.querySelector("transpose");
          if (move)
            shift =
              (Number(val(move, "chromatic")) || 0) +
              12 * (Number(val(move, "octave-change")) || 0);
        } else if (tag === "backup") at -= d;
        else if (tag === "forward") {
          at += d;
          end = Math.max(end, at);
        } else if (tag === "barline") {
          if (val(el, "bar-style") === "light-light") double = true;
        } else if (tag === "direction" || tag === "sound") {
          const sound = tag === "sound" ? el : el.querySelector("sound");
          const bpm = Math.round(Number(sound?.getAttribute("tempo")));
          if (
            bpm > 0 &&
            !tempo.some((t) => t[0] === m && t[3] === Math.floor(at))
          )
            tempo.push([m, bpm, val(el, "words").slice(0, 24), Math.floor(at)]);
        } else if (tag === "note") {
          if (many(el, "grace").length) {
            skipped.add("装饰音");
            continue;
          }
          const chord = many(el, "chord").length > 0,
            staff = (Number(val(el, "staff")) || 1) - 1,
            voice = staff + "/" + (val(el, "voice") || "1");
          if (!voices.has(voice))
            voices.set(
              voice,
              Array.from(voices.keys()).filter((k) => k.startsWith(staff + "/"))
                .length,
            );
          const pitch = many(el, "pitch")[0],
            hit = many(el, "unpitched")[0];
          let note = null;
          if (hit) {
            const { kit } = info.get(part.getAttribute("id")) || {},
              step = "CDEFGAB".indexOf(val(hit, "display-step") || "C"),
              octave = Number(val(hit, "display-octave") || 5) + 1;
            note = drumNote(
              kit?.get(many(el, "instrument")[0]?.getAttribute("id")) ?? 38,
              { line: octave * 7 + step - 37, head: val(el, "notehead") },
            );
          }
          if (pitch) {
            const step = "CDEFGAB".indexOf(val(pitch, "step")),
              octave = Number(val(pitch, "octave")) + 1,
              tie = (kind) =>
                many(el, "tie").some((t) => t.getAttribute("type") === kind);
            note = {
              p:
                octave * 12 +
                [0, 2, 4, 5, 7, 9, 11][step] +
                Math.round(Number(val(pitch, "alter")) || 0) +
                shift,
              // Instruments that transpose by octaves are drawn where they sound.
              line: octave * 7 + step + Math.round(shift / 12) * 7,
              acc:
                {
                  flat: "♭",
                  natural: "♮",
                  sharp: "♯",
                  "double-sharp": "×",
                  "flat-flat": "♭♭",
                }[val(el, "accidental")] || "",
              out: tie("start"),
              into: tie("stop"),
            };
          }
          if (chord) {
            if (note) last?.notes?.push(note);
            continue;
          }
          const type = val(el, "type"),
            n = type ? printed(type, many(el, "dot").length) : NaN;
          const event = {
            at,
            d,
            n: Number.isFinite(n) ? n : note ? d : 16,
            v: voices.get(voice),
          };
          const ratio = many(el, "time-modification")[0];
          if (ratio) {
            const count = Number(val(ratio, "actual-notes")) || 3,
              left = open.get(voice);
            const group =
              left && left.span > 0.01
                ? left
                : {
                    id: ++tupletId,
                    span:
                      (Number(val(ratio, "normal-notes")) || 2) *
                      (sixteenths[val(ratio, "normal-type")] || event.n),
                  };
            group.span -= d;
            open.set(voice, group);
            event.tup = [count, group.id];
          }
          if (note) {
            const slur = (kind) =>
              !!el.querySelector('notations > slur[type="' + kind + '"]');
            event.notes = [note];
            event.words = many(el, "lyric").map((l, i) => [
              (Number(l.getAttribute("number")) || i + 1) - 1,
              syllable(
                many(l, "text")
                  .map((t) => t.textContent)
                  .join(" "),
                val(l, "syllabic"),
              ),
            ]);
            event.slur = 4 * slur("start") + 8 * slur("stop");
          } else {
            event.rest = true;
            event.hidden = el.getAttribute("print-object") === "no";
          }
          if (d > 0) staffAt(staff)[m].push(event);
          last = event;
          at += d;
          end = Math.max(end, at);
        }
      }
      if (pi === 0) {
        const nominal = (meter[0] * 16) / meter[1],
          short = measure.getAttribute("implicit") === "yes" || m === 0;
        bars.push({
          len: Math.ceil(
            (end && (short || end > nominal) ? end : nominal) - 0.01,
          ),
          key,
          meter,
          double,
        });
      }
    });
    found.forEach((list, i) =>
      staves.push({
        ...(info.get(part.getAttribute("id")) || { name: "" }),
        size: found.length,
        clef: clefs[i] || "",
        bars: bars.map((_, m) => list[m] || []),
      }),
    );
  });
  return {
    bars,
    staves,
    tempo,
    skipped,
    repeats: !!root.querySelector(
      "barline > repeat, sound[dacapo], sound[dalsegno]",
    ),
  };
}
