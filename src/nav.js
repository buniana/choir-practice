// The floating navigation, on the home page and on the sample binder page.
// The green hugs the name of the open page. On a switch it first reaches out over
// the next one, then its tail follows. The bar grows at once and shrinks last.
function floatingNav(nav, { label, items, at, pick, add }) {
  const key = label + items.map((item) => item.name).join();
  if (nav.dataset.built !== key) {
    nav.dataset.built = key;
    nav.setAttribute("aria-label", label);
    nav.innerHTML =
      `<div class="tabs"><span class="mark"></span>${items
        .map(
          ({ name, icon, on }) =>
            `<button type="button"><i><span class="off">${icon}</span><span class="on">${on}</span></i><span class="nav-label">${name}</span></button>`,
        )
        .join("")}</div>` +
      '<button type="button" class="add"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><path d="M12 5.5v13M5.5 12h13"/></svg></button>';
    delete nav.dataset.at;
    // The names take their real width once the font is there.
    document.fonts?.ready.then(() => place(true));
    document.fonts?.addEventListener?.("loadingdone", () => place(true));
  }
  const bar = nav.querySelector(".tabs"),
    mark = nav.querySelector(".mark"),
    buttons = [...bar.querySelectorAll("button")],
    icons = buttons.map((b) => b.querySelector("i")),
    plus = nav.querySelector(".add");
  buttons.forEach((b, i) => {
    b.setAttribute("aria-current", String(i === at));
    b.onclick = () => pick(i);
  });
  plus.hidden = !add;
  plus.disabled = false;
  if (add) plus.setAttribute("aria-label", add);
  // With four pages a phone has no room for the full width of each.
  const width = window.innerWidth,
    [closed, inset] = items.length < 4 || width >= 420 ? [52, 14] : width >= 360 ? [44, 10] : [38, 7];
  nav.classList.toggle("tight", closed === 38);
  const edge = 5,
    // Where every tab starts and how wide it is with this one open.
    spots = (open) => {
      let x = edge;
      const tabs = buttons.map((b, i) => {
        const tab = [x, i === open ? b.querySelector(".nav-label").offsetWidth + 32 + 2 * inset : closed];
        x += tab[1];
        return tab;
      });
      return { tabs, total: x + edge };
    };
  function place(still) {
    if (!bar.isConnected || !bar.offsetWidth) return;
    // A late font moves the names of whatever is open by then.
    const open = buttons.findIndex((b) => b.getAttribute("aria-current") === "true"),
      before = nav.dataset.at === undefined ? open : Number(nav.dataset.at),
      to = spots(open),
      left = bar.getBoundingClientRect().left,
      box = mark.getBoundingClientRect(),
      // Read before anything moves, so a quick second tap goes on from there.
      from = {
        start: box.left - left,
        end: box.right - left,
        total: bar.offsetWidth,
        icons: icons.map((i) => i.getBoundingClientRect().left - left),
      };
    if (still && before === open && bar.style.getPropertyValue("--total") === to.total + "px") return;
    for (const node of [bar, mark, ...icons]) for (const a of node.getAnimations?.() || []) a.cancel();
    buttons.forEach((b, i) => {
      b.style.setProperty("--width", to.tabs[i][1] + "px");
      b.style.setProperty("--icon", to.tabs[i][0] + inset + "px");
      b.style.setProperty("--name", spots(i).tabs[i][0] + inset + 32 + "px");
    });
    const start = to.tabs[open][0],
      end = start + to.tabs[open][1];
    bar.style.setProperty("--start", start + "px");
    bar.style.setProperty("--reach", end - start + "px");
    bar.style.setProperty("--total", to.total + "px");
    nav.dataset.at = open;
    if (still || before === open || !bar.animate) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const forward = open > before,
      lead = (t) => 1 - (1 - Math.min(1, t / 0.52)) ** 3,
      trail = (t) => {
        const x = Math.max(0, (t - 0.26) / 0.74);
        return x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2;
      },
      mix = (a, b, k) => a + (b - a) * k,
      play = (node, frame) =>
        node.animate(
          Array.from({ length: 41 }, (_, i) => frame(i / 40)),
          { duration: 460 },
        );
    play(mark, (t) => {
      const a = mix(from.start, start, (forward ? trail : lead)(t)),
        b = mix(from.end, end, (forward ? lead : trail)(t));
      return { transform: `translateX(${a}px)`, width: b - a + "px" };
    });
    icons.forEach((icon, i) => {
      const ahead = forward ? i >= before : i <= before;
      play(icon, (t) => ({
        transform: `translateX(${mix(from.icons[i], to.tabs[i][0] + inset, (ahead ? lead : trail)(t))}px)`,
      }));
    });
    play(bar, (t) => ({
      width: mix(from.total, to.total, (to.total > from.total ? lead : trail)(t)) + "px",
    }));
  }
  place(false);
  return plus;
}
