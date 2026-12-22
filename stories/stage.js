import fixtures from "./generated/fixtures.json";
export { fixtures };
function node(html) {
  const box = document.createElement("div");
  box.innerHTML = html;
  // Makes toggles feel alive. The real behaviour lives in 完整页面.
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    for (const attr of ["aria-pressed", "aria-selected", "aria-current"]) {
      if (!b.hasAttribute(attr)) continue;
      const peers = [...b.parentElement.children].filter((x) => x.hasAttribute(attr));
      if (b.closest(".tools")) b.setAttribute(attr, String(b.getAttribute(attr) !== "true"));
      else peers.forEach((x) => x.setAttribute(attr, String(x === b)));
      const menu = b.closest(".menu");
      if (menu) menu.style.setProperty("--slide", peers.indexOf(b) * 100 + "%");
    }
    if (b.hasAttribute("aria-expanded")) {
      const open = b.getAttribute("aria-expanded") !== "true";
      b.setAttribute("aria-expanded", String(open));
      b.nextElementSibling.toggleAttribute("inert", !open);
    }
  });
  return box;
}
export const player = (html) =>
  node(`<div class="sb-stage"><main id="ch-phone"><div class="app sb-part">${html}</div></main></div>`);
export const playerSheet = (sheet, toast = "") =>
  node(`<div class="sb-stage"><main id="ch-phone"><div class="app sb-sheet"><div class="cover">${toast}${sheet}</div></div></main></div>`);
export const binder = (html) =>
  node(`<div class="sb-stage"><div id="songfoliopreview"><div class="device sb-part">${html}</div></div></div>`);
export const home = (html) =>
  node(`<div class="sb-stage wide"><main id="desk">${html}</main></div>`);
export const doc = (html) => node(`<div class="sb-stage wide sb-doc">${html}</div>`);
export function screen(path) {
  const frame = document.createElement("iframe");
  frame.className = "sb-phone";
  frame.title = "完整页面";
  frame.src = "./app/" + path;
  const theme = document.documentElement.style.colorScheme;
  frame.onload = () => (frame.contentDocument.documentElement.style.colorScheme = theme);
  return frame;
}
