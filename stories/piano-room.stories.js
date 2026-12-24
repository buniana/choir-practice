// The new design system, waiting for review. Nothing here is used by the app yet.
import css from "./piano-room/room.css?raw";
import { fonts } from "./piano-room/fonts.js";
import { icon, icons } from "./piano-room/icons.js";
import { picks, themes } from "./piano-room/covers.js";
import * as p from "./piano-room/parts.js";
const style = document.createElement("style");
style.textContent = fonts + css;
document.head.append(style);
export default { title: "原型 · 琴房", parameters: { controls: { disable: true } } };

function node(html) {
  const box = document.createElement("div");
  box.className = "room";
  box.innerHTML = html;
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button[aria-pressed]");
    if (!b || b.dataset.cover) return;
    if (b.matches(".rm-score, .tool"))
      return b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
    const peers = [...b.parentElement.children].filter((x) => x.hasAttribute("aria-pressed"));
    peers.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    b.parentElement.style.setProperty("--at", peers.indexOf(b));
  });
  box.addEventListener("input", (e) => {
    const field = e.target.closest(".rm-code input");
    if (!field) return;
    field.value = field.value.replace(/\D/g, "");
    [...field.parentElement.querySelectorAll("i")].forEach((cell, i) => {
      cell.textContent = field.value[i] ?? "";
      cell.className = i < field.value.length ? "filled" : i === field.value.length ? "next" : "";
    });
  });
  return box;
}
const doc = (title, note, html) => node(`<div class="rm-doc"><h1>${title}</h1><p>${note}</p>${html}</div>`);
const parts = (...list) => `<div class="parts">${list.map((x) => `<div class="w">${x}</div>`).join("")}</div>`;

export const 说明 = () =>
  doc("琴房", "新的设计系统，等 Lina 审核。数值和 Figma 里「新设计系统（琴房）」一致。现在的网站没有变。", `
<h2>为什么现有的不够用</h2>
<table><tr><th>地方</th><th>现在</th><th>琴房</th></tr>${[
  ["颜色", "黑白灰，绿色表示播放和选中", "米白和鼠尾草绿。颜色只放在底上，选中用黑色，正在唱的用黄底深棕字"],
  ["字体", "系统字体", "中文思源黑体，英文和数字 Instrument Sans。标题细，按钮中等"],
  ["圆角", "12、14、24", "大卡片和弹窗 28，小卡片 20，密码格 18，按钮全圆"],
  ["间距", "没有统一", "只用 4、8、12、16、20、24、32"],
  ["图标", "几套线条混用", "一套 1.5 的圆角线条，声部用谱号"],
  ["谱夹封面", "纯色书本", "48 张插画，新建时选"],
].map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</table>
<h2>没有变的</h2><p>主按钮还是黑底浅色字，「已复制」提示照旧，一个弹窗还是一个主按钮，最多再加一个次要按钮。</p>
<h2>还没有设计的</h2><p>深色模式、英文界面和 iPad。</p>`);

const colours = [
  ["背景", "bg", "页面和弹窗"], ["卡片", "card", "次要按钮、切换的底"], ["封面底", "cover", "乐谱卡片"], ["纸", "paper", "乐谱、输入框"],
  ["主色", "sage", "鼠尾草绿"], ["主色浅", "sage-light", "继续练习"], ["主色更浅", "sage-pale", "右上角的声部"], ["燕麦", "oat", "练习页底部"],
  ["正在唱的行", "singing", "只用在这里"], ["正在唱的字", "singing-ink", "音符、歌词、小节"], ["文字", "ink", "文字、图标、黑色按钮"], ["次要文字", "muted", "说明"],
  ["分隔线", "line", "列表"], ["边框", "edge", "输入框、密码格"], ["删除", "danger", "关闭、删除"],
];
export const 颜色 = () =>
  doc("颜色", "颜色只放在底上，按钮保持黑色。放小字的底色，对比度都在 4.5 以上；主色上只放大图标或黑字。", `<h2>全部颜色</h2><div class="grid">${colours.map(([n, v, use]) => `<div><div class="swatch" style="background:var(--rm-${v})"></div>${n}<small>${css.match(new RegExp(`--rm-${v}: (#\\w+)`))[1].toUpperCase()}<br>${use}</small></div>`).join("")}</div>`);

const type = [
  ["大标题", "large", "36 · 细", "谱夹"], ["弹窗标题", "title", "24 · 细", "新建谱夹"], ["卡片标题", "card-title", "22 · 细", "晚风里的歌"],
  ["小标题", "heading", "18 · 中等", "本机乐谱"], ["按钮", "button", "17 · 中等", "复制链接和密码"], ["列表", "list", "17 · 常规", "用 Google 继续"],
  ["正文", "body", "15 · 常规", "团员输入密码后即可打开这 2 首乐谱。"], ["说明", "small", "13 · 常规", "第 5 小节 · 女高声部"],
];
export const 文字 = () =>
  doc("文字", "中文是思源黑体，英文和数字是 Instrument Sans。两种字体的上下留白调成一样，按钮里的字才会在正中间。", `<h2>字号</h2><table>${type.map(([n, v, s, t]) => `<tr><td style="width:120px">${n}<br><small>${s}</small></td><td style="font:var(--rm-${v})">${t}</td></tr>`).join("")}</table>`);

export const 图标 = () =>
  doc("图标", "24 × 24，线宽 1.5，圆角，只用黑色，深色底上用浅色。", `<h2>全部图标</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(96px,1fr))">${Object.entries(icons).map(([k, [n]]) => `<div>${icon(k, 32)}<small>${n}</small></div>`).join("")}</div>`);

export const 按钮和切换 = () =>
  doc("按钮和切换", "主按钮和次要按钮高 54。切换可以点，黑色块会滑过去。声部按钮的谱号有宽有窄，空隙都是 8。", `
<h2>按钮</h2>${parts(`<div class="rm-stack">${p.button("复制链接和密码")}${p.button("管理分享", "secondary")}</div>`, `<div style="display:flex;gap:16px;align-items:center">${p.play()}${p.play("small")}${p.round("share", "分享")}${p.round("add", "添加", "filled")}</div>`)}
<h2>切换</h2>${parts(p.segments())}
<h2>声部</h2><div class="parts" style="gap:12px">${p.voice()}${p.voice("男高", "treble8")}${p.voice("男低", "bass")}</div>
<h2>已复制（没有变）</h2><span class="rm-toast-note">${icon("check", 18)}已复制</span>`);

export const 弹窗和列表 = () =>
  doc("弹窗和列表", "弹窗里的列表用单独的图标，对齐第一行字。页面上的列表用圆底图标，分隔线从文字开始。", `<h2>弹窗</h2>${parts(
    `<div class="framed"><div class="rm-sheet">${p.head("管理分享")}${p.row("link", "复制链接和密码", "正在分享：晚风里的歌 等 2 首")}${p.row("lock", "更改密码", "当前密码：1357")}${p.row("preview", "预览", "查看团员看到的页面")}${p.row("signOut", "退出登录", "lina@example.org")}${p.row("close", "关闭分享", "链接将立即失效", "danger")}</div></div>`,
    `<div class="framed"><div class="rm-sheet">${p.head("选择你的声部")}${p.voiceRow("女高声部", "treble", true)}${p.voiceRow("女低声部", "treble", false)}${p.voiceRow("男高声部", "treble8", false)}${p.voiceRow("男低声部", "bass", false)}</div></div>`,
    `<div class="framed"><div class="rm-sheet">${p.head("登录后开启分享", "登录后可以管理这个谱夹和它的分享链接。团员不用登录，只需要密码。", "two")}<div class="rm-stack">${p.button("用 Google 继续")}${p.button("用邮箱继续", "secondary")}</div></div></div>`)}
<h2>页面上的列表</h2>${parts(["晚风里的歌", "清晨练声", "归途"].map((t) => p.pageRow(t, "16 小节 · 4 个声部")).join(""))}`);

export const 输入 = () =>
  doc("输入", "密码格可以直接打字试试，只收数字。输入框高 44。", `<h2>密码</h2>${parts(`<div class="framed"><div class="rm-sheet">${p.head("设置密码", "团员输入密码后即可打开这 2 首乐谱。")}<div class="rm-label">4 位密码</div>${p.code()}<div style="height:16px"></div>${p.button("随机生成")}</div></div>`, p.code("13"))}<h2>输入框</h2>${parts(`<input class="rm-field" aria-label="谱夹名称" value="新春音乐会">`)}`);

export const 乐谱和谱夹 = () =>
  doc("乐谱和谱夹", "选乐谱时可以点卡片。继续练习显示这首歌所在谱夹的封面。", `<h2>乐谱卡片</h2>${parts(`<div class="rm-shelf">${p.score("晚风里的歌", 1)}${p.score("清晨练声", 2)}</div>`, `<div class="rm-shelf">${p.score("归途", 3, true)}${p.score("山谷回声", 4, false)}</div>`)}<h2>继续练习</h2>${parts(p.resume(), p.resume("40", "雪落无声"))}`);

export const 封面 = () =>
  doc("封面", "48 张，每张都有方的和横的两种裁法，用的是同一张图。", themes.map(([t, list]) => `<h2>${t}</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,104px);gap:16px">${list.map(([id, n]) => `<div>${p.cover(id, n)}<small style="margin-top:4px">${n}</small></div>`).join("")}</div>`).join(""));

export const 练习页的栏 = () =>
  doc("练习页的栏", "底部的栏贴着屏幕边，所以没有圆角。节拍器和循环打开以后是黑底，可以点一下看。", `<h2>顶部和底部</h2><div class="parts"><div style="width:390px;max-width:100%">${p.practiceHead()}</div></div><div class="parts" style="margin-top:16px"><div style="width:390px;max-width:100%">${p.player()}</div></div>`);

export const 可以点的新建谱夹 = () => {
  const names = Object.fromEntries(themes.flatMap(([, list]) => list));
  let picked = "07", title = "", made = null;
  const box = node(`<div class="rm-phone"><div class="page"></div><div class="over"></div></div>`);
  const page = box.querySelector(".page"), over = box.querySelector(".over");
  const home = () => {
    page.innerHTML = `<header><h1>谱夹</h1>${p.round("share", "分享")}<button class="rm-round filled" data-go="form" aria-label="新建谱夹">${icon("add")}</button></header>${p.resume(made?.cover)}
${made ? `<h2>我的谱夹</h2><p>刚刚新建</p><div style="display:flex;gap:16px;align-items:center">${p.cover(made.cover, names[made.cover])}<span style="font:var(--rm-title)"></span></div>` : ""}
<h2>本机乐谱</h2><p>仅保存在此设备，清除浏览器数据后将丢失</p><div class="rm-shelf">${["晚风里的歌", "清晨练声", "归途", "山谷回声"].map((t, i) => p.score(t, i + 1)).join("")}</div>`;
    if (made) page.querySelector("h2 + p + div > span").textContent = made.title;
  };
  const form = () => {
    // The chosen cover comes first when it is not one of the usual eight.
    const eight = picks.includes(picked) ? picks : [picked, ...picks.slice(0, 7)];
    over.innerHTML = `<div class="rm-veil"></div><div class="rm-sheet"><div class="rm-sheet-head"><h2>新建谱夹</h2><button class="rm-round" data-go="shut" aria-label="关闭">${icon("close")}</button></div>
<div class="rm-label" style="padding-top:8px">谱夹名称</div><input class="rm-field" aria-label="谱夹名称" placeholder="例如：新春音乐会">
<div class="rm-label" style="padding-top:20px"><span>封面</span><button data-go="all">查看全部${icon("forward", 16)}</button></div>${p.coverGrid(eight.map((id) => [id, names[id]]), picked)}
<div style="height:24px;flex:none"></div><button class="rm-button" data-go="create" style="flex:none">创建谱夹</button></div>`;
    over.querySelector("input").value = title;
  };
  const all = () => {
    over.innerHTML = `<div class="rm-veil"></div><div class="rm-sheet"><div class="rm-sheet-head back"><button class="rm-round" data-go="form" aria-label="返回">${icon("back")}</button><h2>选择封面</h2></div><div class="scroll">${themes.map(([t, list]) => `<section><div class="rm-label">${t}</div>${p.coverGrid(list, picked)}</section>`).join("")}</div></div>`;
  };
  box.addEventListener("input", (e) => e.target.matches(".rm-field") && (title = e.target.value));
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-go], [data-cover]");
    if (!b) return;
    if (b.dataset.cover) {
      picked = b.dataset.cover;
      if (over.querySelector(".scroll")) return form();
      return over.querySelectorAll("[data-cover]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    }
    if (b.dataset.go === "form") form();
    if (b.dataset.go === "all") all();
    if (b.dataset.go === "shut") over.innerHTML = "";
    if (b.dataset.go === "create") {
      if (!title.trim()) return over.querySelector("input").focus();
      made = { title: title.trim(), cover: picked };
      over.innerHTML = "";
      title = "";
      picked = "07";
      home();
    }
  });
  home();
  return box;
};
