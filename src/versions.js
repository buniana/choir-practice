// Earlier versions of a score. Replacing the file keeps its place, its name and
// every link to it. The history stays on this device, with the files themselves.
const versionsKept = 10;
const dayText = (time) => {
  const day = new Date(time),
    thisYear = day.getFullYear() === new Date().getFullYear();
  return isEnglish
    ? day.toLocaleDateString("en", { month: "short", day: "numeric", ...(thisYear ? {} : { year: "numeric" }) })
    : `${thisYear ? "" : day.getFullYear() + " 年 "}${day.getMonth() + 1} 月 ${day.getDate()} 日`;
};
const momentText = (time) => {
  const day = new Date(time);
  return `${dayText(time)}${isEnglish ? "," : ""} ${day.getHours()}:${String(day.getMinutes()).padStart(2, "0")}`;
};
const barsText = (n) => (isEnglish ? `${n} ${n === 1 ? "bar" : "bars"}` : `${n} 小节`);

// Is this file the score that is here already? Downloads often add " (1)".
const plainName = (name = "") =>
  name
    .replace(/\.(msc[zx]|musicxml|mxl|xml)$/i, "")
    .replace(/\s*\(\d+\)$/, "")
    .trim()
    .toLowerCase();
const sameName = (entry, song, file) =>
  plainName(entry.song.title) === plainName(song.title) ||
  (!!entry.file?.name && plainName(entry.file.name) === plainName(file.name));
async function sameScore(entry, song, file) {
  const a = entry.file && new Uint8Array((await keepable(entry.file)).bytes),
    b = new Uint8Array(file.bytes);
  // Without the original there is nothing to compare; it is simply filled in.
  if (!a || (a.length === b.length && a.every((x, i) => x === b[i]))) return true;
  const facts = (s) => JSON.stringify({ ...s, title: "" });
  return facts(entry.song) === facts(song);
}
async function readVersion({ file, song }) {
  return file ? readScore(new File([(await keepable(file)).bytes], file.name)) : JSON.parse(JSON.stringify(song));
}
// The voice, its names and the speed carry over. The place and the loop do not:
// bars may have moved.
function carrySettings(from, to) {
  if (from === to) return;
  try {
    const old = JSON.parse(localStorage.getItem("choir:state:" + from)),
      names = localStorage.getItem("choir:names:" + from);
    if (old && !localStorage.getItem("choir:state:" + to))
      localStorage.setItem(
        "choir:state:" + to,
        JSON.stringify({ ...old, pos: 0, loop: false, left: 0, right: 1, browse: null }),
      );
    if (names && !localStorage.getItem("choir:names:" + to)) localStorage.setItem("choir:names:" + to, names);
  } catch {}
}
// next: { song, file, saved }. Whatever was current joins the history.
async function putVersion(entry, next, restored = null) {
  const id = songId(next.song);
  if (id !== entry.id && (await shelfGet(id)))
    throw shownError(friendly(Error("version exists")));
  next.song.title = entry.song.title;
  const { song, file, saved = entry.added } = entry,
    past = [
      {
        saved,
        bars: song.parts[0].length,
        file,
        // A few old imports have no file, so what was read is kept instead.
        ...(file ? {} : { song }),
      },
      ...(entry.versions || []).filter((v) => v !== restored),
    ];
  const made = {
    ...entry,
    id,
    song: next.song,
    file: next.file,
    saved: next.saved,
    versions: past.sort((a, b) => b.saved - a.saved).slice(0, versionsKept - 1),
  };
  // Online first, so singers never have less than this device shows.
  if (db && cloudScore(entry.id)) await replaceInCloud(entry, made);
  const store = scores("readwrite");
  if (id !== entry.id) store.delete(entry.id);
  store.put(made);
  await new Promise((resolve, reject) => {
    store.transaction.oncomplete = resolve;
    store.transaction.onabort = store.transaction.onerror = () =>
      reject(shownError(uiText("浏览器无法保存乐谱，请检查可用空间和存储设置。")));
  });
  relabelScore(entry.id, id);
  if (JSON.stringify(song.names) === JSON.stringify(next.song.names)) carrySettings(entry.id, id);
  if (local && songId(local) === entry.id) {
    local = next.song;
    rememberLast(local);
  }
  if (db && cloudScore(entry.id)) await refreshMine();
  return made;
}
const versionCard = (song, title, facts) =>
  `<div class="imported"><span class="sheetcover" aria-hidden="true">${coverLines(song)}</span><div class="grow"><b>${plain(title)}</b><small>${facts}</small></div></div>`;
const barChange = (entry, song) => {
  const [was, now] = [entry.song, song].map((s) => s.parts[0].length);
  return say(`原 ${was} 小节 · 新版 ${now} 小节`, `Was ${barsText(was)} · now ${barsText(now)}`);
};
const sharedNow = (entry) => !!db && isShared(entry.id);

function showVersions(entry) {
  const old = entry.versions || [];
  const row = (v, i) =>
    `<button type="button" class="listitem" data-version="${i}"><span class="note">${folderIcon("note", 24)}</span><div class="grow"><b>${momentText(v.saved)}</b><small>${barsText(v.bars)}</small></div>${folderIcon("next", 20)}</button>`;
  const sheet = shareSheet(
    uiText("版本管理"),
    `<div class="failedlist" tabindex="0"><div class="listitem"><span class="note">${folderIcon("tick", 24)}</span><div class="grow"><b>${momentText(entry.saved || entry.added)}</b><small>${say("当前版本", "Current")} · ${barsText(entry.song.parts[0].length)}</small></div></div>${old.map(row).join("")}</div>${sharedNow(entry) ? `<p>${say("更新或恢复版本后，分享链接和密码不变。", "Links and the passcode stay the same when the version changes.")}</p>` : ""}${button("new", say("更新版本", "Update"), "solid")}<input type="file" hidden>${problem}`,
  );
  for (const target of sheet.querySelectorAll("[data-version]"))
    target.onclick = () => busy(target, () => showOld(entry, old[target.dataset.version]));
  const picker = sheet.querySelector("input"),
    main = sheet.querySelector("[data-do=new]");
  main.onclick = () => {
    picker.value = "";
    picker.click();
  };
  picker.onchange = () => {
    const file = picker.files[0];
    if (file) busy(main, () => checkNew(entry, file));
  };
}
async function checkNew(entry, picked) {
  if (!/\.(msc[zx]|musicxml|mxl|xml)$/i.test(picked.name))
    throw shownError(uiText("请选择 MuseScore 或 MusicXML 格式的乐谱。"));
  let song;
  try {
    song = await readScore(picked);
  } catch (error) {
    throw shownError(importMessage(error));
  }
  const file = await keepable(picked);
  if (entry.file && (await sameScore(entry, song, file)))
    throw shownError(say("此文件与当前版本相同。", "This file is the same as the current version."));
  shareSheet(
    say("更新版本？", "Update this score?"),
    `${versionCard(song, entry.song.title, barChange(entry, song))}<p>${
      sharedNow(entry)
        ? say("更新后，团员下次打开时将看到新版。名称、链接和密码不变。", "Singers see the new version the next time they open it. The name, links and passcode stay the same.")
        : say("更新后，当前版本会保留在历史中。", "The current version stays in the history.")
    }</p>${button("yes", say("更新版本", "Update"), "solid")}${button("no", say("取消", "Cancel"))}${problem}`,
    { yes: () => settleVersion(entry, { song, file, saved: Date.now() }), no: () => showVersions(entry) },
  );
}
async function settleVersion(entry, next, restored) {
  const made = await putVersion(entry, next, restored);
  await showFolder();
  showVersions(made);
}
async function showOld(entry, version) {
  const song = await readVersion(version);
  shareSheet(
    say(`${dayText(version.saved)}的版本`, `Version of ${dayText(version.saved)}`),
    `${versionCard(song, entry.song.title, scoreFacts({ song }))}<p>${
      sharedNow(entry)
        ? say("恢复后，团员下次打开时将看到此版本。当前版本会保留在历史中。", "Singers see this version the next time they open it. The current one stays in the history.")
        : say("恢复后，当前版本会保留在历史中。", "The current version stays in the history.")
    }</p>${button("back", say("恢复此版本", "Restore this version"), "solid")}${button("view", say("查看乐谱", "View score"))}${problem}`,
    {
      back: () => settleVersion(entry, { song, file: version.file, saved: version.saved }, version),
      view: () => (location.hash = `id=${entry.id}&version=${version.saved}`),
    },
  );
}
// From the ordinary import: the same name, or the same notes with other words.
function askReplace({ entry, song, file }, done) {
  const twin = songId(song) === entry.id;
  const name = song.title;
  const sheet = shareSheet(
    say("更新已有的乐谱？", "Update the score you have?"),
    `${versionCard(song, entry.song.title, barChange(entry, song))}<p>${
      sharedNow(entry)
        ? say("谱夹中已有同名乐谱。更新后，名称、链接和密码不变。", "A score with this name is here already. Updating keeps its name, links and passcode.")
        : say("谱夹中已有同名乐谱。更新后，原版本会保留在历史中。", "A score with this name is here already. Updating keeps the old one in its history.")
    }</p>${button("yes", say("更新已有乐谱", "Update it"), "solid")}${twin ? button("skip", say("取消", "Cancel")) : button("both", say("另存为新乐谱", "Keep both"))}${problem}`,
    {
      yes: async () => {
        const made = await putVersion(entry, { song, file, saved: Date.now() });
        await done({ id: made.id, was: entry.id, updated: made });
      },
      both: async () => {
        song.title = name;
        await done({ id: await shelfAdd(song, file) });
      },
      skip: () => done(),
    },
  );
  sheet.querySelector(".close").onclick = () => done();
}
