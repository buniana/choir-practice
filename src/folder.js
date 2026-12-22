// The home page once there are scores on this device: one list, no second page.
// Styles come from binders.html.
const folder = document.querySelector("#songfoliopreview"),
  part$ = (s) => folder.querySelector(s);
const folderIcons = {
  back: "M15 6l-6 6 6 6",
  next: "M9 6l6 6-6 6",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M6 18L18 6",
  tick: "m5 12 5 5 9-10",
  note: "M9 18V5l10-2v13M9 18a3 3 0 1 1-3-3c2 0 3 1 3 3zm10-2a3 3 0 1 1-3-3c2 0 3 1 3 3z",
};
const folderIcon = (name, size) =>
  `<span class="folioicon" aria-hidden="true" style="width:${size}px;height:${size}px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="${folderIcons[name]}"/></svg></span>`;
const plain = (text) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let watching = false;
// Every page is its own address, so back and forward work.
function watchAddress() {
  if (watching) return;
  watching = true;
  window.addEventListener("hashchange", () => location.reload());
}
function folderSheet(title, body) {
  const sheet = part$(".sheet");
  sheet.innerHTML = `<div class="row"><h2 id="folder-title">${title}</h2><button type="button" class="close" aria-label="${uiText("关闭")}">${folderIcon("close", 22)}</button></div>${body}`;
  part$(".close").onclick = closeFolderSheet;
  part$(".veil").hidden = false;
  part$(".main").inert = true;
  sheet.focus({ preventScroll: true });
  return sheet;
}
function closeFolderSheet() {
  part$(".veil").hidden = true;
  part$(".main").inert = false;
}
function showFailed(failed) {
  if (!failed.length) return;
  const sheet = folderSheet(
    uiText("有乐谱没导入"),
    failed
      .map(([name, why]) => `<p class="failed"><b>${plain(name)}</b><br>${plain(why)}</p>`)
      .join("") +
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
async function showFolder(failed = []) {
  watchAddress();
  const list = await shelfList();
  if (!list.length) {
    folder.hidden = true;
    return showDesk();
  }
  desk.hidden = true;
  folder.hidden = false;
  closeFolderSheet();
  part$(".device").lang = document.documentElement.lang;
  const cover = document.querySelector("#folder-cover").innerHTML;
  // A shortcut back to the last one. With a single score it would only repeat it.
  const last = list.length > 1 && local && list.find(({ id }) => id === songId(local));
  part$(".content").innerHTML = `<div class="row"><h1>${uiText("谱夹")}</h1><button type="button" class="lang">${isEnglish ? "中文" : "EN"}</button><button type="button" class="round" aria-label="${uiText("导入乐谱")}">${folderIcon("plus", 23)}</button></div>
${last ? `<button type="button" class="resume">${cover}<div class="grow"><small>${uiText("继续练习")}</small><b>${plain(last.song.title)}</b><small>${barText(last)}</small></div>${folderIcon("next", 18)}</button>` : ""}
<section class="library-group"><h2>${uiText("本机乐谱")}</h2><small>${uiText("只存在这台设备，清除浏览器数据会丢失")}</small>
${list
  .map(
    (entry, i) =>
      `<button type="button" class="listitem" data-score="${i}"><span class="note">${folderIcon("note", 20)}</span><div class="grow"><b>${plain(entry.song.title)}</b><small>${scoreFacts(entry)}</small></div>${folderIcon("next", 16)}</button>`,
  )
  .join("")}</section>
<button type="button" class="pill remove">${uiText("移除乐谱")}</button>
<small class="folder-status" role="status"></small>`;
  part$(".lang").onclick = switchLanguage;
  const practise = ({ id, song }) => {
    rememberLast(song);
    location.hash = "id=" + id;
  };
  if (last) part$(".resume").onclick = () => practise(last);
  for (const button of folder.querySelectorAll("[data-score]"))
    button.onclick = () => practise(list[button.dataset.score]);
  const picker = part$(".folder-file");
  part$(".round").onclick = () => {
    picker.value = "";
    picker.click();
  };
  picker.onchange = async () => {
    const files = [...picker.files];
    if (!files.length) return;
    part$(".round").disabled = true;
    part$(".folder-status").textContent = uiText("正在读谱…");
    const result = await importFiles(files);
    await showFolder(result.failed);
  };
  part$(".remove").onclick = () => chooseRemoval(list);
  showFailed(failed);
}
function chooseRemoval(list) {
  const sheet = folderSheet(
    uiText("移除哪几首？"),
    list
      .map(
        ({ song }, i) =>
          `<button type="button" class="pick" aria-pressed="false" data-pick="${i}"><span>${plain(song.title)}</span>${folderIcon("tick", 18)}</button>`,
      )
      .join("") +
      `<p role="status">${uiText("只从这台设备移除。你的原文件不受影响。")}</p><button type="button" class="pill solid confirm"></button>`,
  );
  const picked = () => [...sheet.querySelectorAll('.pick[aria-pressed="true"]')];
  const confirm = sheet.querySelector(".confirm"),
    note = sheet.querySelector("p");
  const draw = () => {
    const n = picked().length;
    confirm.textContent = !n
      ? uiText("移除")
      : isEnglish
        ? `Remove ${countText(n)}`
        : `移除这 ${n} 首`;
    note.textContent = uiText("只从这台设备移除。你的原文件不受影响。");
  };
  for (const button of sheet.querySelectorAll(".pick"))
    button.onclick = () => {
      button.setAttribute(
        "aria-pressed",
        String(button.getAttribute("aria-pressed") !== "true"),
      );
      draw();
    };
  confirm.onclick = async () => {
    const ids = picked().map((b) => list[b.dataset.pick].id);
    if (!ids.length) {
      note.textContent = uiText("至少选一首。");
      return;
    }
    confirm.disabled = true;
    await shelfRemove(ids);
    await showFolder();
  };
  draw();
}
part$(".veil").onclick = (e) => {
  if (e.target === part$(".veil")) closeFolderSheet();
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !part$(".veil").hidden) closeFolderSheet();
});
