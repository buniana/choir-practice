const root = document.getElementById("ch-phone"),
  q = (s) => root.querySelector(s),
  all = (s) => Array.from(root.querySelectorAll(s));
const params = new URLSearchParams(location.hash.slice(1));
const project = params.get("project");
const localKey = "choir:score";
let local;
try {
  local = JSON.parse(localStorage.getItem(localKey));
} catch {}
const fallback = local?.parts?.length ? local : demo();
function songId(song) {
  if (song.demo) return "demo";
  // Only a version label for matching local files, never an access credential.
  let id = 0;
  for (const c of JSON.stringify([song.events, song.tempo]))
    id = (Math.imul(31, id) + c.charCodeAt(0)) >>> 0;
  return id.toString(36);
}
function openPlayer(song, shared = null) {
  desk.hidden = true;
  root.hidden = false;
  q(".share").hidden = location.protocol === "file:";
  const id = songId(song),
    barCount = song.parts[0].length,
    starts =
      song.starts || Array.from({ length: barCount + 1 }, (_, m) => m * 16),
    totalTicks = starts[barCount],
    barAt = (t) => {
      let m = 0;
      while (m < barCount - 1 && t >= starts[m + 1]) m++;
      return m;
    },
    meterOf = (m) => song.meters?.[m] || [4, 4],
    // Sixteenths per beat: compound time counts in dotted beats.
    beatOf = (m) => {
      const [n, d] = meterOf(m);
      return d >= 8 && n > 3 && n % 3 === 0 ? 48 / d : 16 / d;
    },
    storageKey = "choir:state:" + id;
  q(".name").textContent =
    song.demo && isEnglish ? "Evening Breeze" : song.title;
  q(".sub").textContent = song.demo
    ? uiText("打开本机乐谱 ﹀")
    : (shared ? uiText("团内乐谱") : uiText("本机乐谱")) + uiText(" · 切换 ﹀");
  const frame = q(".score").getBoundingClientRect();
  const linesPerPage =
    frame.width > 20
      ? Math.max(
          1,
          Math.min(
            4,
            Math.floor(
              frame.height / ((((frame.width - 20) * 121) / 350) * 0.91),
            ),
          ),
        )
      : 4;
  root.style.setProperty("--rows", linesPerPage);
  all(".notes")
    .slice(linesPerPage)
    .forEach((r) => (r.hidden = true));
  function notationBounds(row) {
    const b = row.getBoundingClientRect(),
      width = Math.min(b.width, (b.height * 350) / 121);
    return {
      left: b.left + (b.width - width) / 2,
      top: b.top,
      height: b.height,
      width,
    };
  }
  // INSERT_PLAYER
}
async function start() {
  const auth = new URLSearchParams(location.search).get("code");
  if (db && auth) return finishLogin(auth);
  if (db && params.has("error")) {
    history.replaceState(null, "", location.pathname);
    showDesk();
    find(".feedback").textContent =
      uiText("登录链接无效或已过期，请重新申请。");
    return;
  }
  if (!project && !params.has("id")) return showDesk();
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
  openPlayer(!project && params.get("id") === "demo" ? demo() : fallback);
}
start();
