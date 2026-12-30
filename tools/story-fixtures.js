// Runs the built pages and saves the markup they really produce, so the
// component stories cannot drift from the app. Output is not committed.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { IDBFactory } from "fake-indexeddb";
// The first design of the binders, kept in the archive. The app does not ship it.
writeFileSync(
  "dist/sample-binders.html",
  readFileSync("src/binders.html", "utf8").replace("// INSERT_NAV", () => readFileSync("src/nav.js", "utf8")),
);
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
    foot: ".page-foot",
  }))
    out[name] = html("#desk " + s);
  window.close();
}
{
  const { q, html, window } = open("sample-binders.html");
  const p = "#songfoliopreview ";
  q("[data-go=tab1]").click();
  out.sourceTabs = html(p + ".source-row");
  window.close();
}
{
  const { q, html, window } = open("sample-binders.html", "sample-binders.html?binder=0");
  const p = "#songfoliopreview ";
  out.binderActions = html(p + ".binder-actions");
  q("[data-go=paperOpen]").click();
  out.paper = html(p + ".reading-binder");
  window.close();
}
{
  // Two binders of someone's own, with two scores in the first.
  const device = new IDBFactory(),
    binder = (id, title, cover) => ({ id, title, cover, scores: [] }),
    visit = (kept) =>
      new JSDOM(readFileSync("dist/index.html", "utf8"), {
        url: "https://example.org/#binder=b",
        runScripts: "dangerously",
        beforeParse(w) {
          w.TextDecoder = TextDecoder;
          w.indexedDB = device;
          for (const [key, value] of Object.entries(kept)) w.localStorage.setItem(key, value);
        },
      }).window;
  let window = visit({ "choir:binders": JSON.stringify([binder("main", "我的乐谱", "07"), binder("b", "冬季音乐会", "23")]) });
  const p = "#songfoliopreview ",
    find = (s) => window.document.querySelector(p + s),
    until = async (check) => {
      for (let i = 0; i < 300 && !check(); i++) await new Promise((r) => setTimeout(r, 10));
      if (!check()) throw Error("谱夹页没有画出来：" + check);
    },
    go = async (hash, check) => {
      window.location.hash = hash;
      await until(check);
    };
  const bar = (n) =>
    `<measure number="${n}">${n === 1 ? "<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>" : ""}${["C", "E", "G", "E"].map((step) => `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type><lyric number="1"><text>啦</text></lyric></note>`).join("")}</measure>`;
  const score = (n) =>
    `<score-partwise><part-list><score-part id="P1"><part-name>Soprano</part-name></score-part></part-list><part id="P1">${Array.from({ length: n }, (_, i) => bar(i + 1)).join("")}</part></score-partwise>`;
  await until(() => find(".binder-more"));
  await go("binder=main", () => find("h1")?.textContent === "我的乐谱");
  find(".nav .add").click();
  const picker = find(".folder-file");
  Object.defineProperty(picker, "files", {
    value: [["晚风里的歌", 16], ["清晨练声", 8]].map(([name, n]) => ({
      name: name + ".musicxml",
      size: score(n).length,
      text: async () => score(n),
      arrayBuffer: async () => new TextEncoder().encode(score(n)).buffer,
    })),
  });
  await picker.onchange();
  await until(() => window.document.querySelectorAll(p + "[data-score]").length > 1);
  find(".close")?.click();
  out.binderHead = find(".foliohead").outerHTML;
  // The last score is offered from the next visit on.
  const kept = { ...window.localStorage };
  window.close();
  window = visit(kept);
  await until(() => find(".binder-more"));
  await go("tab=scores", () => find(".mode"));
  find(".mode").click();
  await until(() => find(".listrow"));
  out.listItem = find(".listrow").outerHTML;
  await go("", () => find("[data-binder]"));
  out.shelf = find(".shelf").outerHTML;
  out.resume = find(".resume").outerHTML;
  find(".nav .add").click();
  out.addSheet = find(".sheet").outerHTML;
  find(".close").click();
  await go("binder=b", () => find(".binder-more"));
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
writeFileSync(
  "stories/generated/prototypes/loading.html",
  readFileSync("stories/prototypes/loading.html", "utf8").replace("<!-- FONTS -->", '<link rel="stylesheet" href="../app/fonts/room.css">'),
);
cpSync("stories/prototypes/loading", "stories/generated/prototypes/loading", { recursive: true });
cpSync("stories/prototypes/loading-bar", "stories/generated/prototypes/loading-bar", { recursive: true });
console.log("已截取 " + Object.keys(out).length + " 个组件");
