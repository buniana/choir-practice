const root = document.getElementById("ch-phone"),
  q = (s) => root.querySelector(s),
  all = (s) => Array.from(root.querySelectorAll(s));
const params = new URLSearchParams(location.hash.slice(1));
const pageParams = new URLSearchParams(location.search);
const trialId = params.get("id");
const binderTrial =
  !standalone &&
  !project &&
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
const project = params.get("project");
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
function openPlayer(song, shared = null) {
  desk.hidden = true;
  root.hidden = false;
  const page = q(".score").getBoundingClientRect(),
    wide = roomy() && page.width > 20,
    lineWidth = wide ? q(".live").getBoundingClientRect().width : page.width - 20,
    // On a tablet the notes are about a tenth larger than on a phone.
    lineHeight = wide ? 121 * 1.1 : (lineWidth * 121) / 350,
    linesPerPage =
      page.width > 20
        ? Math.max(
            1,
            Math.min(wide ? 8 : 4, Math.floor(page.height / (lineHeight * 0.91))),
          )
        : 4,
    // The width that fills the line exactly at the height each row gets.
    staffWidth = wide
      ? Math.round(
          lineWidth / Math.min(1.1, page.height / linesPerPage / 121),
        )
      : 350;
  q(".share").hidden = standalone;
  const id = songId(song),
    frame = frameOf(
      wide ? (song = layout({ ...song, lines: [] }, staffWidth)) : song,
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
  q(".sub").textContent = song.demo
    ? uiText("打开本机乐谱 ﹀")
    : shelf && !shared && !song.demoId
      ? "‹ " + uiText("返回谱夹")
      : (shared ? uiText("团内乐谱") : uiText("本机乐谱")) + uiText(" · 切换 ﹀");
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
  if (shelf && !shared && !song.demo && !song.demoId) {
    q(".library").setAttribute("aria-label", uiText("返回谱夹"));
    q(".library").onclick = () => {
      location.hash = "";
    };
  }
  if (binderTrial) {
    q(".sub").textContent = uiText("返回谱夹");
    q(".library").setAttribute("aria-label", uiText("返回谱夹"));
    q(".library").onclick = returnToBinder;
  }
}
async function start() {
  if (window.indexedDB) await openShelf();
  const auth = new URLSearchParams(location.search).get("code");
  if (db && auth) return finishLogin(auth);
  if (db && params.has("error")) {
    history.replaceState(null, "", location.pathname);
    showDesk();
    find(".feedback").textContent =
      uiText("登录链接无效或已过期，请重新申请。");
    return;
  }
  if (!project && !params.has("id")) return shelf ? showFolder() : showDesk();
  if (project && db) {
    try {
      const {
        data: { user },
      } = await db.auth.getUser();
      if (user) {
        const score = await fetchProject(project);
        openPlayer(score.song, score);
        return;
      }
    } catch {
      q(".name").textContent = uiText("无法打开团内乐谱");
    }
  }
  if (!project && trialId === "warmup-demo") return openPlayer(warmupDemo());
  const kept =
    shelf && !project && trialId !== "demo" && (await shelfGet(trialId));
  if (kept) {
    rememberLast(kept.song);
    return openPlayer(kept.song);
  }
  openPlayer(!project && trialId === "demo" ? demo() : fallback);
}
start();
