let noteGroups = [],
  lastPlaying = null,
  lastSelecting = null;
const live = q(".live"),
  ghost = q(".pageGhost"),
  glide = "cubic-bezier(.2,.78,.18,1)",
  settle = "cubic-bezier(.24,1.18,.4,1)";
const reduced = () =>
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
function motion(node, frames, duration = 240, easing = glide) {
  if (!node?.animate || reduced()) return null;
  return node.animate(frames, { duration, easing });
}
let leafAnim,
  ghostAnim,
  slideCommit = false;
function resetSlide() {
  leafAnim?.cancel();
  ghostAnim?.cancel();
  leafAnim = ghostAnim = null;
  live.style.transform = "";
  ghost.style.transform = "";
  ghost.hidden = true;
  ghost.innerHTML = "";
}
const shift = (y) => "translate3d(0," + y + "%,0)";
function pullPage(g, dy) {
  if (reduced() || !live.animate || !dy) return;
  const dir = -Math.sign(dy),
    to = g.from + dir;
  const valid = to >= 0 && to < pages;
  if (g.dir !== dir) {
    resetSlide();
    g.dir = dir;
    if (valid) {
      ghost.innerHTML = rows
        .map(
          (_, i) =>
            '<div class="notes">' + score(to * linesPerPage + i).svg + "</div>",
        )
        .join("");
      ghost.hidden = false;
    }
  }
  const distance = Math.abs(dy) / panel.getBoundingClientRect().height;
  g.shift =
    -dir *
    (valid
      ? Math.min(0.98, distance) * 100
      : 9 * (1 - Math.exp(-distance * 4)));
  live.style.transform = shift(g.shift);
  if (valid) ghost.style.transform = shift(g.shift + dir * 100);
}
function releasePage(g, to) {
  if (g.shift === undefined || reduced() || g.from !== shownPage()) {
    resetSlide();
    if (to !== null) turn(to);
    return;
  }
  const commit = to !== null && to >= 0 && to < pages && to === g.from + g.dir;
  const offset = g.shift + (commit ? g.dir * 100 : 0),
    other = offset + (commit ? -1 : 1) * g.dir * 100;
  if (commit) {
    ghost.innerHTML = live.innerHTML;
    slideCommit = true;
    turn(to);
    slideCommit = false;
  }
  live.style.transform = "";
  ghost.style.transform = "";
  const ms = commit ? Math.round(180 + Math.abs(offset) * 1.4) : 265;
  const curve = commit ? "cubic-bezier(.17,.82,.22,1)" : settle;
  leafAnim = motion(
    live,
    [{ transform: shift(offset) }, { transform: shift(0) }],
    ms,
    curve,
  );
  if (!ghost.hidden)
    ghostAnim = motion(
      ghost,
      [{ transform: shift(other) }, { transform: shift(other - offset) }],
      ms,
      curve,
    );
  if (leafAnim) leafAnim.onfinish = resetSlide;
  else resetSlide();
}
function draw() {
  const line = lineAt(pos),
    measure = barAt(pos) + 1,
    pg = shownPage(),
    page = pg * linesPerPage,
    key = part + "-" + page;
  const prevView = view;
  if (view !== key) {
    rows.forEach((r, i) => {
      r.disabled = !song.lines[page + i];
      const result = score(page + i);
      r.innerHTML = result.svg;
      r.loc = result.positions;
      r.zones = result.zones;
    });
    view = key;
    noteGroups = all(".live [data-at]");
  }
  if (prevView && prevView !== key && !gesture?.picking && !slideCommit) {
    resetSlide();
    const distance =
      pg === lastPage ? 0 : (pg > lastPage ? 1 : -1) * (playing ? 5 : 24);
    leafAnim = motion(
      live,
      [
        {
          transform: "translateY(" + distance + "px)",
          opacity: playing ? 0.86 : 0.4,
        },
        { transform: "translateY(0)", opacity: 1 },
      ],
      playing ? 105 : 245,
    );
  }
  lastPage = pg;
  if (!gesture?.rail) moveThumb(pg);
  rows.forEach((r, i) => {
    if (r.disabled) {
      r.setAttribute("aria-label", uiText("空行"));
      return;
    }
    r.setAttribute("aria-current", !selection && i + page === line);
    r.setAttribute(
      "aria-label",
      selection
        ? uiText("选择第 ") +
            describe(...song.lines[page + i]) +
            uiText(" 小节，左右方向键分别选首尾小节")
        : uiText("跳到第 ") + (song.lines[page + i][0] + 1) + uiText(" 小节"),
    );
  });
  noteGroups.forEach((g) =>
    g.classList.toggle(
      "now",
      !selection && pos >= Number(g.dataset.at) && pos < Number(g.dataset.to),
    ),
  );
  const bounds = selection ? selection.bounds : loop ? [left, right] : null;
  all(".live [data-from]").forEach((el) =>
    el.classList.toggle(
      "visible",
      !!selection && !!bounds && Number(el.dataset.from) === bounds[0],
    ),
  );
  all(".live [data-until]").forEach((el) =>
    el.classList.toggle(
      "visible",
      !!selection && !!bounds && Number(el.dataset.until) === bounds[1] - 1,
    ),
  );
  all(".live [data-bar]").forEach((el) => {
    const m = Number(el.dataset.bar),
      on = !!bounds && m >= bounds[0] && m < bounds[1];
    el.classList.toggle("inRange", on);
    el.classList.toggle("picking", on && !!selection);
  });
  const ticksToReturn = starts[right] - pos;
  const approaching =
    loop && playing && !selection && ticksToReturn > 0 && ticksToReturn <= 8;
  all(".live [data-return]").forEach((el) => {
    const active = approaching && Number(el.dataset.return) === right - 1;
    if (active) {
      const text =
        (Number(el.dataset.space) >= 104 ? uiText("↶ 回到 ") : "↶ ") +
        (left + 1);
      if (el.textContent !== text) el.textContent = text;
    }
    el.classList.toggle("showCue", active);
  });
  player.classList.toggle("looping", loop && !selection);
  player.classList.toggle("selecting", !!selection);
  q(".controls").hidden = !!selection;
  q(".loopEditor").hidden = !selection;
  if (lastSelecting !== !!selection) {
    if (lastSelecting !== null)
      motion(
        q(selection ? ".loopEditor" : ".controls"),
        [
          { opacity: 0, transform: "translateY(8px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        240,
      );
    lastSelecting = !!selection;
  }
  q(".editLoop").hidden = q(".leaveLoop").hidden = !loop || !!selection;
  if (loop)
    q(".editLoop").textContent =
      uiText("循环 ") + describe(left, right) + uiText("  ·  修改");
  if (selection) {
    // "3–12 小节" reads well, but "3 小节" alone would mean three bars.
    q(".chosen").textContent = bounds
      ? (isEnglish ? "Bars " : bounds[1] - bounds[0] > 1 ? "" : "第 ") + describe(...bounds) + uiText(" 小节")
      : loop
        ? uiText("未选择小节")
        : uiText("选择小节");
    // Changing a loop to nothing selected is how it ends.
    q(".chosen").classList.toggle("empty", loop && !bounds);
    q(".clearRange").hidden = !loop || !bounds;
    q(".commitLoop").disabled = !bounds && !loop;
    q(".commitLoop").textContent = !loop
      ? uiText("开始循环")
      : bounds
        ? uiText("完成")
        : uiText("退出循环");
  }
  q(".part .mine").textContent = brief(voices[part]);
  if (q(".part").dataset.clef !== signOf(part)) {
    q(".part").dataset.clef = signOf(part);
    q(".part .clef").innerHTML = clefIcon(part);
  }
  // The band behind the line being sung slides from line to line.
  const lit = selection || loop || pg !== currentPage() ? -1 : line - page;
  live.classList.toggle("lit", lit >= 0);
  live.classList.toggle("still", prevView !== key || !live.style.getPropertyValue("--line"));
  if (lit >= 0) live.style.setProperty("--line", lit);
  blockLoop(bounds);
  drawHearing();
  paceLoop();
  const pageLabel = pg + 1 + " / " + pages + uiText(" 页");
  if (q(".jump span").textContent !== pageLabel)
    q(".jump span").textContent = pageLabel;
  q(".location").textContent = selection
    ? (isEnglish ? "Bars " : "第 ") + describe(...range(pg)) + uiText(" 小节")
    : (isEnglish ? "Bar " : "第 ") + measure + uiText(" 小节");
  q(".location").hidden = !selection && pg !== currentPage();
  q(".back").hidden = !!selection || pg === currentPage();
  q(".back").textContent = uiText("回到第 ") + measure + uiText(" 小节");
  drawTempo();
  q(".loop").setAttribute("aria-pressed", loop);
  q(".loop").setAttribute(
    "aria-label",
    loop ? uiText("关闭循环") : uiText("选择循环小节"),
  );
  q(".play").setAttribute(
    "aria-label",
    playing ? uiText("暂停") : uiText("播放"),
  );
  if (lastPlaying !== playing) {
    q(".play").innerHTML =
      '<svg viewBox="0 0 24 24">' +
      (playing
        ? '<rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/>'
        : '<path d="M8.3 6.3v11.4l9.4 -5.7z" stroke="currentColor" stroke-width="3.6" stroke-linejoin="round"/>') +
      "</svg>";
    if (lastPlaying !== null)
      motion(
        q(".play svg"),
        [
          { transform: "scale(.7)", opacity: 0.45 },
          { transform: "scale(1)", opacity: 1 },
        ],
        210,
        settle,
      );
    lastPlaying = playing;
  }
  const notice =
    pg !== currentPage()
      ? uiText("点音符跳转，或回到当前播放位置")
      : song.intro && pos < 32
        ? mix === 2
          ? uiText("前两小节休止 · 第 3 小节进入")
          : uiText("钢琴前奏 · 第 3 小节进入")
        : prefs.tips
          ? uiText("上下滑动翻页 · 拖动右侧短线快速找谱")
          : "";
  const hint = selection
    ? gesture?.dragging
      ? uiText("拖到谱面上沿或下沿，停一下翻页")
      : !bounds
        ? loop
          ? uiText("在谱上重新拖选，或退出循环")
          : uiText("在谱上拖选一段，或轻点单个小节")
        : selection.anchor !== null
          ? uiText("可再点结束小节，或拖动两端微调")
          : uiText("拖动两端微调，或在谱上重新拖选")
    : issue ||
      (metro && playing
        ? uiText("节拍器已开启 · 第 ") +
          (1 + Math.floor((pos - starts[measure - 1]) / beatOf(measure - 1))) +
          uiText(" 拍 / ") +
          Math.ceil(
            (starts[measure] - starts[measure - 1]) / beatOf(measure - 1),
          )
        : loop
          ? uiText("点循环图标可退出循环")
          : notice);
  if (q(".foot").textContent !== hint) q(".foot").textContent = hint;
}
// Neighbouring bars of a range join into one block a line, drawn like the line
// being sung and as wide where it reaches the ends.
let blocked = "";
function blockLoop(bounds) {
  const key = bounds && [view, ...bounds, live.clientWidth, live.clientHeight].join();
  if (key === blocked) return;
  blocked = key;
  for (const r of rows) {
    const on = (bounds && !r.disabled && r.zones.filter((z) => z.measure >= bounds[0] && z.measure < bounds[1])) || [];
    r.classList.toggle("ranged", on.length > 0);
    if (!on.length) continue;
    const row = r.getBoundingClientRect(),
      page = notationBounds(r),
      at = (x) => page.left - row.left + (x * page.width) / staffWidth,
      first = on[0] === r.zones[0],
      last = on.at(-1) === r.zones.at(-1);
    r.style.setProperty("--from", (first ? -14 : at(on[0].begin + 1)) + "px");
    r.style.setProperty("--until", (last ? -14 : row.width - at(on.at(-1).end - 1)) + "px");
  }
}
const keys = new Map();
function pianoKey(note) {
  if (keys.has(note)) return keys.get(note);
  const sr = context.sampleRate,
    buf = context.createBuffer(1, Math.ceil(sr * 6.25), sr),
    data = buf.getChannelData(0);
  const fundamental = 440 * 2 ** ((note - 69) / 12),
    bright = (note - 48) / 32;
  const stiffness = 0.00018 + 0.00026 * bright ** 2;
  const weights = [
    0.63, 0.42, 0.25, 0.122, 0.091, 0.041, 0.017, 0.015, 0.027, 0.02, 0.011,
    0.006,
  ];
  for (let k = 1; k <= weights.length; k++) {
    const f =
      fundamental * k * Math.sqrt((1 + stiffness * k * k) / (1 + stiffness));
    if (f > sr * 0.45) break;
    const freq = (2 * Math.PI * f) / sr;
    const decay = Math.exp(
      -(0.83 + bright * 0.76 + 0.16 * k + 0.047 * k * k) / sr,
    );
    const level = weights[k - 1] * (k === 1 ? 0.73 + 0.33 * bright : 1);
    const phase = k * 0.59;
    for (const detune of [0, 0.00093]) {
      const w = freq * (1 + detune),
        c = 2 * Math.cos(w) * decay,
        d = decay * decay;
      let b = Math.sin(phase) * level * (detune ? 0.39 : 0.61),
        a = (Math.sin(phase - w) * level * (detune ? 0.39 : 0.61)) / decay;
      for (
        let i = 0,
          stop = Math.min(data.length, Math.ceil(-9 / Math.log(decay)));
        i < stop;
        i++
      ) {
        data[i] += b;
        const next = c * b - d * a;
        a = b;
        b = next;
      }
    }
  }
  let hammer = 0;
  for (let i = 0; i < sr * 0.09; i++) {
    const t = i / sr;
    hammer = 0.76 * hammer + 0.24 * (Math.random() * 2 - 1);
    data[i] =
      (data[i] +
        0.16 * hammer * Math.exp(-105 * t) +
        0.14 * Math.sin(2 * Math.PI * 116 * t) * Math.exp(-74 * t)) *
      Math.min(1, t / 0.004);
  }
  keys.set(note, buf);
  return buf;
}
const hits = new Map();
// Beatbox and drum-kit sounds, synthesised like the piano above.
function drumHit(note) {
  if (hits.has(note)) return hits.get(note);
  const kind = [35, 36].includes(note)
    ? "kick"
    : [38, 39, 40].includes(note)
      ? "snare"
      : [42, 44, 54, 69, 70].includes(note)
        ? "hat"
        : note === 46
          ? "open"
          : [49, 51, 52, 53, 55, 57, 59].includes(note)
            ? "cymbal"
            : [41, 43, 45, 47, 48, 50].includes(note)
              ? "tom"
              : "rim";
  const [seconds, tone, drop, toneDecay, noise, noiseDecay] = {
    kick: [0.35, 52, 95, 13, 0.05, 90],
    snare: [0.25, 185, 40, 26, 0.55, 22],
    hat: [0.09, 0, 0, 1, 0.4, 75],
    open: [0.4, 0, 0, 1, 0.36, 11],
    cymbal: [1.1, 0, 0, 1, 0.34, 4.5],
    tom: [0.4, 60 + (note - 41) * 9, 45, 11, 0.05, 60],
    rim: [0.07, 820, 0, 70, 0.3, 95],
  }[kind];
  const sr = context.sampleRate,
    buf = context.createBuffer(1, Math.ceil(sr * seconds), sr),
    data = buf.getChannelData(0);
  const thin = !tone || kind === "rim" || kind === "snare";
  let phase = 0,
    last = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / sr,
      white = Math.random() * 2 - 1;
    phase += (2 * Math.PI * (tone + drop * Math.exp(-32 * t))) / sr;
    data[i] =
      Math.min(1, t / 0.001) *
      Math.min(1, (seconds - t) / 0.01) *
      ((tone ? 1.5 * Math.sin(phase) * Math.exp(-toneDecay * t) : 0) +
        2 * noise * (thin ? white - last : white) * Math.exp(-noiseDecay * t));
    last = white;
  }
  hits.set(note, buf);
  return buf;
}
const sample = (j, p) => (song.drums?.includes(j) ? drumHit(p) : pianoKey(p));
const clicks = new Map();
function woodblock(accent) {
  if (clicks.has(accent)) return clicks.get(accent);
  const sr = context.sampleRate,
    b = context.createBuffer(1, Math.ceil(sr * 0.125), sr),
    v = b.getChannelData(0);
  for (let i = 0; i < v.length; i++) {
    const t = i / sr,
      x = 2 * Math.PI * (accent ? 1510 : 1000) * t;
    const hit = (Math.random() * 2 - 1) * 0.23 * Math.exp(-180 * t);
    v[i] =
      Math.min(1, i / (sr * 0.0009)) *
      (hit +
        (0.71 * Math.sin(x) + 0.25 * Math.sin(1.53 * x)) * Math.exp(-41 * t) +
        0.2 * Math.sin(2.29 * x) * Math.exp(-76 * t));
  }
  clicks.set(accent, b);
  return b;
}
const singers = song.parts.length,
  // Larger scores share the same headroom as four voices.
  balance = Math.min(1, 4 / singers);
let flashTimer,
  pulseTimer,
  channelGains = [];
function setMix() {
  channelGains.forEach((out, j) => {
    const amp =
      mix === 2
        ? j === part
          ? 0.235
          : 0
        : mix === 1
          ? part === j
            ? 0.18
            : j < singers
              ? 0.038 * balance
              : 0.022
          : j < singers
            ? 0.086 * balance
            : 0.048;
    out.gain.setTargetAtTime(amp, context.currentTime, 0.01);
  });
}
function clickAt(time, accent, beat) {
  const hit = context.createBufferSource();
  hit.buffer = woodblock(accent);
  const vol = context.createGain();
  vol.gain.value = accent ? 0.54 : 0.39;
  hit.connect(vol);
  vol.connect(clickBus);
  hit.start(time);
  clearTimeout(flashTimer);
  flashTimer = setTimeout(
    () => {
      if (!playing || !metro) return;
      swing(beat);
      q(".metro").classList.add("hit");
      clearTimeout(pulseTimer);
      pulseTimer = setTimeout(() => q(".metro").classList.remove("hit"), 105);
    },
    Math.max(0, (time - context.currentTime) * 1000),
  );
}
function silence() {
  serial++;
  clearTimeout(timer);
  clearTimeout(flashTimer);
  clearTimeout(pulseTimer);
  q(".metro").classList.remove("hit");
  if (!playing) restNeedle();
  for (const node of [bus, clickBus]) {
    if (!node) continue;
    node.gain.cancelScheduledValues(context.currentTime);
    node.gain.setTargetAtTime(0, context.currentTime, 0.004);
    setTimeout(() => node.disconnect(), 80);
  }
  bus = null;
  clickBus = null;
  channelGains = [];
}
function strike(j, d, p, time, tick) {
  const src = context.createBufferSource(),
    g = context.createGain();
  src.buffer = sample(j, p);
  const hold = song.drums?.includes(j)
    ? src.buffer.duration
    : Math.min(6, d * tick);
  g.gain.setValueAtTime(1, time);
  g.gain.setTargetAtTime(0.00001, time + hold * 0.96, 0.048);
  src.connect(g);
  g.connect(channelGains[j]);
  src.start(time);
  src.stop(time + hold + 0.29);
}
function run(nextStart) {
  silence();
  draw();
  if (!playing) return;
  const token = serial;
  bus = context.createGain();
  bus.connect(context.destination);
  clickBus = context.createGain();
  clickBus.gain.value = metro ? 1 : 0;
  clickBus.connect(context.destination);
  channelGains = song.events.map(() => {
    const node = context.createGain();
    node.gain.value = 0;
    node.connect(bus);
    return node;
  });
  setMix();
  let target = nextStart ?? context.currentTime + 0.045,
    first = true;
  function step() {
    if (serial !== token || !playing) return;
    const tick = 15 / rate(pos);
    const due = byTick[pos].slice();
    if (first && pos) {
      song.events.forEach((events, j) =>
        events.forEach(([s, d, p]) => {
          if (s < pos && s + d > pos) due.push([j, s + d - pos, p, 0]);
        }),
      );
    }
    first = false;
    due.forEach(([j, , p]) => sample(j, p));
    const at = Math.max(context.currentTime + 0.006, target);
    const inBar = pos - starts[barAt(pos)];
    if (inBar % beatOf(barAt(pos)) === 0) clickAt(at, inBar === 0, beatOf(barAt(pos)) * tick);
    due.forEach(([j, d, p, late]) => strike(j, d, p, at + late * tick, tick));
    target = at + tick;
    draw();
    timer = setTimeout(
      () => {
        if (serial !== token) return;
        if (loop && pos + 1 === starts[right]) {
          pos = starts[left];
          if (browsing === currentPage()) browsing = null;
          run(target);
          return;
        }
        if (pos === totalTicks - 1) {
          pos = 0;
          playing = false;
          browsing = null;
          silence();
          draw();
          save();
          return;
        }
        pos++;
        if (browsing === currentPage()) browsing = null;
        step();
      },
      Math.max(1, (target - context.currentTime - 0.024) * 1000),
    );
  }
  step();
}
function change() {
  run();
  save();
}
function go(t) {
  // Outside the loop there is nothing to jump to: it ends with its own buttons.
  if (loop && (t < starts[left] || t >= starts[right])) return stillLooping();
  pos = Math.floor(t + 0.01);
  browsing = null;
  change();
}
q(".play").onclick = async () => {
  if (playing) {
    playing = false;
    change();
    return;
  }
  try {
    context ??= new (window.AudioContext || window.webkitAudioContext)();
    await context.resume();
    if (context.state !== "running") throw Error();
    issue = "";
    playing = true;
    change();
  } catch (err) {
    playing = false;
    silence();
    issue = uiText("请检查浏览器声音设置，再点播放");
    draw();
  }
};
function pickRange() {
  selection = {
    anchor: null,
    bounds: loop ? [left, right] : null,
    resume: playing,
    page: browsing,
  };
  playing = false;
  silence();
  draw();
}
function pickBar(m) {
  if (selection.anchor === null) {
    selection.anchor = m;
    selection.bounds = [m, m + 1];
  } else {
    selection.bounds = [
      Math.min(m, selection.anchor),
      Math.max(m, selection.anchor) + 1,
    ];
    selection.anchor = null;
  }
  draw();
}
function clearRange() {
  selection.bounds = null;
  selection.anchor = null;
  draw();
}
q(".clearRange").onclick = () => {
  if (!selection || gesture?.picking) return;
  clearRange();
  q(".commitLoop").focus({ preventScroll: true });
};
q(".loop").onclick = () => {
  if (loop) {
    loop = false;
    draw();
    save();
  } else pickRange();
};
q(".editLoop").onclick = pickRange;
// For a loop many pages long, typing the bars is quicker than dragging.
q(".typeRange").onclick = () => {
  if (!selection || gesture?.picking) return;
  panelTitle(uiText("循环范围"), q(".typeRange"));
  const form = document.createElement("form");
  form.className = "voice-names bar-range";
  form.noValidate = true;
  form.innerHTML = `<div>${["起始小节", "结束小节"].map((t) => `<label><span>${uiText(t)}</span><input inputmode="numeric" autocomplete="off" maxlength="4"></label>`).join("")}</div><p role="status"></p><button class="primary">${uiText("完成")}</button>`;
  const [from, to] = form.querySelectorAll("input"),
    note = form.querySelector("p"),
    done = form.querySelector(".primary");
  if (selection.bounds) {
    from.value = selection.bounds[0] + 1;
    to.value = selection.bounds[1];
  }
  const outside = (field) => field.value && !(field.value >= 1 && field.value <= barCount);
  const check = () => {
    for (const field of [from, to]) {
      field.value = field.value.replace(/\D/g, "");
      field.setAttribute("aria-invalid", String(!!outside(field)));
    }
    const wrong = outside(from) || outside(to);
    note.classList.toggle("wrong", !!wrong);
    note.textContent = wrong
      ? isEnglish
        ? `Enter bars from 1 to ${barCount}`
        : `请输入 1 至 ${barCount} 之间的小节号`
      : isEnglish
        ? `${barCount} bars in all`
        : `全曲共 ${barCount} 小节`;
    done.disabled = wrong || !from.value || !to.value;
  };
  form.oninput = check;
  form.onsubmit = (e) => {
    e.preventDefault();
    if (done.disabled) return;
    // Either order works, as it does when dragging.
    const [a, b] = [Number(from.value), Number(to.value)].sort((x, y) => x - y);
    selection.bounds = [a - 1, b];
    selection.anchor = null;
    browsing = Math.floor(measureRow[a - 1] / linesPerPage);
    draw();
    opener = q(".commitLoop");
    close();
  };
  check();
  choices.append(form);
  fitVoiceEditor();
  from.focus({ preventScroll: true });
  from.select();
};
q(".cancelLoop").onclick = () => {
  if (!selection) return;
  if (gesture?.picking) abortDrag();
  const { page, resume } = selection;
  browsing = page;
  selection = null;
  draw();
  q(".loop").focus({ preventScroll: true });
  if (resume) q(".play").onclick();
};
q(".commitLoop").onclick = () => {
  if (!selection || gesture?.picking) return;
  const { bounds, resume, page } = selection,
    changing = loop;
  if (!bounds) {
    if (!loop) return;
    loop = false;
    selection = null;
    browsing = page;
    draw();
    save();
    q(".loop").focus({ preventScroll: true });
    if (resume) q(".play").onclick();
    return;
  }
  [left, right] = bounds;
  selection = null;
  browsing = null;
  pos = starts[left];
  loop = true;
  issue = "";
  draw();
  save();
  q(".loop").focus({ preventScroll: true });
  // A changed loop goes on playing only if it was playing before.
  if (changing && !resume) return;
  return q(".play").onclick();
};
rows.forEach(
  (r) =>
    (r.onkeydown = (e) => {
      if (selection && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        pickBar((e.key === "ArrowLeft" ? r.zones[0] : r.zones.at(-1)).measure);
      }
    }),
);
rows.forEach(
  (r) =>
    (r.onclick = (e) => {
      if (preventTap && e.detail) return;
      const box = notationBounds(r),
        x = ((e.clientX - box.left) * staffWidth) / box.width;
      if (selection) {
        const zone = e.detail
          ? r.zones.find((z) => x < z.end) || r.zones.at(-1)
          : r.zones[0];
        pickBar(zone.measure);
        return;
      }
      const note = e.detail
        ? r.loc.reduce((a, b) =>
            Math.abs(a.x - x) < Math.abs(b.x - x) ? a : b,
          )
        : r.loc[0];
      go(note.t);
    }),
);
function turn(pg) {
  const dest = Math.min(pages - 1, Math.max(0, pg));
  browsing = dest === currentPage() ? null : dest;
  draw();
  save();
}
q(".back").onclick = () => turn(currentPage());
const panel = q(".score"),
  edge = q(".rail"),
  bubble = q(".bubble");
function moveThumb(pg) {
  edge.setAttribute("data-drag", String(!!gesture?.rail));
  rail.forEach((b, i) => {
    b.setAttribute("aria-current", i === pg);
    b.setAttribute("data-close", Math.abs(i - pg) === 1);
  });
}
rail.forEach(
  (b, i) =>
    (b.onclick = (e) => {
      if (!e.detail) turn(i);
    }),
);
function preview(y) {
  const bounds = edge.getBoundingClientRect();
  const pg = Math.max(
    0,
    Math.min(pages - 1, Math.floor((pages * (y - bounds.top)) / bounds.height)),
  );
  const frame = panel.getBoundingClientRect();
  const entering = bubble.hidden;
  gesture.preview = pg;
  bubble.hidden = false;
  bubble.style.top =
    (100 * (bounds.top - frame.top + ((pg + 0.5) * bounds.height) / pages)) /
      frame.height +
    "%";
  q(".bubble div").textContent =
    (isEnglish ? "Page " : "第 ") +
    (pg + 1) +
    uiText(" 页 · ") +
    describe(...range(pg)) +
    uiText(" 小节");
  q(".bubble small").textContent = lyrics(...range(pg)).slice(0, 30);
  if (entering)
    motion(
      bubble,
      [
        { opacity: 0, transform: "translate(7px,-50%) scale(.93)" },
        { opacity: 1, transform: "translate(0,-50%) scale(1)" },
      ],
      210,
      settle,
    );
  moveThumb(pg);
}
function hitBar(x, y) {
  const r = rows
    .filter((r) => !r.disabled)
    .reduce((best, candidate) => {
      const dist = (row) => {
        const box = notationBounds(row);
        return Math.abs(y - box.top - box.height / 2);
      };
      return dist(candidate) < dist(best) ? candidate : best;
    });
  const box = notationBounds(r),
    px = ((x - box.left) * staffWidth) / box.width;
  const zone = r.zones.find((z) => px <= z.end) || r.zones.at(-1);
  let grip = null;
  if (selection?.bounds) {
    const [a, b] = selection.bounds;
    for (const z of r.zones) {
      if (a === z.measure && Math.abs(px - z.begin - 3) < 22) grip = "start";
      if (b - 1 === z.measure && Math.abs(px - z.end + 3) < 22) grip = "end";
    }
  }
  return { m: zone.measure, grip };
}
let lastTap = null;
function startDrag(g, e) {
  const { m, grip } = hitBar(e.clientX, e.clientY);
  const old = selection.bounds;
  Object.assign(g, {
    picking: true,
    grip,
    anchor: grip === "start" ? old[1] - 1 : grip === "end" ? old[0] : m,
    orig: old,
    origAnchor: selection.anchor,
    origPage: browsing,
    dir: 0,
  });
  preventTap = true;
  panel.setPointerCapture?.(e.pointerId);
  if (!grip) pickBar(m);
}
function stretchTo(g, m) {
  const a = Math.min(g.anchor, m),
    b = Math.max(g.anchor, m) + 1;
  const same = selection.bounds?.[0] === a && selection.bounds?.[1] === b;
  selection.bounds = [a, b];
  selection.anchor = null;
  if (!same || !g.painted) draw();
  g.painted = true;
}
function edgeTurn(g, dir) {
  if (g.dir === dir) return;
  clearTimeout(g.wait);
  g.dir = dir;
  if (!dir) return;
  function flip() {
    if (gesture !== g || !selection || g.dir !== dir) return;
    const next = shownPage() + dir;
    if (next < 0 || next >= pages) return;
    browsing = next === currentPage() ? null : next;
    const [a, b] = range(next);
    g.painted = false;
    g.landed = true;
    stretchTo(g, dir > 0 ? a : b - 1);
    g.wait = setTimeout(flip, 950);
  }
  g.wait = setTimeout(flip, 570);
}
function dragMove(g, e) {
  if (!g.dragging && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6) return;
  g.dragging = true;
  const box = panel.getBoundingClientRect(),
    pad = Math.min(24, box.height * 0.052);
  const dir =
    e.clientY < box.top + pad
      ? -1
      : e.clientY > box.top + box.height - pad
        ? 1
        : 0;
  if (g.landed && dir === g.dir) return;
  g.landed = false;
  const dest = hitBar(e.clientX, e.clientY).m;
  stretchTo(g, dest);
  edgeTurn(g, dir);
}
function abortDrag() {
  const g = gesture;
  clearTimeout(g?.hold);
  resetSlide();
  if (g?.picking && selection) {
    clearTimeout(g.wait);
    selection.bounds = g.orig;
    selection.anchor = g.origAnchor;
    browsing = g.origPage;
  }
  gesture = null;
  bubble.hidden = true;
  draw();
}
panel.onpointerdown = (e) => {
  if (e.button !== 0 || !e.isPrimary || gesture) return;
  resetSlide();
  preventTap = false;
  const g = (gesture = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    rail: edge.contains(e.target),
    from: shownPage(),
  });
  if (g.rail) {
    preventTap = true;
    panel.setPointerCapture?.(e.pointerId);
    preview(e.clientY);
    return;
  }
  if (selection) {
    startDrag(g, e);
    return;
  }
  const bounds = edge.getBoundingClientRect();
  if (
    e.clientX >= bounds.left &&
    e.clientX <= bounds.left + bounds.width &&
    e.clientY >= bounds.top &&
    e.clientY <= bounds.top + bounds.height
  ) {
    g.hold = setTimeout(() => {
      if (gesture !== g) return;
      g.rail = true;
      preventTap = true;
      preview(g.y);
    }, 230);
  }
  const target = e.target.closest("button") || panel;
  target.setPointerCapture?.(e.pointerId);
};
panel.onpointermove = (e) => {
  if (!gesture || e.pointerId !== gesture.id) return;
  if (gesture.picking) {
    dragMove(gesture, e);
    return;
  }
  if (gesture.rail) {
    preview(e.clientY);
    return;
  }
  const deltaY = Math.abs(e.clientY - gesture.y);
  if (Math.hypot(e.clientX - gesture.x, deltaY) > 7) {
    clearTimeout(gesture.hold);
    preventTap = true;
  }
  if (deltaY > 7 || gesture.shift !== undefined)
    pullPage(gesture, e.clientY - gesture.y);
};
panel.onpointerup = (e) => {
  if (!gesture || e.pointerId !== gesture.id) return;
  const g = gesture,
    dy = e.clientY - g.y;
  clearTimeout(g.hold);
  if (g.rail) preview(e.clientY);
  if (g.picking) {
    dragMove(g, e);
    clearTimeout(g.wait);
    gesture = null;
    // A double tap clears the selection.
    const tap = !g.dragging && { x: g.x, y: g.y, at: performance.now() };
    if (
      tap &&
      lastTap &&
      tap.at - lastTap.at < 350 &&
      Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) < 24
    ) {
      lastTap = null;
      clearRange();
      return;
    }
    lastTap = tap;
    draw();
    return;
  }
  gesture = null;
  bubble.hidden = true;
  if (g.rail) turn(g.preview);
  else if (Math.abs(dy) > 26) {
    preventTap = true;
    releasePage(g, g.from - Math.sign(dy));
  } else if (g.shift !== undefined) releasePage(g, null);
};
// When the browser takes the finger away in the middle of a drag, the bars
// chosen so far stay chosen.
panel.onpointercancel = panel.onlostpointercapture = (e) => {
  if (gesture?.id !== e.pointerId) return;
  if (!gesture.picking || !gesture.dragging) return abortDrag();
  clearTimeout(gesture.wait);
  gesture = null;
  draw();
};
panel.oncontextmenu = (e) => {
  if (selection || gesture?.rail) e.preventDefault();
};
let lastWheel = -1000,
  delta = 0;
panel.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey || !e.deltaY) return;
    if (gesture) {
      e.preventDefault();
      return;
    }
    const time = performance.now(),
      interval = time - lastWheel;
    if (interval > 180) delta = 0;
    const dest = shownPage() + Math.sign(e.deltaY);
    if ((dest < 0 || dest >= pages) && interval > 180) return;
    lastWheel = time;
    e.preventDefault();
    if (delta === Infinity) return;
    delta += e.deltaY * (e.deltaMode ? 24 : 1);
    if (Math.abs(delta) > 15) {
      turn(dest);
      delta = Infinity;
    }
  },
  { passive: false },
);
panel.onkeydown = (e) => {
  if (["ArrowDown", "PageDown", "ArrowUp", "PageUp"].includes(e.key)) {
    e.preventDefault();
    turn(shownPage() + (e.key.endsWith("Up") ? -1 : 1));
  }
};
const cover = q(".cover"),
  player = q(".player");
const sheet = q(".sheet");
let modalEnter,
  modalFade,
  closing = false;
let noticeTimer;
function hideNotice() {
  clearTimeout(noticeTimer);
  q(".sheet-toast").classList.remove("visible");
}
function showNotice(message, warning = false) {
  clearTimeout(noticeTimer);
  const toast = q(".sheet-toast");
  toast
    .querySelector("path")
    .setAttribute(
      "d",
      warning
        ? "M12 8v5m0 3v.1M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0"
        : "M5.3 12.1l2.9 2.9q1.5 1.5 3 0L18.7 7.5",
    );
  toast.classList.toggle("warning", warning);
  toast.querySelector("span").textContent = message;
  toast.classList.add("visible");
  noticeTimer = setTimeout(hideNotice, warning ? 2200 : 1600);
}
function showSheet() {
  hideNotice();
  q(".sheet-toast span").textContent = "";
  if (gesture) abortDrag();
  resetSlide();
  modalEnter?.cancel();
  modalFade?.cancel();
  closing = false;
  gesture = null;
  bubble.hidden = true;
  preventTap = false;
  player.inert = true;
  cover.hidden = false;
  modalFade = motion(
    cover,
    [
      { backgroundColor: "rgba(0,0,0,0)" },
      { backgroundColor: "rgba(0,0,0,.2)" },
    ],
    230,
  );
  modalEnter = motion(
    sheet,
    [{ transform: "translateY(100%)" }, { transform: "translateY(0)" }],
    355,
    "cubic-bezier(.18,.9,.25,1.035)",
  );
}
// The first time, a part has to be picked before the sheet goes away.
let mustChoose = false;
function close() {
  if (closing || cover.hidden || mustChoose) return;
  hideNotice();
  closing = true;
  const finish = () => {
    closing = false;
    cover.hidden = true;
    q(".tempo-panel").hidden = true;
    player.inert = false;
    opener?.focus({ preventScroll: true });
  };
  if (!sheet.animate || reduced()) {
    finish();
    return;
  }
  const start = getComputedStyle(sheet).transform;
  modalEnter?.cancel();
  modalFade?.cancel();
  modalFade = motion(cover, [{ opacity: 1 }, { opacity: 0 }], 190, "ease-in");
  modalEnter = motion(
    sheet,
    [{ transform: start }, { transform: "translateY(100%)" }],
    190,
    "cubic-bezier(.36,0,.78,.36)",
  );
  if (modalEnter) modalEnter.onfinish = finish;
  else finish();
}
q(".sheet button").onclick = close;
cover.onclick = (e) => {
  if (e.target === cover) close();
};
root.onkeydown = (e) => {
  if (e.key === "Escape") {
    if (!cover.hidden) close();
    else if (selection) q(".cancelLoop").onclick();
  }
};
function menu(from, title, options, selected, action) {
  opener = from;
  q(".sheet strong").textContent = title;
  q(".choices").replaceChildren();
  options.forEach((o, i) => {
    const b = document.createElement("button");
    const label = document.createElement("span");
    label.textContent = spoken(o);
    b.className = "voice-row";
    b.innerHTML = `<span class="clef" aria-hidden="true">${clefIcon(i)}</span>`;
    b.append(label);
    b.setAttribute("aria-pressed", selected === i);
    if (i === selected) {
      let m = document.createElement("span");
      m.className = "tick";
      m.innerHTML = iconLines("tick");
      b.append(m);
    }
    b.onclick = () => {
      const from = clefFrom(b),
        before = part;
      action(i);
      close();
      setMix();
      draw();
      save();
      flyToPart(from);
      if (part !== before) settleNotes();
    };
    q(".choices").append(b);
  });
  if (cover.hidden || closing) showSheet();
  sheet.scrollTop = 0;
  (q(".choices button[aria-pressed=true]") || q(".choices button")).focus({
    preventScroll: true,
  });
}
function chooseVoice() {
  menu(q(".part"), uiText("我的声部"), voices, part, (i) => {
    part = i;
    voiced = true;
  });
  action(uiText("修改声部名字"), editVoices).classList.add("quiet");
}
function askVoice() {
  menu(q(".part"), uiText("选择你的声部"), voices, -1, (i) => {
    part = i;
    voiced = true;
    mustChoose = false;
    q(".sheet > .line > button").style.visibility = "";
  });
  mustChoose = true;
  q(".sheet > .line > button").style.visibility = "hidden";
  const tip = document.createElement("p");
  tip.textContent = uiText("你的选择会被保存，可随时在右上角更改。");
  choices.prepend(tip);
  choices.querySelectorAll("button").forEach((b) => b.removeAttribute("aria-pressed"));
  sheet.tabIndex = -1;
  sheet.style.outline = "none";
  sheet.focus({ preventScroll: true });
}
function editVoices(focusIndex = part) {
  q(".sheet strong").textContent = uiText("选择要改名的声部");
  choices.replaceChildren();
  const items = voices.map((name, index) => {
    const button = action(spoken(name), () => editVoiceName(index));
    button.classList.add("voice-rename-row");
    const names = document.createElement("span");
    names.textContent = spoken(name);
    if (name !== standardNames[index]) {
      const original = document.createElement("small");
      original.textContent = spoken(standardNames[index]);
      names.append(original);
    }
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.className = "arrow";
    arrow.innerHTML = iconLines("next");
    button.replaceChildren(names, arrow);
    return button;
  });
  action(uiText("返回声部列表"), chooseVoice).classList.add("quiet");
  items[focusIndex]?.focus();
}
function fitVoiceEditor() {
  const viewport = window.visualViewport;
  if (!viewport || cover.hidden || !q(".voice-names")) return;
  const visibleBottom = viewport.offsetTop + viewport.height;
  const hiddenBottom = Math.max(0, cover.getBoundingClientRect().bottom - visibleBottom);
  cover.style.setProperty("--voice-keyboard-inset", hiddenBottom + "px");
}
window.visualViewport?.addEventListener("resize", fitVoiceEditor);
window.visualViewport?.addEventListener("scroll", fitVoiceEditor);
function editVoiceName(index) {
  q(".sheet strong").textContent = uiText("修改声部名字");
  choices.replaceChildren();
  const form = document.createElement("form");
  form.className = "voice-names";
  const field = document.createElement("label");
  const label = document.createElement("span");
  label.textContent = spoken(standardNames[index]);
  const input = document.createElement("input");
  input.type = "text";
  input.autocomplete = "off";
  input.enterKeyHint = "done";
  input.placeholder = spoken(standardNames[index]);
  input.value = customNames[index] || "";
  input.maxLength = 20;
  input.setAttribute("aria-describedby", "voice-name-help");
  field.append(label, input);
  // The typed name suggests an icon, until one is picked by hand.
  let role = roles[index] || "",
    picked = !!role;
  const icons = document.createElement("fieldset");
  icons.className = "roles";
  icons.innerHTML = `<legend>${uiText("图标")}</legend><div>${roleNames.map(([name, text]) => `<button type="button">${clefIcon(index, name || frame.clefOf(index))}${uiText((!name && { bass: "低音谱号", drums: "打击乐" }[frame.clefOf(index)]) || text)}</button>`).join("")}</div>`;
  const options = [...icons.querySelectorAll("button")],
    showRole = () =>
      options.forEach((b, i) => b.setAttribute("aria-pressed", roleNames[i][0] === role));
  options.forEach(
    (b, i) =>
      (b.onclick = () => {
        role = roleNames[i][0];
        picked = true;
        showRole();
      }),
  );
  input.oninput = () => {
    if (picked) return;
    role = roleOf(input.value);
    showRole();
  };
  showRole();
  const help = document.createElement("p");
  help.id = "voice-name-help";
  help.textContent = uiText("留空会使用原名，名称和图标保存在这台设备");
  const footer = document.createElement("div");
  footer.className = "voice-name-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = uiText("取消");
  cancel.onclick = () => editVoices(index);
  const saveButton = document.createElement("button");
  saveButton.type = "submit";
  saveButton.className = "primary";
  saveButton.textContent = uiText("保存名称");
  form.onsubmit = (event) => {
    event.preventDefault();
    renameVoice(index, input.value, role);
    editVoices(index);
  };
  footer.append(cancel, saveButton);
  form.append(field, icons, help, footer);
  choices.append(form);
  sheet.scrollTop = 0;
  fitVoiceEditor();
  input.focus({ preventScroll: true });
  if (input.value) input.select();
}
q(".part").onclick = chooseVoice;
function drawTempo() {
  const now = rate(pos),
    [, speed, word] = mark(pos);
  q(".tempo b").textContent = now;
  q(".speed").setAttribute(
    "aria-label",
    uiText("练习速度 ") + now + uiText(" BPM，点击调整"),
  );
  const matches = now === speed;
  q(".restore").setAttribute("data-match", String(matches));
  q(".restore").setAttribute(
    "aria-label",
    uiText("跟随原谱变速，当前原速 ") +
      speed +
      " BPM" +
      (matches ? uiText("，与练习速度一致") : ""),
  );
  q(".metro").setAttribute("aria-pressed", String(metro));
  q(".source").textContent =
    uiText("原谱 ") +
    (word === "试播" ? uiText(word) : word) +
    "  ♩ = " +
    speed +
    "  ·  " +
    (manual
      ? matches
        ? uiText("固定速度，与原速一致")
        : uiText("固定速度")
      : uiText("跟随原谱变速"));
  q(".restore").textContent = uiText("跟随原谱  ") + speed;
  q(".minus").disabled = now <= 30;
  q(".plus").disabled = now >= 240;
  if (document.activeElement !== q(".bpm")) q(".bpm").value = now;
  q(".bpm-slider").value = now;
}
function setTempo(n, commit = true) {
  if (!Number.isFinite(n)) return;
  bpm = Math.max(30, Math.min(240, Math.round(n)));
  manual = true;
  drawTempo();
  if (commit) save();
}
q(".metro").onclick = () => {
  metro = !metro;
  if (clickBus) {
    clickBus.gain.cancelScheduledValues(context.currentTime);
    clickBus.gain.setValueAtTime(metro ? 1 : 0, context.currentTime);
  }
  if (!metro) {
    q(".metro").classList.remove("hit");
    restNeedle();
  }
  draw();
  save();
};
q(".speed").onclick = (e) => {
  opener = e.currentTarget;
  q(".sheet strong").textContent = uiText("练习速度");
  q(".choices").replaceChildren();
  q(".tempo-panel").hidden = false;
  drawTempo();
  showSheet();
  q(".bpm-slider").focus({ preventScroll: true });
};
q(".minus").onclick = () => setTempo(rate(pos) - 1);
q(".plus").onclick = () => setTempo(rate(pos) + 1);
q(".restore").onclick = () => {
  manual = false;
  drawTempo();
  save();
};
q(".bpm-slider").oninput = (e) => setTempo(Number(e.target.value), false);
q(".bpm-slider").onchange = save;
q(".bpm").onchange = (e) => {
  const field = e.target;
  if (field.value !== "") setTempo(Number(field.value));
  field.value = rate(pos);
};
q(".bpm").onkeydown = (e) => {
  if (e.key === "Enter") {
    e.target.blur();
    close();
  }
};
q(".done").onclick = close;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (playing) {
      playing = false;
      silence();
      draw();
    }
    save();
  }
});
