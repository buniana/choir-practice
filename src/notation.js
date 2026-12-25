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
  customNames = JSON.parse(deviceMemory().getItem(namesKey)) || {};
} catch {}
// An icon for a part, next to its own name. The clef on the score stays.
const roleNames = [["", "高音谱号"], ["lead", "领唱"], ["group", "小组"], ["beatbox", "B-box"]],
  rolesKey = "choir:roles:" + id,
  roleOf = (name) =>
    /b[ -]*box|beat|打击|口技/i.test(name)
      ? "beatbox"
      : /小组|重唱|group/i.test(name)
        ? "group"
        : /领唱|独唱|solo|lead/i.test(name)
          ? "lead"
          : "";
let roles = {};
try {
  for (const [j, role] of Object.entries(JSON.parse(deviceMemory().getItem(rolesKey)) || {}))
    if (role && roleNames.some(([known]) => known === role)) roles[j] = role;
} catch {}
const voices = standardNames.map((name, j) =>
  typeof customNames[j] === "string" && customNames[j] ? customNames[j] : name,
);
// Beside a clef the letter is not needed: 女高声部 in lists, 女高 on the button.
const spoken = (name) =>
    isEnglish ? name : name.replace(/^[SATB](\S*) ([女男][高低]声部)$/, (_, n, voice) => voice + (n && " " + n)),
  brief = (name) => (isEnglish ? name : spoken(name).replace(/^([女男][高低])声部/, "$1")),
  // The clef printed on the score, unless the singer gave the part its role.
  signOf = (j) => roles[j] || frame.clefOf(j),
  clefIcon = (j, clef = signOf(j)) => {
    return iconLines(folderIcons[clef] ? clef : "note");
  };
function renameVoice(index, text, role = "") {
  const name = text.trim().slice(0, 20);
  if (name && name !== standardNames[index]) customNames[index] = name;
  else delete customNames[index];
  voices[index] = customNames[index] || standardNames[index];
  if (role) roles[index] = role;
  else delete roles[index];
  try {
    if (Object.keys(roles).length) deviceMemory().setItem(rolesKey, JSON.stringify(roles));
    else deviceMemory().removeItem(rolesKey);
    if (Object.keys(customNames).length)
      deviceMemory().setItem(namesKey, JSON.stringify(customNames));
    else deviceMemory().removeItem(namesKey);
  } catch {}
  draw();
}
const rows = all(".notes").slice(0, linesPerPage),
  mixes = ["听合唱", "突出我的", "只听我的"];
// Lines, pages and the rail follow the part that is read.
let pages, measureRow, rail;
function arrange() {
  song.lines = layout({ ...song, lines: [] }, staffWidth, part).lines;
  pages = Math.ceil(song.lines.length / linesPerPage);
  measureRow = song.parts[0].map((_, m) => song.lines.findIndex(([a, b]) => m >= a && m < b));
  rail = Array.from({ length: pages }, (_, i) => {
    const b = document.createElement("button");
    b.setAttribute("aria-label", (isEnglish ? "Page " : "第 ") + (i + 1) + uiText(" 页"));
    b.onclick = (e) => {
      if (!e.detail) turn(i);
    };
    return b;
  });
  q(".rail").replaceChildren(...rail);
  q(".rail").hidden = pages < 2;
  root.style.setProperty("--rail-height", Math.min(pages * 12, 210) + "px");
  view = "";
}
function setPart(i) {
  part = i;
  voiced = true;
  browsing = null;
  arrange();
  lastPage = currentPage();
}
const byTick = Array.from({ length: totalTicks }, () => []);
song.events.forEach((list, j) =>
  list.forEach(([t, d, p]) => {
    // Playback steps in sixteenths. Tuplets start part of the way through one.
    const tick = Math.floor(t + 0.01);
    byTick[tick]?.push([j, d, p, Math.max(0, t - tick)]);
  }),
);
// Whether the singer has picked a part, for this score or by name in another.
let voiced = voices.length < 2;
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
arrange();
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
function lyrics(a, b) {
  return (
    song.parts[part]
      .slice(a, b)
      .flatMap((bar, i) => staffLines(part, a + i).flat())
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
  if (voices[p.part] && p.voiced) {
    setPart(Number(p.part));
  }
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
    deviceMemory().setItem(
      storageKey,
      JSON.stringify({
        v: 7,
        part,
        voiced,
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
    if (voiced && voices.length > 1)
      deviceMemory().setItem("choir:voice-name", standardNames[part]);
  } catch {
    /* Storage may be unavailable in private browsing. */
  }
}
const score = (n) => drawLine(frame, part, n);
