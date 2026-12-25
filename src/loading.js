// The page while scores come to a new device: the record of the logo turns, and
// at every tap of the baton a note hops out of the bar and is gone again.
// Pictures are printed like the logo; the tools that draw them are not here.
//
// Notes: half steps above the lowest line, and which picture.
const loadingTunes = {
  usual: [[2, "quarter"], [3, "eighth"], [1, "pair"], [4, "quarter"], [2, "eighth"], [3, "pair"], [4, "quarter"], [2, "eighth"], [1, "quarter"], [2, "half"]],
  // In December: how Silent Night begins (Franz Xaver Gruber, 1818).
  carol: [
    [2, "dotted"], [3, "eighth"], [2, "quarter"], [0, "long-half"], [2, "dotted"], [3, "eighth"], [2, "quarter"], [0, "long-half"],
    [6, "half"], [6, "quarter"], [4, "long-half"], [5, "half"], [5, "quarter"], [2, "long-half"],
  ],
};
// Width of each picture, and where its (first) head is.
const loadingArt = Object.fromEntries(
  ["quarter", "eighth", "dotted", "half", "long-half"].map((name) => [name, [60, 20, 66]]).concat([["pair", [94, 18.8, 76.4]]]),
);
const isCarolTime = (day = new Date()) => day.getMonth() === 11 || (day.getMonth() === 0 && day.getDate() < 7);

function loadingScreen({ into = document.body, picture = (name) => `./loading/${name}.webp`, tune = isCarolTime() ? "carol" : "usual", print = false } = {}) {
  const calm = !!window.matchMedia?.("(prefers-reduced-motion:reduce)").matches,
    page = document.createElement("div"),
    img = (name, look = "") => `<img class="${look}" src="${picture(name)}" alt="">`;
  page.className = print ? "loading print" : "loading";
  if (print) for (const name of ["strip", "strip-long"]) page.style.setProperty("--" + name, `url("${new URL(picture(name), document.baseURI)}")`);
  page.innerHTML = `<div class="loading-box"><div class="loading-logo" aria-hidden="true">${img("base")}${img("disc", "disc")}${img("pivot")}${img("arm", "arm")}</div>
<div class="loading-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100">${print ? '<div class="line under"></div><div class="line off"><i></i></div>' : ""}<div class="line"><i></i></div>${img("baton", "baton")}</div>
<p><span role="status"></span><b></b></p><div class="loading-act" hidden></div></div>`;
  const find = (s) => page.querySelector(s),
    units = (n) => `calc(${n}*var(--u))`,
    baton = find(".baton"),
    // Fetched before they are needed, so that none is late for its beat.
    ready = Object.keys(loadingArt).map((name) => Object.assign(new Image(), { src: picture(name) }));
  into.append(page);

  // The width of the bar in units: longer on wide screens.
  const whole = () => (window.matchMedia?.("(min-width:700px)").matches ? 880 : 512);
  let played = 0;
  function hop(x) {
    const [step, kind] = loadingTunes[tune][played++ % loadingTunes[tune].length],
      [width, headX, headY] = loadingArt[kind],
      note = Object.assign(new Image(), { src: picture(kind), alt: "", className: "note" });
    Object.assign(note.style, { width: units(width), left: units(x - headX), top: units(118 - headY) });
    note.style.setProperty("--up", units(-(18 + 7 * step)));
    note.style.setProperty("--lean", (played % 2 ? -1 : 1) * 9 + "deg");
    note.onanimationend = () => note.remove();
    find(".loading-bar").append(note);
  }
  let at = 0, sure = 0, hope = 0, running = true, held = false, low = 0, beat = 0, speed = 0, angle = 0, last = 0, began = 0, whenFull;
  function tick(now) {
    if (!running) return;
    began ||= now;
    const dt = Math.min(0.05, (now - last) / 1000 || 0),
      turning = !held && at < 100;
    last = now;
    // The arm comes down first. What is certain is caught up with at an easy
    // pace; towards the next step it only creeps.
    if (turning && now - began > 650)
      at = at < sure ? Math.min(sure, at + 26 * dt) : at + Math.max(0, hope - at) * Math.min(1, dt * 0.35);
    speed += ((turning && now - began > 500 ? 120 : 0) - speed) * Math.min(1, dt * (turning ? 2.2 : 3));
    if (!calm) {
      angle = (angle + speed * dt) % 360;
      find(".disc").style.transform = `rotate(${angle}deg)`;
    }
    find(".loading-logo").classList.toggle("playing", turning);
    // The hand sinks while nothing happens, and lifts at the end.
    low += ((held ? 1 : at >= 100 ? -1 : 0) - low) * Math.min(1, dt * 5);
    const end = (at / 100) * whole(),
      before = Math.floor(beat);
    if (turning && now - began > 650) beat += dt * 1.9;
    // The tip touches the bar on the beat, and that is when a note comes.
    if (!calm && Math.floor(beat) > before) hop(Math.max(16, end - 6));
    const away = calm || !turning ? 0 : Math.abs(Math.sin(beat * Math.PI)) * 14,
      sway = calm ? 0 : (turning ? Math.sin(beat * Math.PI) * 4 : 0) + low * (low > 0 ? -10 : 14),
      x = end,
      y = 154 + away + low * (low > 0 ? 12 : 8);
    for (const i of page.querySelectorAll(".line i")) i.style.transform = `translateX(${at - 100}%)`;
    // Held at its handle, so it stands up as the tip gets further right.
    baton.style.transform = `translate(${units(x - 16)},${units(y - 6)}) rotate(${sway - (60 - 24 * (x / whole()))}deg)`;
    const shown = Math.floor(at + 0.0001);
    find("b").textContent = shown + "%";
    find(".loading-bar").setAttribute("aria-valuenow", shown);
    if (at >= 100) whenFull?.();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  const tell = (text) => {
    find("p span").textContent = text;
    find(".loading-bar").setAttribute("aria-label", text);
  };
  const close = () => {
    running = false;
    page.remove();
  };
  return {
    page,
    close,
    // Done for certain up to one point, and on the way to the next.
    to(from, until, text) {
      held = false;
      find(".loading-act").hidden = true;
      sure = Math.max(sure, from);
      hope = Math.max(hope, until);
      tell(text);
    },
    // Stands still until one of the buttons is tapped; tells which.
    stop: (text, buttons) =>
      new Promise((resolve) => {
        held = true;
        find("b").hidden = true;
        tell(text);
        const act = find(".loading-act");
        act.hidden = false;
        act.innerHTML = buttons.map((text, i) => `<button type="button"${i ? "" : ' class="solid"'}>${text}</button>`).join("");
        [...act.children].forEach((b, i) => (b.onclick = () => ((act.hidden = true), (held = false), (find("b").hidden = false), resolve(i))));
      }),
    async finish(text, busy) {
      sure = hope = 100;
      if (at < 100) {
        tell(busy);
        await new Promise((resolve) => (whenFull = resolve));
      }
      tell(text);
      await new Promise((resolve) => setTimeout(resolve, 1100));
      page.classList.add("gone");
      await new Promise((resolve) => setTimeout(resolve, calm ? 0 : 280));
      close();
    },
  };
}
