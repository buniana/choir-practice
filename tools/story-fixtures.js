// Runs the built pages and saves the markup they really produce, so the
// component stories cannot drift from the app. Output is not committed.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { IDBFactory } from "fake-indexeddb";
function open(file, tail = "") {
  const { window } = new JSDOM(readFileSync("dist/" + file, "utf8"), {
    url: "https://example.org/" + tail,
    runScripts: "dangerously",
    beforeParse(w) {
      w.TextDecoder = TextDecoder;
    },
  });
  const q = (s) => {
    const node = window.document.querySelector(s);
    if (!node) throw Error(file + " 里找不到 " + s);
    return node;
  };
  const html = (s) => {
    // Typed values are properties, so copy them into the markup first.
    for (const input of q(s).querySelectorAll("input"))
      input.setAttribute("value", input.value);
    return q(s).outerHTML;
  };
  return { window, q, html };
}
const out = {};
{
  const { q, html, window } = open("index.html", "#id=demo");
  for (const [name, s] of Object.entries({
    header: ".player > .line",
    controls: ".controls",
    jump: ".jump",
    notes: ".lines.live .notes",
    rail: ".rail",
    loopEditor: ".loopEditor",
  }))
    out[name] = html("#ch-phone " + s);
  // The three ways to listen, and the tools switched on.
  out.hearing = [0, 1, 2].map((i) => {
    q(`.hears button:nth-child(${i + 1})`).click();
    return html(".hearing");
  });
  q(".hears button:nth-child(2)").click();
  q(".metro").click();
  out.controlsOn = html(".controls").replace(/(class="tool loop"[^>]*)aria-pressed="false"/, '$1aria-pressed="true"');
  q(".part").click();
  out.voiceSheet = html("#ch-phone .sheet");
  q(".choices .quiet").click();
  out.renameList = html("#ch-phone .sheet");
  q(".voice-rename-row").click();
  out.renameForm = html("#ch-phone .sheet");
  window.close();
}
for (const [name, button] of [
  ["speedSheet", ".speed"],
  ["shareSheet", ".share"],
  ["librarySheet", ".library"],
]) {
  const { q, html, window } = open("index.html", "#id=demo");
  q("#ch-phone " + button).click();
  out[name] = html("#ch-phone .sheet");
  window.close();
}
{
  const { html, window } = open("index.html");
  for (const [name, s] of Object.entries({
    homeHeader: "header",
    drop: ".drop",
    faq: ".faq",
  }))
    out[name] = html("#desk " + s);
  window.close();
}
{
  const { q, html, window } = open("binders.html");
  const p = "#songfoliopreview ";
  for (const [name, s] of Object.entries({
    resume: ".resume",
    shelf: ".shelf",
  }))
    out[name] = html(p + s);
  q("[data-go=tab1]").click();
  out.sourceTabs = html(p + ".source-row");
  out.listItem = html(p + ".listitem");
  q("[data-go=tab0]").click();
  q("[data-go=add]").click();
  out.addSheet = html(p + ".sheet");
  window.close();
}
{
  const { q, html, window } = open("binders.html", "binders.html?binder=0");
  const p = "#songfoliopreview ";
  out.binderHead = html(p + ".foliohead");
  out.binderActions = html(p + ".binder-actions");
  q("[data-go=paperOpen]").click();
  out.paper = html(p + ".reading-binder");
  window.close();
}
{
  // Two binders of someone's own, without scores: enough for their sheets.
  const { window } = new JSDOM(readFileSync("dist/index.html", "utf8"), {
    url: "https://example.org/#binder=b",
    runScripts: "dangerously",
    beforeParse(w) {
      w.TextDecoder = TextDecoder;
      w.indexedDB = new IDBFactory();
      const binder = (id, title, cover) => ({ id, title, cover, scores: [] });
      w.localStorage.setItem("choir:binders", JSON.stringify([binder("main", "", "07"), binder("b", "冬季音乐会", "23")]));
    },
  });
  const p = "#songfoliopreview ",
    find = (s) => window.document.querySelector(p + s);
  for (let i = 0; i < 200 && !find(".binder-more"); i++) await new Promise((r) => setTimeout(r, 10));
  find(".binder-more").click();
  out.binderMenu = find(".sheet").outerHTML;
  find("[data-do=cover]").click();
  out.coverSheet = find(".sheet").outerHTML;
  window.close();
}
mkdirSync("stories/generated", { recursive: true });
writeFileSync("stories/generated/fixtures.json", JSON.stringify(out, null, 1));
// Prototypes borrow the real styles and cover art instead of copying them.
const styles = readFileSync("src/binders.html", "utf8").match(/<style>[\s\S]*?<\/style>/)[0];
const cover = out.binderHead.match(/<div aria-hidden="true" class="book[\s\S]*?<\/div>/)[0]
  .replace("./covers/", "../covers/");
mkdirSync("stories/generated/prototypes", { recursive: true });
writeFileSync(
  "stories/generated/prototypes/share-flow.html",
  readFileSync("stories/prototypes/share-flow.html", "utf8")
    .replace("<!-- BINDER_STYLES -->", () => styles)
    .replace("<!-- COVER -->", () => cover),
);
console.log("已截取 " + Object.keys(out).length + " 个组件");
