const root = document.getElementById("ch-phone"),
  q = (s) => root.querySelector(s),
  all = (s) => Array.from(root.querySelectorAll(s));
const params = new URLSearchParams(location.hash.slice(1));
const pageParams = new URLSearchParams(location.search);
// Whoever shares can look at the page singers get. It starts as a singer's does,
// keeps nothing, and goes back to where it was opened.
const previewKey = "choir:preview";
let previewing = null;
try {
  previewing = JSON.parse(sessionStorage.getItem(previewKey));
  if (previewing && previewing.token !== pageParams.get("s")) previewing = null;
} catch {}
const deviceMemory = () => (previewing ? { getItem: () => null, setItem() {}, removeItem() {} } : localStorage);
function leavePreview() {
  sessionStorage.removeItem(previewKey);
  location.assign(previewing.from);
}
const trialId = params.get("id");
const binderTrial =
  !standalone &&
  pageParams.has("fromBinder") &&
  (trialId === "demo" || trialId === "warmup-demo");
function returnToBinder() {
  const url = new URL("./binders.html", location.href);
  url.searchParams.set("binder", pageParams.get("fromBinder"));
  url.searchParams.set("lang", isEnglish ? "en" : "zh");
  for (const name of ["binderView", "paperPage"]) {
    if (pageParams.has(name))
      url.searchParams.set(name === "binderView" ? "view" : name, pageParams.get(name));
  }
  location.assign(url);
}
const localKey = "choir:score";
let local;
try {
  local = JSON.parse(localStorage.getItem(localKey));
} catch {}
const fallback = local?.parts?.length ? local : demo();
function songId(song) {
  if (song.demo) return "demo";
  if (song.demoId === "warmup-demo") return song.demoId;
  // Only a version label for matching local files, never an access credential.
  let id = 0;
  for (const c of JSON.stringify([song.events, song.tempo]))
    id = (Math.imul(31, id) + c.charCodeAt(0)) >>> 0;
  return id.toString(36);
}
// Tablets get the full width: longer lines, more of them, larger controls.
const roomy = () =>
  !!window.matchMedia?.("(min-width: 700px) and (min-height: 600px)").matches;
// The title goes back to the binder, and an arrow before it says so.
function leadsBack() {
  q(".library").classList.add("leadsBack");
  q(".library").setAttribute("aria-label", `${uiText("返回谱夹")} · ${q(".name").textContent}`);
}
// shared: opened from someone's link, with { single, bar }.
function openPlayer(song, shared = null) {
  desk.hidden = true;
  root.hidden = false;
  const page = q(".score").getBoundingClientRect(),
    wide = roomy() && page.width > 20,
    lineWidth = wide ? q(".live").getBoundingClientRect().width : page.width - 52,
    // On a tablet the notes are about a tenth larger than on a phone.
    lineHeight = wide ? 121 * 1.1 : (lineWidth * 121) / 350,
    linesPerPage =
      page.width > 20
        ? Math.max(
            1,
            Math.min(wide ? 8 : 6, Math.floor(page.height / (lineHeight * 0.91))),
          )
        : 4,
    // The width that fills the line exactly at the height each row gets.
    staffWidth = wide
      ? Math.round(
          lineWidth / Math.min(1.1, page.height / linesPerPage / 121),
        )
      : 350;
  q(".share").hidden = standalone || !!shared;
  const id = songId(song),
    frame = frameOf(
      (song = { ...song }),
      staffWidth,
    ),
    { barCount, starts, beatOf, staffLines } = frame,
    totalTicks = starts[barCount],
    barAt = (t) => {
      let m = 0;
      while (m < barCount - 1 && t >= starts[m + 1]) m++;
      return m;
    },
    storageKey = "choir:state:" + id;
  q(".name").textContent =
    song.demo && isEnglish ? "Evening Breeze" : song.demoId ? uiText(song.title) : song.title;
  q(".sub").textContent = previewing
    ? say("预览", "Preview")
    : song.demo
    ? uiText("打开本机乐谱 ﹀")
    : shared?.single
      ? uiText("有人分享给你")
      : shared || (shelf && !song.demoId)
        ? ""
        : uiText("本机乐谱") + uiText(" · 切换 ﹀");
  root.style.setProperty("--rows", linesPerPage);
  while (all(".live .notes").length < linesPerPage)
    q(".live").append(q(".live .notes").cloneNode());
  all(".notes")
    .slice(linesPerPage)
    .forEach((r) => (r.hidden = true));
  function notationBounds(row) {
    const b = row.getBoundingClientRect(),
      width = Math.min(b.width, (b.height * staffWidth) / 121);
    return {
      left: b.left + (b.width - width) / 2,
      top: b.top,
      height: b.height,
      width,
    };
  }
  // INSERT_PLAYER
  if (!voiced && cover.hidden) askVoice();
  // Turning a tablet changes what fits on a line, so lay the score out again at
  // the same bar, once nothing is playing.
  let opened = innerWidth,
    turned;
  window.addEventListener("resize", () => {
    clearTimeout(turned);
    if (innerWidth === opened || !(wide || roomy())) return;
    const again = () => {
      if (innerWidth === opened) return;
      if (playing) return void (turned = setTimeout(again, 500));
      browsing = null;
      save();
      location.reload();
    };
    turned = setTimeout(again, 250);
  });
  if (shared?.single && previewing) {
    leadsBack();
    q(".library").setAttribute("aria-label", say("退出预览", "Leave the preview"));
    q(".library").onclick = leavePreview;
  } else if (shared?.single) {
    q(".library").onclick = null;
    q(".library").style.cursor = "default";
  } else if (shared || (shelf && !song.demo && !song.demoId)) {
    leadsBack();
    q(".library").onclick = () => {
      location.hash = shared ? "" : wayBack();
    };
  }
  if (binderTrial) {
    q(".sub").textContent = "";
    leadsBack();
    q(".library").onclick = returnToBinder;
  }
}
async function start() {
  if (window.indexedDB) {
    await openShelf();
    await openBinders();
  }
  if (db) {
    const token = pageParams.get("s");
    if (/^[0-9a-f]{32}$/.test(token || "")) return openGuest(token);
    if (pageParams.has("code") || pageParams.has("error") || params.has("error"))
      return finishLogin(pageParams.get("code"));
    await findAccount();
  }
  if (!params.has("id")) return shelf ? showFolder() : showDesk();
  if (trialId === "warmup-demo") return openPlayer(warmupDemo());
  const kept =
    shelf && trialId !== "demo" && (await shelfGet(trialId));
  if (kept) {
    const old = kept.versions?.find((v) => String(v.saved) === params.get("version"));
    // Only to look at: nothing here changes what is practised or shared.
    if (old) {
      const song = await readVersion(old);
      song.title = kept.song.title;
      openPlayer(song, {});
      q(".sub").textContent = isEnglish ? `Version of ${dayText(old.saved)}` : `${dayText(old.saved)}的版本`;
      return;
    }
    rememberLast(kept.song);
    markPractised(kept.id);
    return openPlayer(kept.song);
  }
  openPlayer(trialId === "demo" ? demo() : fallback);
}
start();
