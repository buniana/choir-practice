const voices = [
    uiText("女高声部"),
    uiText("女低声部"),
    uiText("男高声部"),
    uiText("男低声部"),
  ],
  rows = all(".notes").slice(0, linesPerPage),
  mixes = all(".menu button"),
  pages = Math.ceil(song.lines.length / linesPerPage);
const byTick = Array.from({ length: totalTicks }, () => []);
song.events.forEach((list, j) =>
  list.forEach(([t, d, p]) => byTick[t].push([j, d, p])),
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
  mix = 0,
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
  issue = "",
  opener;
let left = 0,
  right = 1,
  selection = null;
const prefs = { highlight: "#dcece5", tips: true };
const lineAt = (t) => measureRow[Math.floor(t / 16)],
  currentPage = () => Math.floor(lineAt(pos) / linesPerPage),
  shownPage = () => browsing ?? currentPage();
const mark = (t) => song.tempo.findLast((entry) => entry[0] * 16 <= t);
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
function lyrics(a, b) {
  return (
    song.parts[part]
      .slice(a, b)
      .flat()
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
    p.left * 16 <= pos &&
    pos < p.right * 16;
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
function score(n) {
  if (!song.lines[n]) return { svg: "", positions: [], zones: [] };
  const [a, b] = song.lines[n],
    bass = part === 3,
    measures = song.parts[part].slice(a, b);
  let s = '<svg viewBox="0 4 350 121" aria-hidden="true">',
    base = "",
    notes = "",
    beam = "",
    arcs = "",
    positions = [];
  // Reserve key signature space only when the two flats are actually printed.
  const meterX = song.key === -2 ? 61 : bass ? 42 : 36,
    start = meterX + (a === 0 ? 20 : 2),
    unit = 346 - start;
  const weights = measures.map(
    (bar) => bar.reduce((s, e) => s + e[7], 10) + 12,
  );
  const total = weights.reduce((a, b) => a + b, 0);
  let dx = start;
  const zones = [];
  for (let m = 0; m < measures.length; m++) {
    const bar = measures[m],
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
    let room = bar.reduce((s, e) => s + e[7], 0),
      spread = (width - 8) / room,
      advance = dx + 4;
    let group = [];
    function finish() {
      if (!group.length) return;
      const down = group.reduce((t, p) => t + p.y, 0) / group.length <= 58,
        sign = down ? 1 : -1;
      const tail = down
        ? Math.max(...group.map((p) => p.y)) + 25
        : Math.min(...group.map((p) => p.y)) - 25;
      const xp = (p) => p.x - sign * 5;
      for (let j = 0; j < group.length; j++) {
        const p = group[j],
          x = xp(p);
        beam += path("M" + x + " " + p.y + "V" + tail, 1.25);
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
        } else if (p.flags === 2) {
          const next = group[j + 1],
            prev = group[j - 1];
          if (next?.flags === 2)
            beam += path(
              "M" + x + " " + (tail - sign * 7) + "H" + xp(next),
              3.2,
            );
          else if (prev?.flags !== 2)
            beam += path(
              "M" + x + " " + (tail - sign * 7) + "h" + (j ? -9 : 9),
              3.2,
            );
        }
      }
      if (group.length > 1)
        beam += path(
          "M" + xp(group[0]) + " " + tail + "H" + xp(group.at(-1)),
          3.5,
        );
      group = [];
    }
    for (const e of bar) {
      const [t, d, midi, step, word, bits, acc, w] = e;
      const cell = w * spread,
        x = advance + cell / 2 + (acc ? 3 : 0),
        y = 74 - step * 4;
      const p = { x, y, t, bits, flags: d === 1 ? 2 : 1 };
      positions.push(p);
      const code = ' data-at="' + t + '" data-to="' + (t + d) + '"';
      s +=
        "<g" +
        code +
        '><rect x="' +
        advance +
        '" y="21" width="' +
        cell +
        '" height="102" rx="6" fill="none"/></g>';
      advance += cell;
      if (!midi || d >= 4 || t % 4 === 0) finish();
      notes +=
        "<g" +
        code +
        ' transform="translate(' +
        x +
        ' 0)" fill="currentColor">';
      if (!midi) {
        if (d >= 8)
          notes +=
            '<rect x="-6" y="' +
            (d >= 16 ? 50 : 53) +
            '" width="12" height="5"/>';
        else if (d >= 4)
          notes +=
            '<path d="M-3 42 5 53 0 60 5 67Q-6 63 0 75Q-12 62 1 63L-5 56 0 51Z"/>';
        else
          notes +=
            '<circle cx="-4" cy="52" r="3"/>' +
            path("M-4 54Q1 57 5 50L-2 69", 1.8) +
            (d === 1 ? '<circle cx="-7" cy="60" r="2.6"/>' : "");
      } else {
        for (let h = 82; h <= y; h += 8) notes += path("M-9 " + h + "h18");
        for (let h = 34; h >= y; h -= 8) notes += path("M-9 " + h + "h18");
        if (acc)
          notes +=
            '<text x="-8" y="' +
            (y + 5) +
            '" text-anchor="end" font-size="17">' +
            acc +
            "</text>";
        if (d < 4) group.push(p);
        else if (d < 16)
          notes += path(
            "M" + (y > 58 ? 5 : -5) + " " + y + "v" + (y > 58 ? -26 : 26),
            1.3,
          );
        notes +=
          '<ellipse class="notehead" cy="' +
          y +
          '" rx="' +
          (d === 16 ? 6.5 : 5.15) +
          '" ry="3.6" transform="rotate(' +
          (d === 16 ? 0 : -20) +
          " 0 " +
          y +
          ')"/>';
        if (d >= 8)
          notes +=
            '<ellipse cy="' +
            y +
            '" rx="3.8" ry="1.9" fill="var(--paper)" transform="rotate(' +
            (d === 16 ? 55 : -24) +
            " 0 " +
            y +
            ')"/>';
      }
      if ([3, 6, 12].includes(d))
        notes +=
          '<circle cx="8.4" cy="' +
          (midi ? y - (step % 2 === 0 ? 4 : 0) : 55) +
          '" r="1.55"/>';
      if (word) {
        const lim = Math.min(cell - 2, w - 4);
        notes +=
          '<text x="' +
          (acc ? -3 : 0) +
          '" y="116" font-family="Georgia,serif" text-anchor="middle" font-size="14"' +
          (word.length >= 3
            ? ' textLength="' + lim + '" lengthAdjust="spacingAndGlyphs"'
            : "") +
          ">" +
          esc(word) +
          "</text>";
      }
      notes += "</g>";
    }
    finish();
    dx = right;
  }
  positions.forEach((p, i) => {
    if (p.bits & 1 || p.bits & 4) {
      const tied = p.bits & 1;
      const end = tied
        ? positions[i + 1]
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
    if (i === 0 && p.bits & 10) {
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
  });
  for (let k = 0; k < 5; k++)
    base +=
      '<path d="M4 ' +
      (42 + k * 8) +
      'H346" stroke="currentColor" stroke-opacity=".62" stroke-width=".8"/>';
  s += base + path("M4 42v32");
  if (!bass)
    s +=
      '<g transform="translate(3 3) scale(.91)" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M19 70C6 64 17 52 25 59S26 80 14 75C1 70 5 57 15 49Q35 33 21 22Q14 28 18 47L25 83Q26 93 17 92Q10 91 13 85" stroke-width="2.1"/><path d="M9 70Q1 61 19 47Q32 36 22 24M16 67Q14 54 26 61" stroke-width="3.2"/><circle cx="14" cy="86" r="3" fill="currentColor"/></g>';
  else
    s +=
      '<path d="M12 51C10 38 32 38 27 55Q24 68 9 74Q22 66 23 53C24 40 13 42 12 51" fill="currentColor"/><circle cx="14" cy="51" r="3.6" fill="currentColor"/><path d="M33 46h.2M33 54h.2" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>';
  if (part === 2)
    s +=
      '<text x="20" y="99" text-anchor="middle" font-size="10" fill="currentColor">8</text>';
  if (song.key === -2)
    s +=
      '<g font-family="Georgia,serif" font-size="20" fill="currentColor"><text x="36" y="' +
      (bass ? 71 : 63) +
      '">♭</text><text x="46" y="' +
      (bass ? 59 : 51) +
      '">♭</text></g>';
  if (!a)
    s +=
      '<g font-family="Georgia,serif" font-weight="bold" font-size="18" fill="currentColor"><text x="' +
      meterX +
      '" y="57">4</text><text x="' +
      meterX +
      '" y="73">4</text></g>';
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
    positions,
    zones,
  };
}
