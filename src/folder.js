// The home page once there are scores on this device: one list, no second page.
// Styles come from binders.html.
const folder = document.querySelector("#songfoliopreview"),
  part$ = (s) => folder.querySelector(s);
const folderIcons = {
  back: "M15 6l-6 6 6 6",
  next: "M9 6l6 6-6 6",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M6 18L18 6",
  rename: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  more: "M5 12h.01M12 12h.01M19 12h.01",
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
      `<div class="swipeline"><div class="swipe"><div class="listrow"><button type="button" class="listitem" data-score="${i}"><span class="note">${folderIcon("note", 20)}</span><div class="grow"><b>${plain(entry.song.title)}</b><small>${scoreFacts(entry)}</small></div></button><button type="button" class="more" data-more="${i}" aria-haspopup="menu" aria-label="${uiText("更多操作：")}${plain(entry.song.title)}">${folderIcon("more", 22)}</button></div><button type="button" class="swipe-remove" data-remove="${i}" tabindex="-1" aria-hidden="true">${uiText("删除")}</button></div></div>`,
  )
  .join("")}</section>
<small class="folder-status" role="status"></small>`;
  part$(".lang").onclick = switchLanguage;
  const practise = ({ id, song }) => {
    rememberLast(song);
    location.hash = "id=" + id;
  };
  if (last) part$(".resume").onclick = () => practise(last);
  for (const button of folder.querySelectorAll("[data-score]"))
    button.onclick = () => {
      // As on iPhone, a tap on an open row closes it.
      const row = button.closest(".swipe");
      if (row.dragged) return;
      if (row.scrollLeft > 8) row.scrollTo({ left: 0, behavior: "smooth" });
      else practise(list[button.dataset.score]);
    };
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
  for (const button of folder.querySelectorAll("[data-remove]"))
    button.onclick = async () => {
      button.disabled = true;
      await shelfRemove([list[button.dataset.remove].id]);
      await showFolder();
    };
  watchSwipes();
  for (const button of folder.querySelectorAll("[data-more]"))
    button.onclick = () => scoreMenu(list[button.dataset.more], button);
  showFailed(failed);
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
// A small menu beside the dots. Opens upwards when there is no room below.
function scoreMenu(entry, dots) {
  const layer = document.createElement("div");
  layer.className = "menulayer";
  const items = [
    ["rename", uiText("修改名字"), () => renameScore(entry)],
    ["trash", uiText("删除"), () => deleteScore(entry)],
  ];
  layer.innerHTML = `<div class="menupop" role="menu" aria-label="${plain(entry.song.title)}">${items.map(([icon, label]) => `<button type="button" role="menuitem" tabindex="-1" class="${icon}"><span>${label}</span>${folderIcon(icon, 18)}</button>`).join("")}</div>`;
  part$(".device").append(layer);
  const menu = layer.firstChild,
    buttons = [...menu.children],
    at = dots.getBoundingClientRect(),
    up = at.bottom + menu.offsetHeight + 12 > innerHeight;
  menu.style.top = (up ? at.top - menu.offsetHeight : at.bottom) + "px";
  menu.style.left = at.right - 10 - menu.offsetWidth + "px";
  menu.style.transformOrigin = up ? "bottom right" : "top right";
  menu.classList.add("open");
  const close = (back = true) => {
    layer.remove();
    window.removeEventListener("scroll", close);
    if (back) dots.focus({ preventScroll: true });
  };
  layer.onclick = (e) => {
    if (e.target === layer) close();
  };
  window.addEventListener("scroll", close, { once: true });
  layer.onkeydown = (e) => {
    const now = buttons.indexOf(document.activeElement);
    if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      close();
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      buttons.at((now + step) % buttons.length).focus();
    }
  };
  buttons.forEach((button, i) => {
    button.onclick = () => {
      close(false);
      items[i][2]();
    };
  });
  buttons[0].focus({ preventScroll: true });
}
function renameScore(entry) {
  const sheet = folderSheet(
    uiText("修改名字"),
    `<form class="binder-form"><label><span>${uiText("乐谱名字")}</span><input maxlength="80" autocomplete="off" value="${plain(entry.song.title)}"></label><small role="alert"></small><button class="pill solid">${uiText("保存名称")}</button></form>`,
  );
  const input = sheet.querySelector("input");
  sheet.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const title = input.value.trim();
    if (!title) {
      sheet.querySelector("[role=alert]").textContent = uiText("请填写名字。");
      return;
    }
    await shelfRename(entry, title);
    await showFolder();
  };
  input.focus();
  input.select();
}
function deleteScore({ id, song }) {
  const sheet = folderSheet(
    uiText("删除这首谱？"),
    `<p>${plain(song.title)}<br>${uiText("只从这台设备删除，你的原文件不受影响。")}</p><button type="button" class="pill solid remove">${uiText("删除")}</button>`,
  );
  sheet.querySelector(".remove").onclick = async (e) => {
    e.currentTarget.disabled = true;
    await shelfRemove([id]);
    await showFolder();
  };
}
part$(".veil").onclick = (e) => {
  if (e.target === part$(".veil")) closeFolderSheet();
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !part$(".veil").hidden) closeFolderSheet();
});
