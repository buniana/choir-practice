// Uploaded scores on the owner's other devices. Only shared scores are on the
// server, so only those can come. An empty device shows the whole page while it
// waits; one with scores already gets the rest quietly.
const arrivedKey = "choir:arrived",
  laterKey = "choir:later";
// What the server had under each key when this device last looked. It tells a new
// version from a new score, and one taken off this device from one never had.
function arrivedScores() {
  try {
    const kept = JSON.parse(localStorage.getItem(arrivedKey));
    return (kept?.user === account?.id && kept.scores) || {};
  } catch {
    return {};
  }
}
function keepArrived(scores) {
  try {
    localStorage.setItem(arrivedKey, JSON.stringify({ user: account.id, scores }));
  } catch {}
}
async function planArrivals() {
  const rows = await rpc("my_choir_scores"),
    here = new Map((await shelfList()).map((e) => [e.id, e])),
    known = arrivedScores(),
    next = {},
    plan = [];
  let renamed = false;
  for (const row of rows) {
    const before = known[row.key],
      entry = here.get(row.local_id);
    if (entry) {
      // Renamed on another device.
      if (before && before.title !== row.title && entry.song.title !== row.title) {
        await shelfRename(entry, row.title);
        renamed = true;
      }
      next[row.key] = { id: row.local_id, title: row.title };
    } else if (before?.id === row.local_id) next[row.key] = before;
    else {
      if (before) next[row.key] = before;
      plan.push({ ...row, old: before && here.get(before.id) });
    }
  }
  keepArrived(next);
  return { plan, renamed };
}
async function bringScore({ key, old }) {
  const data = await rpc("my_choir_score", { score_key: key });
  // Taken off the server a moment ago.
  if (!data) return null;
  const bytes = Uint8Array.from(atob(data.content), (c) => c.charCodeAt(0)),
    song = await readScore(new File([bytes], data.filename)),
    file = { name: data.filename, type: "", bytes: bytes.buffer };
  song.title = data.title;
  // Read by another version of the app, the same file can get another label.
  if (songId(song) !== data.local_id) song.savedAs = data.local_id;
  if (old) await putVersion(old, { song, file, saved: Date.now() });
  else {
    importInto = null;
    await shelfAdd(song, file);
  }
  keepArrived({ ...arrivedScores(), [key]: { id: data.local_id, title: data.title } });
  return data.local_id;
}
// Into the binders they are in on the server. A binder this device has not seen
// comes along; the order of the ones here stays.
function placeArrivals(ids) {
  let changed = false;
  changeBinders((list) => {
    const main = list.find((b) => b.id === mainBinder) || list[0],
      put = (binder, id) => {
        if (binder.scores.includes(id)) return;
        binder.scores.push(id);
        changed = true;
      };
    for (const group of mine.binders || []) {
      let binder = list.find((b) => b.id === group.local_id);
      const isNew = !binder;
      if (isNew) {
        list.push((binder = { id: group.local_id, title: group.title, cover: group.cover, scores: [] }));
        changed = true;
      }
      for (const id of group.scores) if (isNew ? isHere.has(id) || ids.includes(id) : ids.includes(id)) put(binder, id);
    }
    for (const id of ids) {
      const elsewhere = (mine.binders || []).some((g) => g.scores.includes(id));
      if (elsewhere && !isListed(id)) main.scores = main.scores.filter((one) => one !== id);
      else put(main, id);
    }
  }, true);
  return changed;
}
const isHere = new Set();
async function bringScores(progress = () => {}) {
  const { plan, renamed } = await planArrivals(),
    ids = [],
    unread = [];
  try {
    for (const [i, row] of plan.entries()) {
      progress(i, plan.length, row.title);
      try {
        const id = await bringScore(row);
        if (id && !row.old) ids.push(id);
      } catch (error) {
        // One file this app cannot read must not hold up the others.
        if (error?.code || error?.shown || /fetch|network|load failed/i.test(String(error?.message))) throw error;
        unread.push(row.title);
      }
    }
  } finally {
    isHere.clear();
    for (const { id } of await shelfList()) isHere.add(id);
    var placed = placeArrivals(ids);
  }
  return { count: plan.length - unread.length, unread, changed: placed || renamed || plan.length > unread.length };
}
let arriving = null;
const oneAtATime = (run) => (arriving ||= run().finally(() => (arriving = null)));
const notReady = (error) => error?.code === "PGRST202";
// The device has scores already: nothing to wait for, they appear when they are in.
const bringQuietly = () =>
  oneAtATime(async () => {
    // An empty device was asked, or will be.
    if (!account || !mine || !shelf || (await isWaiting())) return;
    try {
      const { changed } = await bringScores();
      if (changed && !folder.hidden && part$(".veil").hidden && !part$(".pickhead")) await showFolder();
    } catch {}
  });
// Resolves to whether scores have come.
const bringAll = () =>
  oneAtATime(async () => {
    try {
      localStorage.removeItem(laterKey);
    } catch {}
    const screen = loadingScreen();
    let total = 0;
    screen.to(0, 6, say("正在查找你的乐谱", "Looking for your scores"));
    for (;;)
      try {
        const { unread } = await bringScores((i, left, title) => {
          total ||= left;
          const done = total - left + i;
          screen.to(6 + (86 * done) / total, 6 + (86 * (done + 1)) / total, say(`正在下载 ${title} · ${done + 1} / ${total} 首`, `Downloading ${title} · ${done + 1} of ${total}`));
        });
        await screen.finish(
          unread.length
            ? say(`下载完成，${unread.length} 首无法读取：${unread.join("、")}`, `Done, but could not read ${unread.join(", ")}`)
            : say(`下载完成 · 共 ${total} 首`, `Done · ${countText(total)}`),
          say("正在整理谱夹", "Putting them into binders"),
        );
        return true;
      } catch (error) {
        if (notReady(error)) return screen.close(), false;
        const choice = await screen.stop(say("下载中断，", "Download stopped. ") + friendly(error).replace(/。$/, ""), [say("重试", "Try again"), say("稍后下载", "Later")]);
        if (!choice) continue;
        try {
          localStorage.setItem(laterKey, "1");
        } catch {}
        screen.close();
        return (await shelfList()).length > 0;
      }
  });
const isWaiting = async () => !!mine?.scores.length && !!shelf && !(await shelfList()).length;
// Signed in on a device without scores, once per visit and not after "later".
async function fillEmptyShelf() {
  if (asked || !account || !shelf) return;
  asked = true;
  try {
    if (localStorage.getItem(laterKey)) return;
    await refreshMine();
  } catch {
    return;
  }
  if ((await isWaiting()) && !desk.hidden && (await bringAll())) await showFolder();
}
