// Chinese labels lead with the letter singers know: "S1 女高声部".
const letters = {
    女高声部: "S",
    女低声部: "A",
    男高声部: "T",
    男低声部: "B",
  },
  standardNames = (
    song.names || Object.keys(letters).map((name) => [name, ""])
  ).map(([name, suffix]) =>
    !isEnglish && letters[name]
      ? letters[name] + suffix.trim() + " " + name
      : uiText(name) + suffix,
  ),
  namesKey = "choir:names:" + id;
let customNames = {};
try {
  customNames = JSON.parse(localStorage.getItem(namesKey)) || {};
} catch {}
const voices = standardNames.map((name, j) =>
  typeof customNames[j] === "string" && customNames[j] ? customNames[j] : name,
);
function renameVoice(index, text) {
  const name = text.trim().slice(0, 20);
  if (name && name !== standardNames[index]) customNames[index] = name;
  else delete customNames[index];
  voices[index] = customNames[index] || standardNames[index];
  try {
    if (Object.keys(customNames).length)
      localStorage.setItem(namesKey, JSON.stringify(customNames));
    else localStorage.removeItem(namesKey);
  } catch {}
  draw();
}
const clefOf = (j) =>
    song.clefs?.[j] || ["treble", "treble", "treble8", "bass"][j],
  rows = all(".notes").slice(0, linesPerPage),
  mixes = all(".menu button"),
  pages = Math.ceil(song.lines.length / linesPerPage);
const byTick = Array.from({ length: totalTicks }, () => []);
song.events.forEach((list, j) =>
  list.forEach(([t, d, p]) => {
    // Playback steps in sixteenths. Tuplets start part of the way through one.
    const tick = Math.floor(t + 0.01);
    byTick[tick]?.push([j, d, p, Math.max(0, t - tick)]);
  }),
);
const measureRow = song.parts[0].map((_, m) =>
  song.lines.findIndex(([a, b]) => m >= a && m < b),
);
const rail = Array.from({ length: pages }, (_, i) => {
  const b = document.createElement("button");
  b.setAttribute(
    "aria-label",
    (isEnglish ? "Page " : "第 ") + (i + 1) + uiText(" 页"),
  );
  q(".rail").append(b);
  return b;
});
let part = 0,
  mix = 1, // Start with my part louder than the choir.
  pos = 0,
  bpm = 80,
  manual = false,
  playing = false,
  loop = false,
  metro = false,
  browsing = null,
  gesture = null,
  preventTap = false,
  lastPage = 0,
  context,
  bus,
  clickBus,
  timer,
  serial = 0,
  view = "",
  issue = (song.notice || [])
    .map((n) =>
      n.startsWith("已略过")
        ? uiText("已略过") +
          n.slice(3).split("、").map(uiText).join(uiText("、"))
        : uiText(n),
    )
    .join(" · "),
  opener;
let left = 0,
  right = 1,
  selection = null;
const prefs = { highlight: "#dcece5", tips: true };
const lineAt = (t) => measureRow[barAt(t)],
  currentPage = () => Math.floor(lineAt(pos) / linesPerPage),
  shownPage = () => browsing ?? currentPage();
const mark = (t) =>
  song.tempo.findLast((entry) => starts[entry[0]] + (entry[3] || 0) <= t) ||
  song.tempo[0];
const rate = (t) => (manual ? bpm : mark(t)[1]);
function range(pg) {
  return [
    song.lines[pg * linesPerPage][0],
    song.lines[Math.min(song.lines.length - 1, (pg + 1) * linesPerPage - 1)][1],
  ];
}
function describe(a, b) {
  return a + 1 + (b === a + 1 ? "" : "–" + b);
}
const staffLines = (m) => [
  song.parts[part][m],
  ...(song.more?.[part]?.[m] || []),
];
function lyrics(a, b) {
  return (
    song.parts[part]
      .slice(a, b)
      .flatMap((bar, i) => staffLines(a + i).flat())
      .map((e) => e[4])
      .filter(Boolean)
      .join(" ")
      .replaceAll("- ", "") ||
    (a === 0 && song.intro ? uiText("钢琴前奏") : uiText("休止或延音"))
  );
}
function restore(state) {
  const p = state;
  if (!p || p.v !== 7) return;
  if (voices[p.part]) part = Number(p.part);
  if (mixes[p.mix]) mix = Number(p.mix);
  if (Number.isInteger(p.pos) && p.pos >= 0 && p.pos < totalTicks) pos = p.pos;
  if (Number.isInteger(p.bpm) && p.bpm >= 30 && p.bpm <= 240) bpm = p.bpm;
  browsing =
    Number.isInteger(p.browse) && p.browse >= 0 && p.browse < pages
      ? p.browse
      : null;
  manual = !!p.manual;
  metro = !!p.metro;
  loop =
    !!p.loop &&
    Number.isInteger(p.left) &&
    Number.isInteger(p.right) &&
    p.left >= 0 &&
    p.right <= barCount &&
    starts[p.left] <= pos &&
    pos < starts[p.right];
  if (loop) {
    left = p.left;
    right = p.right;
  }
}
function save() {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        v: 7,
        part,
        mix,
        bpm,
        manual,
        metro,
        loop,
        pos,
        left,
        right,
        browse: selection ? selection.page : browsing,
      }),
    );
    localStorage.setItem("choir:voice", String(part));
  } catch {
    /* Storage may be unavailable in private browsing. */
  }
}
const esc = (word) =>
  word.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const path = (d, w = 1) =>
  '<path d="' +
  d +
  '" fill="none" stroke="currentColor" stroke-width="' +
  w +
  '"/>';
// Printed value in sixteenths: 4 is a quarter, 6 a dotted quarter, 7 a double dot.
function shape(n) {
  let base = 32;
  while (base > n + 0.001) base /= 2;
  const rest = n / base;
  return {
    base,
    dots: rest > 1.7 ? 2 : rest > 1.4 ? 1 : 0,
    flags: Math.max(0, Math.round(Math.log2(4 / base))),
  };
}
const signs = {
  sharp: [8, 5, 9, 6, 3, 7, 4],
  flat: [4, 7, 3, 6, 2, 5, 1],
};
const stem = (up, high, low) =>
  up
    ? path("M5 " + low + "v" + (high - 26 - low), 1.3)
    : path("M-5 " + high + "v" + (low + 26 - high), 1.3);
function score(n) {
  if (!song.lines[n]) return { svg: "", positions: [], zones: [] };
  const [a, b] = song.lines[n],
    bass = clefOf(part) === "bass",
    key = song.keys?.[a] ?? song.key,
    [beats, beatType] = meterOf(a),
    showMeter = a === 0 || String(meterOf(a - 1)) !== String(meterOf(a)),
    measures = song.parts[part].slice(a, b).map((_, i) => staffLines(a + i));
  let s = '<svg viewBox="0 4 350 121" aria-hidden="true">',
    base = "",
    notes = "",
    beam = "",
    arcs = "",
    threads = [];
  // Reserve key signature space only when it is actually printed.
  const drums = clefOf(part) === "drums";
  // Lyrics keep one height across the line when a second line is printed.
  const under = song.parts[part]
    .slice(a, b)
    .flatMap((_, i) => staffLines(a + i).flat())
    .map((e) => e[12])
    .filter(Boolean);
  const lyricY = !under.length ? 116 : under.some((u) => u[1]) ? 122 : 108;
  const meterX = key ? 36 + keyRoom(key) : bass ? 42 : 36,
    start = meterX + (showMeter ? (beats > 9 ? 30 : 20) : 2),
    unit = 346 - start;
  const weights = measures.map(
    (lines) => columns(lines).reduce((s, c) => s + c.w, 10) + 12,
  );
  const total = weights.reduce((a, b) => a + b, 0);
  let dx = start;
  const zones = [];
  for (let m = 0; m < measures.length; m++) {
    const lines = measures[m],
      cells = columns(lines),
      shared = lines.length > 1,
      width = (unit * weights[m]) / total,
      right = dx + width,
      ml = a + m;
    const begin = m === 0 ? 3 : dx;
    zones.push({ measure: ml, begin, end: right });
    s +=
      '<rect class="zone" data-bar="' +
      ml +
      '" x="' +
      (begin + 1) +
      '" y="6" width="' +
      (right - begin - 2) +
      '" height="117" rx="8"/>';
    base +=
      '<text x="' +
      (m ? dx + 3 : 6) +
      '" y="19" fill="var(--hint)" font-size="12">' +
      (ml + 1) +
      "</text>" +
      path("M" + right + " 42v32");
    if (ml === barCount - 1) base += path("M343 42v32", 3);
    if (song.doubleBars.includes(ml))
      base += path("M" + (right - 3) + " 42v32");
    let room = cells.reduce((s, c) => s + c.w, 0),
      spread = (width - 8) / room,
      advance = dx + 4;
    cells.forEach((c, i) => {
      c.left = advance;
      c.width = c.w * spread;
      advance += c.width;
      s +=
        '<g data-at="' +
        c.t +
        '" data-to="' +
        (cells[i + 1]?.t ?? starts[ml + 1]) +
        '"><rect x="' +
        c.left +
        '" y="21" width="' +
        c.width +
        '" height="102" rx="6" fill="none"/></g>';
    });
    let group = [];
    const tuplets = new Map();
    // Voices on one staff keep their stems apart: first up, others down.
    let side = 0;
    function finish() {
      if (!group.length) return;
      const down = side
          ? side > 0
          : group.reduce((t, p) => t + p.y, 0) / group.length <= 58,
        sign = down ? 1 : -1;
      const tail = down
        ? Math.max(...group.map((p) => p.low)) + 25
        : Math.min(...group.map((p) => p.high)) - 25;
      const xp = (p) => p.x - sign * 5;
      for (let j = 0; j < group.length; j++) {
        const p = group[j],
          x = xp(p);
        beam += path(
          "M" + x + " " + (down ? p.high : p.low) + "V" + tail,
          1.25,
        );
        if (group.length === 1) {
          for (let i = 0; i < p.flags; i++)
            beam += path(
              "M" +
                x +
                " " +
                (tail - i * sign * 6) +
                "q10 " +
                -sign * 7 +
                " 6 " +
                -sign * 16,
              2.2,
            );
        } else
          for (let level = 2; level <= p.flags; level++) {
            const next = group[j + 1],
              prev = group[j - 1],
              y = tail - sign * (level === 2 ? 7 : 7 + (level - 2) * 5);
            if (next?.flags >= level)
              beam += path("M" + x + " " + y + "H" + xp(next), 3.2);
            else if (!(prev?.flags >= level))
              beam += path("M" + x + " " + y + "h" + (j ? -9 : 9), 3.2);
          }
      }
      if (group.length > 1)
        beam += path(
          "M" + xp(group[0]) + " " + tail + "H" + xp(group.at(-1)),
          3.5,
        );
      group = [];
    }
    lines.forEach((line, voice) => {
      side = shared ? (voice ? 1 : -1) : 0;
      const positions = (threads[voice] ??= []);
      for (const e of line) {
        const [
          t,
          d,
          midi,
          step,
          word,
          bits,
          acc,
          w,
          value = d,
          count,
          id,
          chord,
          second,
        ] = e;
        const { base: size, dots, flags } = shape(value);
        const column = cells.find((c) => near(c.t, t)),
          cell = column.width,
          x = column.left + cell / 2 + (acc && !drums ? 3 : 0),
          y = 74 - step * 4;
        // Every head on this stem, top first.
        const heads = [[step, acc], ...(chord || [])].map(([line, sign]) => ({
            y: 74 - line * 4,
            sign,
            dx: 0,
          })),
          low = heads.at(-1).y;
        heads.forEach((h, k) => {
          if (k && h.y - heads[k - 1].y < 5 && !heads[k - 1].dx) h.dx = 9;
        });
        const p = { x, y, t, bits, flags, high: y, low, to: t + d };
        positions.push(p);
        if (id) {
          if (!tuplets.has(id)) tuplets.set(id, { count, notes: [] });
          tuplets.get(id).notes.push({ x, y: midi ? y : 58, flags, midi });
        }
        const code = ' data-at="' + t + '" data-to="' + (t + d) + '"';
        const beat = (t - starts[ml]) / beatOf(ml);
        if (!midi || size >= 4 || Math.abs(beat - Math.round(beat)) < 0.01)
          finish();
        notes +=
          "<g" +
          code +
          ' transform="translate(' +
          x +
          " " +
          (midi || !shared ? 0 : voice ? 24 : -28) +
          ')" fill="currentColor">';
        if (!midi) {
          if (size >= 8)
            notes +=
              '<rect x="-6" y="' +
              (size >= 16 ? 50 : 53) +
              '" width="12" height="5"/>';
          else if (size >= 4)
            notes +=
              '<path d="M-3 42 5 53 0 60 5 67Q-6 63 0 75Q-12 62 1 63L-5 56 0 51Z"/>';
          else
            notes +=
              '<circle cx="-4" cy="52" r="3"/>' +
              path("M-4 54Q1 57 5 50L-2 69", 1.8) +
              (size <= 1 ? '<circle cx="-7" cy="60" r="2.6"/>' : "");
        } else {
          for (let h = 82; h <= low; h += 8) notes += path("M-9 " + h + "h18");
          for (let h = 34; h >= y; h -= 8) notes += path("M-9 " + h + "h18");
          for (const h of heads)
            if (h.sign && !drums)
              notes +=
                '<text x="-8" y="' +
                (h.y + 5) +
                '" text-anchor="end" font-size="17">' +
                h.sign +
                "</text>";
          if (size < 4) group.push(p);
          else if (size < 16)
            notes += stem(side ? side < 0 : (y + low) / 2 > 58, y, low);
          for (const h of heads) {
            if (drums && h.sign) {
              notes += path(
                "M" + (h.dx - 4) + " " + (h.y - 4) + "l8 8m0 -8l-8 8",
                1.7,
              );
              if (h.sign === "o")
                notes +=
                  '<circle cx="' +
                  h.dx +
                  '" cy="' +
                  h.y +
                  '" r="6" fill="none" stroke="currentColor"/>';
              continue;
            }
            notes +=
              '<ellipse class="notehead"' +
              (h.dx ? ' cx="' + h.dx + '"' : "") +
              ' cy="' +
              h.y +
              '" rx="' +
              (size >= 16 ? 6.5 : 5.15) +
              '" ry="3.6" transform="rotate(' +
              (size >= 16 ? 0 : -20) +
              " " +
              h.dx +
              " " +
              h.y +
              ')"/>';
            if (size >= 8)
              notes +=
                "<ellipse" +
                (h.dx ? ' cx="' + h.dx + '"' : "") +
                ' cy="' +
                h.y +
                '" rx="3.8" ry="1.9" fill="var(--paper)" transform="rotate(' +
                (size >= 16 ? 55 : -24) +
                " " +
                h.dx +
                " " +
                h.y +
                ')"/>';
          }
        }
        for (let k = 0; k < dots; k++)
          notes +=
            '<circle cx="' +
            (8.4 + k * 4) +
            '" cy="' +
            (midi ? y - (step % 2 === 0 ? 4 : 0) : 55) +
            '" r="1.55"/>';
        if (word) {
          const lim = Math.min(cell - 2, w - 4),
            both =
              shared &&
              lines.filter((l) => l.some((o) => near(o[0], t) && o[4])).length >
                1;
          notes +=
            '<text x="' +
            (acc ? -3 : 0) +
            '" y="' +
            (both ? (voice ? 121 : 108) : lyricY) +
            '" font-family="Georgia,serif" text-anchor="middle" font-size="14"' +
            (word.length >= 3
              ? ' textLength="' + lim + '" lengthAdjust="spacingAndGlyphs"'
              : "") +
            ">" +
            esc(word) +
            "</text>";
        }
        if (second)
          notes +=
            '<text x="' +
            (acc && !drums ? -3 : 0) +
            '" y="' +
            (second[1] ? 105 : 121) +
            '" font-family="Georgia,serif" text-anchor="middle" font-size="' +
            (second[1] ? 11 : 14) +
            '"' +
            (second[1] ? ' fill="var(--hint)"' : "") +
            ">" +
            esc(second[0]) +
            "</text>";
        notes += "</g>";
      }
      finish();
    });
    for (const { count, notes: inside } of tuplets.values()) {
      if (inside.length < 2) continue;
      const from = inside[0].x - 5,
        to = inside.at(-1).x + 5,
        middle = (from + to) / 2,
        beamed = inside.every((p) => p.midi && p.flags),
        y = Math.max(27, Math.min(...inside.map((p) => p.y)) - 31);
      beam +=
        '<text x="' +
        middle +
        '" y="' +
        (y + 4) +
        '" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="12" fill="currentColor">' +
        count +
        "</text>";
      if (!beamed)
        beam +=
          path("M" + from + " " + (y + 4) + "v-4H" + (middle - 6), 0.9) +
          path("M" + to + " " + (y + 4) + "v-4H" + (middle + 6), 0.9);
    }
    dx = right;
  }
  threads.forEach((positions) =>
    positions.forEach((p, i) => {
      if (p.bits & 1 || p.bits & 4) {
        const tied = p.bits & 1;
        const end = tied
          ? [positions[i + 1]].find((q) => q && near(q.t, p.to))
          : positions.slice(i + 1).find((q) => q.bits & 8);
        const x2 = end ? end.x - 4 : 346,
          dir = p.y > 58 ? 1 : -1;
        const y1 = p.y + dir * 6,
          y2 = (end?.y ?? p.y) + dir * 6;
        if (x2 > p.x + 6)
          arcs += path(
            "M" +
              (p.x + 4) +
              " " +
              y1 +
              "Q" +
              (x2 + p.x) / 2 +
              " " +
              ((y1 + y2) / 2 + dir * (tied ? 8 : 13)) +
              " " +
              x2 +
              " " +
              y2,
            1.3,
          );
      }
      if (i === 0 && p.t === starts[a] && p.bits & 10) {
        let y = p.y + (p.y > 58 ? 6 : -6);
        arcs += path(
          "M" +
            (start - 7) +
            " " +
            y +
            "q6 " +
            (p.y > 58 ? 5 : -5) +
            " " +
            (p.x - start + 3) +
            " 0",
        );
      }
    }),
  );
  for (let k = 0; k < 5; k++)
    base +=
      '<path d="M4 ' +
      (42 + k * 8) +
      'H346" stroke="currentColor" stroke-opacity=".62" stroke-width=".8"/>';
  s += base + path("M4 42v32");
  if (drums) s += path("M14 50v16", 4) + path("M21 50v16", 4);
  else if (!bass)
    s +=
      '<g transform="translate(3 3) scale(.91)" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M19 70C6 64 17 52 25 59S26 80 14 75C1 70 5 57 15 49Q35 33 21 22Q14 28 18 47L25 83Q26 93 17 92Q10 91 13 85" stroke-width="2.1"/><path d="M9 70Q1 61 19 47Q32 36 22 24M16 67Q14 54 26 61" stroke-width="3.2"/><circle cx="14" cy="86" r="3" fill="currentColor"/></g>';
  else
    s +=
      '<path d="M12 51C10 38 32 38 27 55Q24 68 9 74Q22 66 23 53C24 40 13 42 12 51" fill="currentColor"/><circle cx="14" cy="51" r="3.6" fill="currentColor"/><path d="M33 46h.2M33 54h.2" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>';
  if (clefOf(part) === "treble8")
    s +=
      '<text x="20" y="99" text-anchor="middle" font-size="10" fill="currentColor">8</text>';
  if (key && !drums) {
    const kind = key > 0 ? "sharp" : "flat",
      gap = Math.abs(key) > 2 ? 8 : 10;
    s += '<g font-family="Georgia,serif" font-size="20" fill="currentColor">';
    for (let k = 0; k < Math.min(7, Math.abs(key)); k++)
      s +=
        '<text x="' +
        (36 + k * gap) +
        '" y="' +
        (74 - signs[kind][k] * 4 + (bass ? 8 : 0) + (key > 0 ? 6 : 5)) +
        '">' +
        (key > 0 ? "♯" : "♭") +
        "</text>";
    s += "</g>";
  }
  if (showMeter)
    s +=
      '<g font-family="Georgia,serif" font-weight="bold" font-size="18" fill="currentColor"><text x="' +
      meterX +
      '" y="57">' +
      beats +
      '</text><text x="' +
      meterX +
      '" y="73">' +
      beatType +
      "</text></g>";
  const grips = zones
    .map((z) =>
      [true, false]
        .map((isLeft) => {
          const x = isLeft ? z.begin + 3 : z.end - 3;
          return (
            '<g class="grip" data-' +
            (isLeft ? "from" : "until") +
            '="' +
            z.measure +
            '" transform="translate(' +
            x +
            ' 0)"><path d="M0 27V92" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><circle cx="0" cy="' +
            (isLeft ? 27 : 92) +
            '" r="5.2" fill="currentColor" stroke="var(--paper)" stroke-width="1.2"/></g>'
          );
        })
        .join(""),
    )
    .join("");
  const cues = zones
    .map(
      (z) =>
        '<text class="returnCue" data-return="' +
        z.measure +
        '" data-space="' +
        (z.end - z.begin) +
        '" x="' +
        (z.end - 7) +
        '" y="19" text-anchor="end"></text>',
    )
    .join("");
  return {
    svg: s + beam + notes + arcs + grips + cues + "</svg>",
    positions: threads.flat(),
    zones,
  };
}
