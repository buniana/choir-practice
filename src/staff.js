// Drawing a line of notation, shared by the practice page and the covers.
function frameOf(song, width = 350) {
  const barCount = song.parts[0].length,
    starts =
      song.starts || Array.from({ length: barCount + 1 }, (_, m) => m * 16),
    meterOf = (m) => song.meters?.[m] || [4, 4];
  return {
    song,
    width,
    barCount,
    starts,
    meterOf,
    // Sixteenths per beat: compound time counts in dotted beats.
    beatOf: (m) => {
      const [n, d] = meterOf(m);
      return d >= 8 && n > 3 && n % 3 === 0 ? 48 / d : 16 / d;
    },
    clefOf: (j) =>
      song.clefs?.[j] || ["treble", "treble", "treble8", "bass"][j],
    staffLines: (j, m) => [song.parts[j][m], ...(song.more?.[j]?.[m] || [])],
  };
}
const esc = (word) =>
  word.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const path = (d, w = 1) =>
  '<path d="' +
  d +
  '" fill="none" stroke="currentColor" stroke-width="' +
  w +
  '"/>';
// A tie or slur as it is engraved: thin at both ends, full in the middle.
function bow(x1, y1, x2, y2, dir, height) {
  const lean = Math.min(26, (x2 - x1) * 0.28),
    side = (h) => [y1 + dir * h, y2 + dir * h],
    [a, b] = side(height),
    [c, d] = side(height - 2.2);
  return `<path d="M${x1} ${y1}C${x1 + lean} ${a} ${x2 - lean} ${b} ${x2} ${y2}C${x2 - lean} ${d} ${x1 + lean} ${c} ${x1} ${y1}z" fill="currentColor" stroke="currentColor" stroke-width=".5" stroke-linejoin="round"/>`;
}
// The flag of a single note as it is engraved: wide where it leaves the stem, then
// out and down to a fine point. dir is 1 when it hangs from the top of a stem.
function flag(x, y, dir, size) {
  const at = (...n) => n.map((v, i) => +(v * size * (i % 2 ? dir : 1)).toFixed(2)).join(" ");
  return `<path transform="translate(${x} ${y})" d="M0 0C${at(0.6, 5, 3.2, 7.4, 5.6, 10.4)}C${at(8.6, 14.2, 9, 18.4, 6.4, 23.6)}C${at(7.4, 18.6, 6.2, 14.8, 3.4, 11.8)}C${at(2.2, 10.5, 1, 9.5, 0, 9)}z" fill="currentColor" stroke="currentColor" stroke-width=".4" stroke-linejoin="round"/>`;
}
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
// One line of a part. The plain version is only the notation, for a cover.
function drawLine(frame, part, n, plainStaff = false) {
  const { song, width: full, starts, barCount, meterOf, beatOf, clefOf, staffLines } = frame;
  if (!song.lines[n]) return { svg: "", positions: [], zones: [] };
  const [a, b] = song.lines[n],
    bass = clefOf(part) === "bass",
    key = song.keys?.[a] ?? song.key,
    [beats, beatType] = meterOf(a),
    showMeter = a === 0 || String(meterOf(a - 1)) !== String(meterOf(a)),
    measures = song.parts[part].slice(a, b).map((_, i) => staffLines(part, a + i));
  let s = '<svg viewBox="0 4 ' + full + ' 121" aria-hidden="true">',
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
    .flatMap((_, i) => staffLines(part, a + i).flat())
    .map((e) => e[12])
    .filter(Boolean);
  const lyricY = !under.length ? 116 : under.some((u) => u[1]) ? 122 : 108;
  const meterX = key ? 36 + keyRoom(key) : bass ? 42 : 36,
    // Room for the tie that leads into a held first note.
    held = measures[0].some((line) => line[0]?.[5] & 2),
    start = meterX + (showMeter ? (beats > 9 ? 30 : 20) : held && key ? 9 : 2);
  const weights = measures.map(
    (lines) => columns(lines).reduce((s, c) => s + c.w, 10) + 12,
  );
  const total = weights.reduce((a, b) => a + b, 0),
    // On a wide page a short last line ends early instead of stretching across.
    unit = full > 350 && b === barCount ? Math.min(full - 4 - start, total * 2.6) : full - 4 - start,
    edge = start + unit;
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
    if (!plainStaff) s +=
      '<rect class="zone" data-bar="' +
      ml +
      '" x="' +
      (begin + 1) +
      '" y="6" width="' +
      (right - begin - 2) +
      '" height="117" rx="8"/>';
    if (!plainStaff)
      base +=
        '<text x="' +
        (m ? dx + 3 : 6) +
        '" y="19" fill="var(--hint)" font-size="12">' +
        (ml + 1) +
        "</text>";
    base += path("M" + right + " 42v32");
    if (ml === barCount - 1) base += path("M" + (edge - 3) + " 42v32", 3);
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
            beam += flag(x, tail - i * sign * 6, -sign, down ? 0.8 : p.flags > 1 ? 0.84 : 1);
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
          const both =
              shared &&
              lines.filter((l) => l.some((o) => near(o[0], t) && o[4])).length >
                1;
          notes +=
            '<text x="' +
            (acc ? -3 : 0) +
            '" y="' +
            (both ? (voice ? 121 : 108) : lyricY) +
            '" font-family="var(--rm-font)" text-anchor="middle" font-size="14"' +
            // Only a word too wide for its place is drawn narrower.
            (inkWidth(word) > cell - 3
              ? ' textLength="' + (cell - 3) + '" lengthAdjust="spacingAndGlyphs"'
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
            '" font-family="var(--rm-font)" text-anchor="middle" font-size="' +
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
  threads.forEach((positions, voice) => {
    // Away from the stem. Two voices on one staff curve apart.
    const curve = (p) => (threads.length > 1 ? (voice ? 1 : -1) : p.y > 58 ? 1 : -1);
    // High enough to pass over the notes in between.
    const slur = (from, to, x1, x2, inside) => {
      const dir = curve(from),
        y1 = from.y + dir * 8,
        y2 = to.y + dir * 8,
        clear = inside.map((p) => ((dir * (p.y - y1 - ((y2 - y1) * (p.x - x1)) / (x2 - x1)) + 8) / 3) * 4);
      return bow(x1, y1, x2, y2, dir, Math.min(26, Math.max(8, 5 + (x2 - x1) * 0.05, ...clear)));
    };
    positions.forEach((p, i) => {
      if (p.bits & 1) {
        // To the next note of the same pitch, or out to the end of the line.
        const end = [positions[i + 1]].find((q) => q && near(q.t, p.to)),
          x1 = p.x + 3,
          x2 = end ? end.x - 3 : edge - 2,
          dir = curve(p);
        if (x2 > x1 + 4)
          arcs += bow(x1, p.y + dir * 6.5, x2, p.y + dir * 6.5, dir, Math.min(11, 5 + (x2 - x1) * 0.06));
      }
      if (p.bits & 4) {
        const at = positions.findIndex((q, k) => k > i && q.bits & 8),
          end = positions[at] || p,
          x2 = at > 0 ? end.x : edge - 2;
        if (x2 > p.x + 8) arcs += slur(p, end, p.x, x2, positions.slice(i + 1, at > 0 ? at : undefined));
      }
    });
    const [first] = positions;
    if (!first) return;
    // Held over from the line before: a short tie right in front of the note.
    if (first.t === starts[a] && first.bits & 2) {
      const dir = curve(first),
        x2 = first.x - 3,
        x1 = Math.max(start - 2, x2 - 18);
      arcs += bow(x1, first.y + dir * 6.5, x2, first.y + dir * 6.5, dir, 6);
    }
    // A slur that began on the line before ends at its last note here.
    const last = positions.findIndex((p) => p.bits & 8),
      next = positions.findIndex((p) => p.bits & 4);
    if (last >= 0 && (next < 0 || last <= next) && a > 0) {
      const end = positions[last],
        x1 = Math.max(4, start - 8);
      if (end.x > x1 + 6) arcs += slur(end, end, x1, end.x, positions.slice(0, last));
    }
  });
  for (let k = 0; k < 5; k++)
    base +=
      '<path d="M4 ' +
      (42 + k * 8) +
      "H" +
      edge +
      '" stroke="currentColor" stroke-opacity=".62" stroke-width=".8"/>';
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
  if (plainStaff) return { svg: s + beam + notes + arcs + "</svg>" };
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
// The cover of a score: its first three lines with notes, so rests never fill it.
function coverLines(song) {
  const frame = frameOf(song),
    sung = (j) =>
      song.lines.flatMap(([a, b], n) =>
        song.parts[j]
          .slice(a, b)
          .some((_, i) => frame.staffLines(j, a + i).flat().some((e) => e[2]))
          ? [n]
          : [],
      ),
    part = Math.max(0, song.parts.findIndex((_, j) => sung(j).length)),
    found = sung(part);
  return (found.length ? found : [0])
    .slice(0, 3)
    .map((n) => drawLine(frame, part, n, true).svg)
    .join("");
}
