// The home page once there are scores on this device: one list, no second page.
// Styles come from binders.html.
const folder = document.querySelector("#songfoliopreview"),
  part$ = (s) => folder.querySelector(s);
// One line set: 24 × 24, stroke 1.5, round ends, drawn in the colour of the text.
const folderIcons = {
  back: '<path d="M15 5l-6.1 6.1q-.9.9 0 1.8L15 19"/>',
  next: '<path d="M9.5 6l5.1 5.1q.9.9 0 1.8L9.5 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  tick: '<path d="M5.3 12.1l2.9 2.9q1.5 1.5 3 0L18.7 7.5"/>',
  share: '<path d="M12 15V4M8 7.5l3.3-3.2q.7-.65 1.4 0L16 7.5M6.7 11Q5 11 5 12.7V17.5q0 3 3 3h8q3 0 3-3v-4.8Q19 11 17.3 11"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.3v2.4"/>',
  eye: '<path d="M2.5 12C5 7.5 8.3 5.5 12 5.5s7 2 9.5 6.5c-2.5 4.5-5.8 6.5-9.5 6.5S5 16.5 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  out: '<path d="M10 4.5H8q-3 0-3 3v9q0 3 3 3h2M9.5 12H19.5M16.3 8.7l2.6 2.6q.7.7 0 1.4l-2.6 2.6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  trash: '<path d="M4.5 6.5h15M9 6.5V5.3q0-1.8 1.8-1.8h2.4Q15 3.5 15 5.3v1.2M6.5 6.5l.8 11.3q.2 2.7 2.8 2.7h3.8q2.6 0 2.8-2.7l.8-11.3M10.3 10.5v6M13.7 10.5v6"/>',
  versions: '<path d="M4 12a8 8 0 1 0 2.5-5.8L4.5 8M4 4.5v2.5q0 1.5 1.5 1.5H8M12 8v3.8q0 .5.4.7l2.6 1.5"/>',
  more: '<circle cx="5.5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  note: '<path d="M9 17V6.8q0-1 1-1.3l7.5-2q1.3-.3 1.3 1V14.8M9 9.7l9.8-2.6"/><ellipse cx="6.7" cy="17.3" rx="2.4" ry="2" transform="rotate(-18 6.7 17.3)" fill="currentColor"/><ellipse cx="16.5" cy="15.1" rx="2.4" ry="2" transform="rotate(-18 16.5 15.1)" fill="currentColor"/>',
  binder: '<rect x="4.5" y="3.5" width="15" height="17" rx="3"/><path d="M8 3.5v17M13.3 14.5V8.2l3 1"/><circle cx="12" cy="14.5" r="1.4" fill="currentColor" stroke="none"/>',
  binderOn: '<rect x="4.5" y="3.5" width="15" height="17" rx="3" fill="currentColor"/><path d="M8 3v18M13.3 14.5V8.2l3 1" stroke="var(--rm-knock)"/><circle cx="12" cy="14.5" r="1.5" fill="var(--rm-knock)" stroke="none"/>',
  noteOn: '<path d="M9 9.7V6.8q0-1 1-1.3l7.5-2q1.3-.3 1.3 1v2.6z" fill="currentColor"/><path d="M9 17V8M18.8 14.8V6"/><ellipse cx="6.7" cy="17.3" rx="2.4" ry="2" transform="rotate(-18 6.7 17.3)" fill="currentColor"/><ellipse cx="16.5" cy="15.1" rx="2.4" ry="2" transform="rotate(-18 16.5 15.1)" fill="currentColor"/>',
  versionsOn: '<path d="M4 12a8 8 0 1 0 2.5-5.8L4.5 8M4 4.5v2.5q0 1.5 1.5 1.5H8"/><circle cx="12" cy="12" r="5.7" fill="currentColor" stroke="none"/><path d="M12 9v2.8q0 .5.4.7l2 1.2" stroke="var(--rm-knock)"/>',
  picture: '<rect x="4" y="5" width="16" height="14" rx="3"/><circle cx="9" cy="9.7" r="1.4"/><path d="M4.500 16.500l3.800-3.400q.7-.6 1.400 0l2.600 2.400 2.800-2.900q.7-.7 1.400 0l3.200 3.200"/>',
  play: '<path d="M8.3 6.3v11.4l9.4 -5.7z" fill="currentColor" stroke-width="3.6"/>',
  treble: '<path d="M10.3 15.3c-1.5-1.2-1.3-3 .1-4 1.3-.9 3.2-.9 4.5 0 1.9 1.3 1.9 3.8.3 5.2-1.9 1.7-5.2 1.7-7.2 0-2.3-2-2-5.2.1-7.5 1.9-2.1 4.8-3.4 4.8-6 0-1.1-.5-1.7-1.1-1.7-1.3 0-2 2-1.6 4l2.3 14.2c.3 1.6-.6 2.6-1.9 2.6-1.1 0-1.8-.7-1.8-1.5"/>',
  treble8: '<g transform="translate(2.2 0) scale(.82)"><path d="M10.3 15.3c-1.5-1.2-1.3-3 .1-4 1.3-.9 3.2-.9 4.5 0 1.9 1.3 1.9 3.8.3 5.2-1.9 1.7-5.2 1.7-7.2 0-2.3-2-2-5.2.1-7.5 1.9-2.1 4.8-3.4 4.8-6 0-1.1-.5-1.7-1.1-1.7-1.3 0-2 2-1.6 4l2.3 14.2c.3 1.6-.6 2.6-1.9 2.6-1.1 0-1.8-.7-1.8-1.5"/></g><circle cx="17.5" cy="16.7" r="1.45"/><circle cx="17.5" cy="20.2" r="1.8"/>',
  bass: '<path d="M7.3 10.3C5.6 9.7 5 8.3 5.5 7c.7-2 2.8-3.2 5-3.2 3.5 0 5.5 2.3 5.5 5.4 0 5-4.6 8.8-11 11"/><circle cx="7.6" cy="9" r="1.7" fill="currentColor" stroke="none"/><circle cx="20" cy="7" r="1.2" fill="currentColor" stroke="none"/><circle cx="20" cy="11.6" r="1.2" fill="currentColor" stroke="none"/>',
  // What a part is, when its singer picks that instead of the clef.
  lead: '<circle cx="8.7" cy="8.3" r="2.9"/><path d="M3.5 19q0-5.3 5.2-5.3t5.2 5.3z"/><path d="M18.7 9.5V19M14.8 10.9l2.2-1.25"/><path d="M17.5 8.3l2.2-1.25" stroke-width="3.7"/>',
  group: '<circle cx="8.7" cy="8.3" r="2.9"/><path d="M3.5 19q0-5.3 5.2-5.3t5.2 5.3z"/><path d="M14.6 5.7a2.9 2.9 0 1 1 1 5.5M16.2 13.9q4.3.5 4.3 5.1h-3.3"/>',
  beatbox: '<g transform="rotate(42 12 12)"><circle cx="12" cy="6.1" r="4.3"/><path d="M8.3 4.7q3.7 1.7 7.4 0M8.7 10.3h6.6l-1.2 10q-.1 1-1.1 1h-2q-1 0-1.1-1z"/></g>',
  download: '<path d="M12 4v11M8 11.5l3.300 3.200q.7.65 1.400 0L16 11.500M5 16v1.500q0 3 3 3h8q3 0 3-3V16"/>',
  support: '<circle cx="12" cy="12" r="8.500"/><path d="M9.500 9.700q.2-2.300 2.500-2.300t2.500 2.100q0 1.300-1.300 2.100-1.200.7-1.200 1.900"/><path d="M12 16.300v.01" stroke-width="2"/>',
  accountOn: '<circle cx="12" cy="8" r="3.7" fill="currentColor"/><path d="M5 19.5q0-5.6 7-5.6t7 5.6z" fill="currentColor"/>',
  account: '<circle cx="12" cy="8" r="3.7"/><path d="M5 19.5q0-5.6 7-5.6t7 5.6z"/>',
  language: '<path d="M2.8 6.3h9.4M7.5 3.9v2.4M10.3 6.3q-1.3 4.9-6.9 7.5M4.9 6.3q1.3 4.3 5.2 6.3M11.9 20.3l4.5-10 4.5 10M13.4 17h6"/>',
  rename: '<path d="M4.5 19.5h3.6L19 8.6q.9-.9 0-1.8L17.2 5q-.9-.9-1.8 0L4.5 15.9zM13 7.4l3.6 3.6"/>',
  list: '<path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11"/><path d="M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" stroke-width="2.2"/>',
  shelf: '<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
};
const iconLines = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${folderIcons[name]}</svg>`;
const folderIcon = (name, size) =>
  `<span class="folioicon" aria-hidden="true" style="width:${size}px;height:${size}px">${iconLines(name)}</span>`;
const plain = (text) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let watching = false;
// Every page is its own address, so back and forward work.
function watchAddress() {
  if (watching) return;
  watching = true;
  // Between binders and tabs there is nothing to load again.
  window.addEventListener("hashchange", async () => {
    const at = new URLSearchParams(location.hash.slice(1));
    if (folder.hidden || !root.hidden || pageParams.has("s") || at.has("id")) return location.reload();
    await showFolder();
    window.scrollTo(0, 0);
  });
}
function folderSheet(title, body) {
  const sheet = part$(".sheet");
  sheet.classList.remove("all-covers");
  sheet.innerHTML = `<div class="row"><h2 id="folder-title">${title}</h2><button type="button" class="close" aria-label="${uiText("关闭")}">${folderIcon("close", 24)}</button></div>${body}`;
  part$(".close").onclick = closeFolderSheet;
  part$(".veil").hidden = false;
  part$(".main").inert = true;
  sheet.focus({ preventScroll: true });
  return sheet;
}
function closeFolderSheet() {
  part$(".toast").classList.remove("visible");
  // Over the practice page only the sheet is shown, so the whole layer goes.
  if (folder.classList.contains("over")) {
    folder.classList.remove("over");
    folder.hidden = true;
    root.inert = desk.inert = false;
  }
  part$(".veil").hidden = true;
  part$(".main").inert = false;
}
const failedRows = (failed) =>
  failed
    .map(([name, why]) => `<p class="failed"><b>${plain(name)}</b>${plain(why)}</p>`)
    .join("");
function practise({ id, song }) {
  rememberLast(song);
  try {
    sessionStorage.setItem(cameFrom, location.hash);
  } catch {}
  location.hash = "id=" + id;
}
const importedCard = (entry) =>
  `<div class="imported"><span class="sheetcover" aria-hidden="true">${coverLines(entry.song)}</span><div class="grow"><b>${plain(entry.song.title)}</b><small>${scoreFacts(entry)}${accessNote(entry)}</small></div></div>`;
// While the binder is shared: whether singers see this one.
const pageBinder = () => new URLSearchParams(location.hash.slice(1)).get("binder") || undefined;
const accessNote = ({ id }) => (db ? accessText(id, pageBinder()) : "");
// Straight after an import the new scores can be opened, without looking for them.
function showImported(entries, failed, updated) {
  const [entry] = entries,
    single = entries.length === 1 && !failed.length,
    n = entries.length;
  const sheet = folderSheet(
    single
      ? uiText(updated.length ? "已更新" : "已导入")
      : isEnglish
        ? `${countText(n)} imported${failed.length ? `, ${failed.length} failed` : ""}`
        : `已导入 ${n} 首${failed.length ? `，${failed.length} 首失败` : "乐谱"}`,
    single
      ? `${importedCard(entry)}<button type="button" class="pill solid" data-open="0">${uiText("开始练习")}</button><button type="button" class="pill confirm">${uiText("完成")}</button>`
      : `<div class="failedlist" tabindex="0">${entries
          .map(
            (e, i) =>
              `<button type="button" class="listitem" data-open="${i}"><span class="note">${folderIcon("note", 24)}</span><div class="grow"><b>${plain(e.song.title)}</b><small>${scoreFacts(e)}${accessNote(e)}</small></div>${folderIcon("next", 20)}</button>`,
          )
          .join("")}${
          failed.length
            ? `<h3>${isEnglish ? `${countText(failed.length)} not imported` : `${failed.length} 首未能导入`}</h3>${failedRows(failed)}`
            : ""
        }</div><button type="button" class="pill solid confirm">${uiText("完成")}</button>`,
  );
  for (const button of sheet.querySelectorAll("[data-open]"))
    button.onclick = () => practise(entries[button.dataset.open]);
  sheet.querySelector(".confirm").onclick = closeFolderSheet;
}
function showFailed(failed) {
  if (!failed.length) return;
  const sheet = folderSheet(
    uiText("部分乐谱导入失败"),
    `<div class="failedlist" tabindex="0">${failedRows(failed)}</div>` +
      `<button type="button" class="pill solid confirm">${uiText("知道了")}</button>`,
  );
  sheet.querySelector(".confirm").onclick = closeFolderSheet;
}
const countText = (n) => (isEnglish ? `${n} ${n === 1 ? "score" : "scores"}` : `${n} 首`);
function scoreFacts({ song }) {
  const bars = song.parts[0].length,
    parts = song.parts.length;
  return isEnglish
    ? `${bars} bars · ${parts} ${parts === 1 ? "part" : "parts"}`
    : `${bars} 小节 · ${parts} 个声部`;
}
// Where the player left off in this score.
function barText({ id, song }) {
  let bar = 1;
  try {
    const { pos } = JSON.parse(localStorage.getItem("choir:state:" + id));
    const starts = song.starts || song.parts[0].map((_, m) => m * 16);
    bar = Math.max(1, starts.filter((at, m) => m < song.parts[0].length && at <= pos).length);
  } catch {}
  return isEnglish ? `Bar ${bar}` : `第 ${bar} 小节`;
}
// The voice last practised here, under the name its singer gave it.
function voiceText({ id, song }) {
  try {
    const { part, voiced } = JSON.parse(localStorage.getItem("choir:state:" + id));
    if (!voiced || song.parts.length < 2) return "";
    const own = JSON.parse(localStorage.getItem("choir:names:" + id))?.[part],
      [name, suffix] = song.names?.[part] || [["女高声部", "女低声部", "男高声部", "男低声部"][part], ""];
    return " · " + plain(own || uiText(name) + suffix);
  } catch {
    return "";
  }
}
const viewKey = "choir:view";
let chosenView = null;
try {
  chosenView = localStorage.getItem(viewKey);
} catch {}
const moreButton = ({ song }, i) =>
  `<button type="button" class="more" data-more="${i}" aria-haspopup="dialog" aria-label="${uiText("更多操作：")}${plain(song.title)}">${folderIcon("more", 22)}</button>`;
const factsNote = (entry) => scoreFacts(entry) + accessNote(entry);
const scoreRow = (entry, i, note) =>
  `<div class="listrow"><button type="button" class="listitem" data-score="${i}"><span class="note">${folderIcon("note", 24)}</span><div class="grow"><b>${plain(entry.song.title)}</b><small>${note(entry)}</small></div></button>${moreButton(entry, i)}</div>`;
const listRow = (entry, i, note = factsNote) =>
  `<div class="swipeline"><div class="swipe">${scoreRow(entry, i, note)}<button type="button" class="swipe-remove" data-remove="${i}" tabindex="-1" aria-hidden="true">${uiText("删除")}</button></div></div>`;
// Under a tile there is room for one line: who can see it says more than its bars.
const shelfNote = (entry) => accessNote(entry).replace(" · ", "") || scoreFacts(entry);
const shelfTile = (entry, i, note = factsNote) =>
  `<div class="tile"><button type="button" data-score="${i}"><span class="sheetcover" aria-hidden="true">${coverLines(entry.song)}</span><b>${plain(entry.song.title)}</b><small>${(note === factsNote ? shelfNote : note)(entry)}</small></button>${moreButton(entry, i)}</div>`;
// Files chosen from the plus, on whatever page it was.
function takeFiles(binders, binder) {
  const adding = part$(".nav .add");
  const picker = part$(".folder-file");
  picker.onchange = async () => {
    const files = [...picker.files];
    if (!files.length) return;
    closeFolderSheet();
    adding.disabled = true;
    part$(".folder-status").textContent = uiText("正在读谱…");
    const result = await importFiles(files);
    // The new scores are shown where they went.
    const target = binders.find((b) => b.id === importInto) || binders[0];
    // 我的 has no list of its own to say that a file could not be read.
    if ((result.added.length || result.clashes.length || location.hash === "#me") && target.id !== binder?.id)
      history.pushState(null, "", binderAddress(target));
    await showFolder(result);
  };
}
async function showFolder({ added = [], failed = [], clashes = [], updated = [], decided = false } = {}) {
  watchAddress();
  if (db && !account) await findAccount();
  if (db && ["#me", "#feedback"].includes(location.hash)) {
    desk.hidden = true;
    folder.hidden = false;
    closeFolderSheet();
    part$(".device").lang = document.documentElement.lang;
    return account && location.hash === "#feedback" ? showInbox() : showMe(await shelfList());
  }
  const everything = await shelfList(),
    binders = bindersFor(everything);
  if (!everything.length && binders.length < 2) {
    folder.hidden = true;
    return showDesk();
  }
  const { binder, tab } = placeNow(binders),
    list = binder ? everything.filter(({ id }) => binder.scores.includes(id)) : everything,
    listing = !!binder || tab === 1;
  // A few scores stand on a shelf, more than six are a list, until someone
  // picks either. One score needs no switch.
  const shown = listing ? list.length : tab === 2 ? practised(list).length : 0,
    many = shown > 1,
    asList = chosenView ? chosenView === "list" : shown > 6;
  desk.hidden = true;
  folder.hidden = false;
  closeFolderSheet();
  part$(".device").lang = document.documentElement.lang;
  drawNav(tab, binder ? say("添加乐谱", "Add scores") : tab ? uiText("导入乐谱") : say("添加", "Add"));
  const last = !listing && !tab && local && list.find(({ id }) => id === songId(local));
  const top = binder
    ? `<div class="row"><button type="button" class="page-tool back" aria-label="${say("返回", "Back")}">${folderIcon("back", 24)}</button><span class="grow"></span>${db && list.length ? `<button type="button" class="page-tool share-all" aria-label="${uiText("分享")}">${folderIcon("share", 24)}</button>` : ""}<button type="button" class="page-tool binder-more" aria-haspopup="dialog" aria-label="${uiText("更多操作：")}${plain(binderTitle(binder))}">${folderIcon("more", 24)}</button></div>
<div class="foliohead">${coverOf(binder)}<div class="grow"><h1>${plain(binderTitle(binder))}</h1><small>${countText(list.length)}</small>${db ? `<small>${wholeShare(binder.id) ? say("分享中 · 需要密码", "Shared · Passcode on") : list.some(({ id }) => isShared(id)) ? say("部分乐谱已分享", "Some scores are shared") : say("仅自己可见", "Only you")}</small>` : ""}</div></div>`
    : `<div class="row"><h1>${say(tabs[tab][2], tabs[tab][3])}</h1>${db && account ? "" : db ? `<button type="button" class="page-tool account" aria-label="${accountLabel()}">${folderIcon("account", 24)}</button>` : `<button type="button" class="lang" aria-label="${otherLanguage}">${folderIcon("language", 26)}</button>`}</div>`;
  const safe = !!db && list.length > 0 && list.every(({ id }) => cloudScore(id));
  const kept = `<small>${privateBrowsing ? uiText(privateNote) : safe ? say("已上传，可在其他设备下载", "Uploaded. You can download it on other devices") : uiText("仅保存在此设备，清除浏览器数据后将丢失")}</small>`;
  const names = (entry) => placeText(entry.id) || say("未放入谱夹", "Not in a binder");
  // Under Scores the binder tells two scores apart better than their bars do.
  const note = tab === 1 && binders.length > 1 ? names : factsNote;
  const viewSwitch = many
    ? `<button type="button" class="mode">${folderIcon(asList ? "shelf" : "list", 20)}${uiText(asList ? "书架" : "列表")}</button>`
    : "";
  const body = listing
    ? list.length
      ? `<section class="library-group"><div class="row"><h2>${binder ? say("乐谱", "Scores") : uiText("本机乐谱")}</h2>${viewSwitch}</div>${kept}
${asList ? list.map((e, i) => listRow(e, i, note)).join("") : `<div class="shelf">${list.map((e, i) => shelfTile(e, i, note)).join("")}</div>`}</section>`
      : `<small class="empty-binder">${say("谱夹里还没有乐谱", "There are no scores yet")}</small><button type="button" class="pill solid add-scores">${say("添加乐谱", "Add scores")}</button>`
    : tab === 2
      ? recentGroups(list, asList, viewSwitch) || `<small class="library-empty">${say("还没有练习记录", "Nothing practised yet")}</small>`
      : `${last ? `<button type="button" class="resume hero">${coverOf(holders(last.id)[0])}<span class="hero-text"><span class="grow"><small>${uiText("继续练习")}</small><b>${plain(last.song.title)}</b><small>${barText(last)}${voiceText(last)}</small></span><span class="go">${folderIcon("play", 20)}</span></span></button>` : ""}
<section class="library-group"><div class="row"><h2>${say("我管理的谱夹", "My binders")}</h2></div>${kept}<div class="shelf">${binders.map((b) => binderTile({ ...b, scores: b.scores.filter((id) => everything.some((e) => e.id === id)) })).join("")}</div></section>`;
  part$(".content").innerHTML = `${top}
${body}
<small class="folder-status" role="status"></small>`;
  if (binder) {
    part$(".back").onclick = () => (location.hash = "");
    part$(".binder-more").onclick = () => binderMenu(binder, list);
    if (part$(".share-all")) part$(".share-all").onclick = () => startSharing(list, binder.id);
    for (const b of folder.querySelectorAll(".nav .add, .add-scores")) b.onclick = () => addScores(binder, everything);
  } else {
    // Without sharing there is no account, so only the language is left.
    if (!db) part$(".lang").onclick = switchLanguage;
    else if (!account) part$(".account").onclick = openMe;
  }
  for (const button of part$(".content").querySelectorAll("[data-binder]"))
    button.onclick = () => (location.hash = binderAddress({ id: button.dataset.binder }));
  // Each binder is shared, renamed and deleted from its own menu.
  for (const button of part$(".content").querySelectorAll("[data-binder-more]"))
    button.onclick = () => {
      const one = binders.find((b) => b.id === button.dataset.binderMore);
      binderMenu(one, everything.filter(({ id }) => one.scores.includes(id)));
    };
  if (many) part$(".mode").onclick = async () => {
    chosenView = asList ? "shelf" : "list";
    try {
      localStorage.setItem(viewKey, chosenView);
    } catch {}
    await showFolder();
    part$(".mode").focus({ preventScroll: true });
  };
  if (last) part$(".resume").onclick = () => practise(last);
  for (const button of folder.querySelectorAll("[data-score]"))
    button.onclick = () => {
      // As on iPhone, a tap on an open row closes it.
      const row = button.closest(".swipe");
      if (row?.dragged) return;
      if (row?.scrollLeft > 8) row.scrollTo({ left: 0, behavior: "smooth" });
      else practise(list[button.dataset.score]);
    };
  const adding = part$(".nav .add");
  if (!binder) adding.onclick = () => (tab ? startImport(binders) : addSheet(binders));
  takeFiles(binders, binder);
  for (const button of folder.querySelectorAll("[data-remove]"))
    button.onclick = async () => {
      const entry = list[button.dataset.remove];
      // Singers would lose it too, so that is asked first.
      if (db && isShared(entry.id)) return deleteScore(entry);
      button.disabled = true;
      await removeScore(entry.id);
      await showFolder();
    };
  watchSwipes();
  for (const button of folder.querySelectorAll("[data-more]"))
    button.onclick = () => scoreMenu(list[button.dataset.more]);
  // A file that looks like a new version of a score here: replace it, or keep both.
  if (clashes.length) {
    const [clash, ...rest] = clashes;
    return askReplace(clash, (done = {}) =>
      showFolder({
        added: done.id ? [...added.filter((id) => id !== done.was), done.id] : added,
        failed,
        clashes: rest.map((c) => (c.entry.id === clash.entry.id && done.updated ? { ...c, entry: done.updated } : c)),
        updated: done.updated ? [...updated.filter((id) => id !== done.was), done.id] : updated,
      }),
    );
  }
  const entries = added.map((id) => everything.find((e) => e.id === id)).filter(Boolean);
  // In a shared binder the owner decides first whether singers see the new ones.
  const undecided =
    db && !decided && binder && wholeShare(binder.id)
      ? entries.filter((e) => !isListed(e.id, binder.id) && !updated.includes(e.id))
      : [];
  if (undecided.length)
    askAccess(undecided, () => showFolder({ added, failed, updated, decided: true }), binder.id);
  else if (entries.length) showImported(entries, failed, updated);
  else showFailed(failed);
  if (db) refreshOnce();
}
// Rows are native side scrollers, so touch and trackpads feel right by
// themselves; a mouse drags them. The menu offers the same without a gesture.
function watchSwipes() {
  const rows = [...folder.querySelectorAll(".swipe")];
  for (const row of rows) {
    row.onscroll = () => {
      if (row.scrollLeft < 8) return;
      for (const other of rows)
        if (other !== row && other.scrollLeft)
          other.scrollTo({ left: 0, behavior: "smooth" });
    };
    row.onpointerdown = (down) => {
      if (down.pointerType !== "mouse" || down.button) return;
      const start = row.scrollLeft;
      row.dragged = false;
      const move = (e) => {
        if (!row.dragged && Math.abs(e.clientX - down.clientX) < 6) return;
        row.dragged = true;
        row.style.scrollSnapType = "none";
        row.scrollLeft = start + down.clientX - e.clientX;
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        if (!row.dragged) return;
        row.scrollTo({
          left: row.scrollLeft > 40 ? row.scrollWidth : 0,
          behavior: "smooth",
        });
        setTimeout(() => {
          row.dragged = false;
          row.style.scrollSnapType = "";
        }, 350);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    };
  }
}
// Each choice replaces the sheet's content, so the sheet stays where it is.
function scoreMenu(entry) {
  const shared = db && isShared(entry.id),
    // The binder on the page, or the only one with a link that has this score.
    linked = db ? openHolders(entry.id) : [],
    place = pageBinder() ? linked.find((b) => b.id === pageBinder()) : linked.length === 1 && linked[0],
    listed = place && isListed(entry.id, place.id);
  const items = [
    ...(db
      ? [["share", uiText("分享"), () => shareScore(entry.id), uiText("仅分享这首乐谱")]]
      : []),
    ["versions", uiText("版本管理"), () => showVersions(entry), uiText("查看历史版本，或更新乐谱")],
    ["rename", uiText("重命名"), () => renameScore(entry), uiText("在谱夹和练习页中显示")],
    ...(allBinders()?.length > 1
      ? [["binder", say("放入谱夹", "Put in binders"), () => placeScore(entry), placeText(entry.id) || say("未放入谱夹", "Not in a binder")]]
      : []),
    ...(place
      ? [
          [
            "eye",
            listed ? uiText("设为仅自己可见") : uiText("允许团员查看"),
            () => changeAccess(entry, !listed, place.id),
            listed ? uiText("团员将无法在谱夹中看到") : uiText("有链接和密码的团员都能看到"),
          ],
        ]
      : []),
    ["trash", uiText("删除"), () => deleteScore(entry), shared ? uiText("团员也将无法打开") : uiText("仅从此设备删除")],
  ];
  const sheet = folderSheet(
    `<span class="note">${folderIcon("note", 24)}</span><span>${plain(entry.song.title)}</span>`,
    `<div class="sheetmenu">${items.map(([icon, label, , note]) => `<button type="button" class="listitem ${icon}">${folderIcon(icon, 24)}<div class="grow"><b>${label}</b><small>${note}</small></div></button>`).join("")}</div>`,
  );
  sheet.querySelectorAll(".sheetmenu button").forEach((button, i) => {
    button.onclick = items[i][2];
  });
}
// Said once more before it happens, since it changes what others see.
function changeAccess(entry, visible, binder) {
  shareSheet(
    visible ? uiText("允许团员查看？") : uiText("设为仅自己可见？"),
    `${importedCard(entry)}${button("yes", visible ? uiText("允许团员查看") : uiText("设为仅自己可见"), "solid")}${button("no", uiText("取消"))}${problem}`,
    { yes: () => setListed(entry, visible, binder), no: closeFolderSheet },
  );
}
// Online first: if that fails, both copies stay and nothing is half removed.
async function removeScore(id) {
  if (db && cloudScore(id)) {
    await rpc("remove_choir_score", { score_local_id: id });
    await refreshMine();
  }
  await shelfRemove([id]);
}
function renameScore(entry) {
  const sheet = folderSheet(
    uiText("重命名"),
    `<form class="binder-form"><label><span>${uiText("乐谱名称")}</span><input maxlength="80" autocomplete="off" value="${plain(entry.song.title)}"></label><small role="alert"></small><button class="pill solid">${uiText("保存名称")}</button></form>`,
  );
  const input = sheet.querySelector("input");
  sheet.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const title = input.value.trim();
    if (!title) {
      sheet.querySelector("[role=alert]").textContent = uiText("请输入名称。");
      return;
    }
    try {
      if (db && cloudScore(entry.id)) {
        await rpc("rename_choir_score", { score_local_id: entry.id, new_title: title });
        await refreshMine();
      }
    } catch (error) {
      sheet.querySelector("[role=alert]").textContent = friendly(error);
      return;
    }
    await shelfRename(entry, title);
    await showFolder();
  };
  input.focus();
  input.select();
}
function deleteScore({ id, song }) {
  const shared = db && isShared(id);
  const sheet = folderSheet(
    uiText("删除乐谱？"),
    `<p>${plain(song.title)}<br>${shared ? uiText("这首乐谱正在分享，删除后团员也将无法打开。原文件不受影响。") : uiText("仅从此设备删除，原文件不受影响。")}</p><button type="button" class="pill solid remove">${uiText("删除")}</button><small class="problem" role="alert"></small>`,
  );
  sheet.querySelector(".remove").onclick = async (e) => {
    const remove = e.currentTarget;
    remove.disabled = true;
    try {
      await removeScore(id);
    } catch (error) {
      remove.disabled = false;
      sheet.querySelector("[role=alert]").textContent = friendly(error);
      return;
    }
    await showFolder();
  };
}
part$(".veil").onclick = (e) => {
  if (e.target === part$(".veil")) closeFolderSheet();
};
// Phone keyboards cover the bottom of the page, so the sheet moves above them.
if (window.visualViewport) {
  const lift = () => {
    const { height, offsetTop } = visualViewport;
    part$(".veil").style.paddingBottom =
      Math.max(0, innerHeight - height - offsetTop) + "px";
  };
  visualViewport.addEventListener("resize", lift);
  visualViewport.addEventListener("scroll", lift);
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !part$(".veil").hidden) closeFolderSheet();
});
