// The row of tools under the score: who is heard, the metronome's hand and the
// arrows of the loop. Then the way a chosen part finds its button.
const hear = q(".hear"),
  hears = q(".hears"),
  personLines = '<circle cx="12" cy="8" r="2.9"/><path d="M6.8 19q0-5.3 5.2-5.3t5.2 5.3z"/>',
  mine = personLines.replaceAll("/>", ' class="tint"/>') + personLines,
  sideLines = '<path d="M6.6 7.2a2.3 2.3 0 1 0-.9 4.3M2 17.5q0-3.6 3.2-3.9"/>',
  sideFill = '<circle class="tint" cx="5.2" cy="9.25" r="2.3"/><path class="tint" d="M2 17.5q0-3.6 3.2-3.9q1.3-.1 2.2.4q-1.5 1.4-1.8 3.5z"/>',
  bothSides = (side) => side + `<g transform="matrix(-1 0 0 1 24 0)">${side}</g>`,
  hearArt = [bothSides(sideFill + sideLines) + mine, bothSides(sideLines) + mine, mine];
hears.innerHTML = mixes
  .map(
    (name, i) =>
      `<button type="button" role="menuitemradio" tabindex="-1"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${hearArt[i]}</svg><span>${uiText(name)}</span></button>`,
  )
  .join("");
// One drawing for all three, so a switch is a movement: the two at the sides
// step behind the one in front, or out again.
function drawHearing() {
  const before = hear.dataset.mix;
  if (before === String(mix)) return;
  const name = uiText(mixes[mix]);
  hear.dataset.mix = mix;
  hear.querySelector(".word").textContent = name;
  hear.setAttribute(
    "aria-label",
    isEnglish
      ? `Listening: ${name}. Tap to switch, hold to choose`
      : `听法：${name}。点按切换，长按选择`,
  );
  [...hears.children].forEach((b, i) => b.setAttribute("aria-checked", i === mix));
  if (!before) return;
  motion(
    hear.querySelector(".word"),
    [{ opacity: 0, translate: "0 4px" }, { opacity: 1, translate: "0 0" }],
    240,
    "ease-out",
  );
  if (mix === 1)
    motion(
      hear.querySelector(".me"),
      [{ scale: 1 }, { scale: 1.1, offset: 0.4 }, { scale: 1 }],
      380,
      "ease-in-out",
    );
}
function setHearing(i) {
  mix = i;
  setMix();
  draw();
  save();
}
function openHears(open = true) {
  hears.hidden = !open;
  hear.setAttribute("aria-expanded", String(open));
  [...hears.children].forEach((b) => b.classList.remove("over"));
}
function pickHearing(b) {
  openHears(false);
  setHearing([...hears.children].indexOf(b));
}
hears.onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  pickHearing(b);
  hear.focus({ preventScroll: true });
};
// A tap goes on to the next one. Holding opens the list: slide to one and let
// go, or let go and tap it.
let holding,
  held = false;
const under = (e) =>
  document.elementFromPoint?.(e.clientX, e.clientY)?.closest(".hears button");
hear.onpointerdown = (e) => {
  if (e.button) return;
  hear.setPointerCapture?.(e.pointerId);
  held = false;
  clearTimeout(holding);
  holding = setTimeout(() => {
    held = true;
    openHears();
    navigator.vibrate?.(8);
  }, 380);
};
hear.onpointermove = (e) => {
  if (!held || hears.hidden) return;
  const b = under(e);
  for (const x of hears.children) x.classList.toggle("over", x === b);
};
hear.onpointerup = (e) => {
  clearTimeout(holding);
  const b = held && !hears.hidden && under(e);
  if (b) pickHearing(b);
};
hear.onpointercancel = () => clearTimeout(holding);
hear.oncontextmenu = (e) => e.preventDefault();
hear.onclick = () => {
  if (held) held = false;
  else if (!hears.hidden) openHears(false);
  else setHearing((mix + 1) % mixes.length);
};
q(".hearing").onkeydown = (e) => {
  const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (step) {
    e.preventDefault();
    const list = [...hears.children],
      at = list.indexOf(document.activeElement);
    if (hears.hidden) openHears();
    list[at < 0 ? mix : (at + step + list.length) % list.length].focus();
  } else if (e.key === "Escape" && !hears.hidden) {
    e.stopPropagation();
    openHears(false);
    hear.focus({ preventScroll: true });
  } else if (e.key === "Tab") openHears(false);
};
document.addEventListener(
  "pointerdown",
  (e) => {
    if (!hears.hidden && !e.target.closest(".hearing")) openHears(false);
  },
  true,
);

// The hand reaches one side on every click, and is on its way to the other
// until the next.
const needle = q(".needle");
let farSide = false;
function swing(seconds) {
  if (reduced()) return;
  farSide = !farSide;
  needle.style.transition = `rotate ${Math.round(seconds * 1000)}ms cubic-bezier(.37,0,.63,1)`;
  needle.style.rotate = farSide ? "-55.5deg" : "0deg";
}
function restNeedle() {
  farSide = false;
  needle.style.transition = "";
  needle.style.rotate = "";
}

// Every few seconds the two arrows of a playing loop run half way round their
// track, one after the other. Then the drawing is as before.
const track = q(".track"),
  heads = all(".loop .head");
let laps,
  wasLooping = null;
function runLoop() {
  if (!track.animate || !track.getTotalLength || reduced()) return;
  const whole = track.getTotalLength(),
    steps = [];
  let turned = 0;
  for (let i = 0; i <= 36; i++) {
    const d = 18.8 + (whole / 2) * (i / 36),
      p = track.getPointAtLength(d % whole),
      b = track.getPointAtLength((d - 2.4 + whole) % whole);
    let angle = (Math.atan2(p.y - b.y, p.x - b.x) * 180) / Math.PI;
    while (angle < turned - 90) angle += 360;
    turned = angle;
    steps.push({ transform: `translate(${p.x}px,${p.y}px) rotate(${angle}deg)` });
  }
  const pace = [900, "cubic-bezier(.5,0,.2,1)"];
  motion(track, [{ strokeDashoffset: 0 }, { strokeDashoffset: -whole / 2 }], ...pace);
  for (const h of heads) motion(h, steps, ...pace);
}
function paceLoop() {
  if (loop && wasLooping === false) runLoop();
  wasLooping = loop;
  if (!loop || !playing) {
    clearInterval(laps);
    laps = 0;
  } else laps ||= setInterval(runLoop, 4500);
}
// A note outside the loop does not end it. The range says so with a small shake.
function stillLooping() {
  motion(
    q(".looped"),
    [0, -5, 4, -3, 2, 0].map((x) => ({ translate: x + "px" })),
    340,
    "ease-out",
  );
}
q(".leaveLoop").onclick = () => {
  q(".loop").onclick();
  q(".loop").focus({ preventScroll: true });
};

// Another part: the staff stays, and the new notes settle on it from left to
// right. Only opacity and a small shift, so it stays smooth.
function settleNotes() {
  if (!live.animate || reduced()) return;
  const list = [];
  for (const [n, svg] of all(".live .notes svg").entries()) {
    const kids = [...svg.children],
      from = kids.findIndex((e) => e.getAttribute("d") === "M4 42v32") + 1;
    if (!from) continue;
    for (const e of kids.slice(from)) {
      const at = /translate\(([\d.]+)/.exec(e.getAttribute("transform") || ""),
        x = e.dataset.at && at ? Number(at[1]) : e.getBBox().x + 8;
      list.push([e, 140 + n * 45 + x * 1.05]);
    }
  }
  for (const [e, delay] of list)
    e.animate(
      [
        { opacity: 0, translate: "0 -7px" },
        { opacity: 1, translate: "0 0" },
      ],
      { duration: 260, delay, easing: "cubic-bezier(.2,.7,.3,1)", fill: "backwards" },
    );
}

// The clef of a chosen part travels in an arc and lands as a small circle. The
// circle opens to the left and the name slides out, letter by letter, as if
// typed: this is where the part can be changed later.
function clefFrom(row) {
  const icon = row.querySelector(".clef svg");
  if (!icon?.animate || reduced()) return null;
  return { box: icon.getBoundingClientRect(), html: icon.outerHTML };
}
let landing;
function flyToPart(from) {
  if (!from) return;
  landing?.();
  const button = q(".part"),
    box = button.getBoundingClientRect(),
    top = box.top + 2,
    height = box.height - 4,
    sign = button.querySelector(".clef").getBoundingClientRect(),
    middle = sign.left + sign.width / 2 - box.left;
  const clef = document.createElement("div");
  clef.className = "flyer";
  clef.innerHTML = from.html;
  const pill = document.createElement("div");
  pill.className = "flyer opens";
  pill.style.cssText = `top:${top}px;height:${height}px;width:${height}px;right:${document.documentElement.clientWidth - box.right}px;border-radius:${height / 2}px`;
  const copy = button.cloneNode(true);
  copy.classList.add("copy");
  copy.setAttribute("aria-hidden", "true");
  copy.tabIndex = -1;
  copy.style.cssText = `width:${box.width}px;height:${box.height}px`;
  pill.append(copy);
  const name = copy.querySelector(".mine"),
    letters = [...name.textContent].map((c) => {
      const letter = document.createElement("span");
      letter.className = "letter";
      letter.textContent = c;
      return letter;
    });
  name.replaceChildren(...letters);
  button.classList.add("waiting");
  q(".app").append(pill, clef);
  landing = () => {
    landing = null;
    button.classList.remove("waiting");
    pill.remove();
    clef.remove();
  };
  const size = 28,
    a = { x: from.box.left + from.box.width / 2, y: from.box.top + from.box.height / 2 },
    b = { x: box.right - height / 2, y: top + height / 2 },
    k = { x: a.x + (b.x - a.x) * 0.1, y: b.y - 4 },
    arc = Array.from({ length: 25 }, (_, i) => {
      const t = i / 24,
        u = 1 - t,
        on = (c) => u * u * a[c] + 2 * u * t * k[c] + t * t * b[c] - size / 2,
        scale = 1 + 0.45 * Math.sin(Math.PI * t) - (1 - sign.width / size) * t;
      return { transform: `translate(${on("x")}px,${on("y")}px) scale(${scale})` };
    }),
    go = (node, frames, options) => node.animate(frames, { fill: "both", ...options });
  const fly = 520,
    each = Math.min(95, 380 / letters.length),
    open = { duration: each * letters.length + 150, delay: fly + 90, easing: "cubic-bezier(.25,.1,.2,1)" },
    swap = { duration: 1, delay: fly };
  go(clef, arc, { duration: fly, easing: "cubic-bezier(.4,0,.2,1)" });
  go(clef, [{ opacity: 1 }, { opacity: 0 }], swap);
  go(copy.querySelector(".clef"), [{ opacity: 0 }, { opacity: 1 }], swap);
  go(
    pill,
    [
      { opacity: 0, scale: 0.5 },
      { opacity: 1, scale: 1.08, offset: 0.7 },
      { opacity: 1, scale: 1 },
    ],
    { duration: 260, delay: fly - 130, easing: "ease-out" },
  );
  go(pill, [{ width: height + "px" }, { width: box.width + "px" }], open);
  go(copy, [{ translate: height / 2 - middle + "px" }, { translate: "0px" }], open);
  letters.forEach((l, i) =>
    go(l, [{ opacity: 0, translate: "-9px" }, { opacity: 1, translate: "0px" }], {
      duration: 200,
      delay: fly + 130 + i * each,
      easing: "ease-out",
    }),
  );
  const mineNow = landing;
  go(copy.querySelector(".icon"), [{ opacity: 0 }, { opacity: 1 }], {
    duration: 180,
    delay: fly + 130 + letters.length * each,
  }).onfinish = () => landing === mineNow && landing();
}
