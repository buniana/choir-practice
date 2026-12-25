// The page while scores come to a new device: the record of the logo turns, and
// a baton brings out one note after the other on a staff. Pictures are printed
// like the logo; tools that draw them are not part of the app.
//
// Notes: x of the first head, half steps above the bottom line, which picture.
const loadingTunes = {
  usual: {
    short: [[112, 2, "quarter"], [172, 3, "eighth"], [234, 1, "pair"], [330, 4, "quarter"], [388, 2, "eighth"], [444, 3, "pair"]],
    more: [[542, 4, "quarter"], [600, 2, "eighth"], [660, 3, "pair"], [756, 1, "quarter"], [812, 2, "pair"]],
  },
  // In December: how Silent Night begins (Franz Xaver Gruber, 1818).
  carol: {
    short: [[106, 2, "dotted"], [160, 3, "eighth"], [210, 2, "quarter"], [256, 0, "long-half"], [310, 2, "dotted"], [364, 3, "eighth"], [414, 2, "quarter"], [460, 0, "long-half"]],
    more: [[540, 6, "half"], [606, 6, "quarter"], [672, 4, "long-half"], [738, 5, "half"], [804, 5, "quarter"], [848, 2, "long-half"]],
  },
};
// Width and height of each picture, and where its (first) head is.
const loadingArt = Object.fromEntries(
  ["quarter", "eighth", "dotted", "half", "long-half"].map((name) => [name, [60, 86, 20, 66]]).concat([["pair", [94, 98, 18.8, 76.4]]]),
);
const isCarolTime = (day = new Date()) => day.getMonth() === 11 || (day.getMonth() === 0 && day.getDate() < 7);

function loadingScreen({ into = document.body, picture = (name) => `./loading/${name}.webp`, tune = isCarolTime() ? "carol" : "usual", look = "staff" } = {}) {
  const calm = !!window.matchMedia?.("(prefers-reduced-motion:reduce)").matches,
    wide = window.matchMedia?.("(min-width:700px)"),
    page = document.createElement("div"),
    img = (name, look = "") => `<img class="${look}" src="${picture(name)}" alt="">`;
  page.className = look === "bar" ? "loading plain" : "loading";
  page.innerHTML = `<div class="loading-box"><div class="loading-logo" aria-hidden="true">${img("base")}${img("disc", "disc")}${img("pivot")}${img("arm", "arm")}</div>
<div class="loading-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"></div>
<p><span role="status"></span><b></b></p><div class="loading-act" hidden></div></div>`;
  const find = (s) => page.querySelector(s),
    units = (n) => `calc(${n}*var(--u))`,
    plain = look === "bar",
    // On the staff, or how high a note hops out of the bar.
    level = (step) => (plain ? 112 - 5 * step : 120 - 8.5 * step),
    whole = () => (wide?.matches ? 880 : 512);
  let slots, notes, baton;
  function lay() {
    const { short, more } = loadingTunes[tune];
    slots = wide?.matches ? [...short, ...more] : short;
    if (plain) {
      // Without a clef the notes have the whole width.
      const first = slots[0][0],
        end = slots.at(-1)[0] + (slots.at(-1)[2] === "pair" ? 50 : 0);
      slots = slots.map(([x, step, kind]) => [28 + ((x - first) / (end - first)) * (whole() - 66), step, kind]);
    }
    find(".loading-bar").innerHTML = (plain ? '<div class="line"><i></i></div>' : img(wide?.matches ? "staff-long" : "staff", "staff")) + slots.map(([, , kind]) => img(kind, "note")).join("") + img("baton", "baton");
    notes = [...page.querySelectorAll(".note")];
    baton = find(".baton");
    notes.forEach((note, i) => {
      const [x, step, kind] = slots[i],
        [w, , hx, hy] = loadingArt[kind];
      Object.assign(note.style, { width: units(w), left: units(x - hx), top: units(level(step) - hy) });
    });
  }
  lay();
  wide?.addEventListener("change", lay);
  into.append(page);

  let at = 0, sure = 0, hope = 0, running = true, held = false, low = 0, beat = 0, speed = 0, angle = 0, last = 0, began = 0, whenFull;
  // Held at its handle, so it stands up as the tip gets further right.
  const point = (x, y, sway) => (baton.style.transform = `translate(${units(x - 16)},${units(y - 6)}) rotate(${sway - (60 - 24 * (x / whole()))}deg)`);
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
    if (turning) beat += dt * 1.6;
    // The hand sinks while nothing happens, and lifts at the end.
    low += ((held ? 1 : at >= 100 ? -1 : 0) - low) * Math.min(1, dt * 5);
    const count = slots.length,
      u = (at / 100) * count,
      n = Math.min(count, Math.floor(u + 0.0001)),
      f = n < count ? u - n : 0,
      ease = f * f * (3 - 2 * f),
      spot = ([x, step, kind]) => (kind === "pair" ? [x + 50, step + 1] : [x, step]),
      a = n ? spot(slots[n - 1]) : [84, 6],
      b = n < count ? slots[n] : a,
      x = a[0] + (b[0] - a[0]) * ease + 8,
      y = level(a[1] + (b[1] - a[1]) * ease) + 12 + (calm ? 0 : 4 * ease * (1 - ease) * 16) + low * (low > 0 ? 12 : 8),
      sway = calm ? 0 : (turning ? Math.sin(beat * Math.PI) * 4 : 0) + low * (low > 0 ? -10 : 14);
    if (plain) {
      const end = (at / 100) * whole(),
        tap = calm || !turning ? 0 : Math.abs(Math.sin(beat * Math.PI)) * 10;
      find(".line i").style.transform = `translateX(${at - 100}%)`;
      notes.forEach((note, i) => note.classList.toggle("on", end >= slots[i][0] + 4));
      point(end, 154 + tap + low * (low > 0 ? 12 : 8), sway);
    } else {
      notes.forEach((note, i) => note.classList.toggle("on", i < n));
      point(x, y, sway);
    }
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
    wide?.removeEventListener("change", lay);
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
