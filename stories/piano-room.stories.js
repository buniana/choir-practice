// The draft of the design system. The look is in the app; several binders, the
// bottom bar and the cover picker started here.
import css from "./piano-room/room.css?raw";
import { fonts } from "./piano-room/fonts.js";
import { icon, icons } from "./piano-room/icons.js";
import { picks, themes } from "../src/covers.js";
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
  doc("琴房", "颜色、字体、按钮和页面已经用到网站里，见「基础」和「完整页面」。「别人分享的谱夹」还是原型。数值和 Figma 里「新设计系统（琴房）」一致。", `
<h2>为什么换掉原来的</h2>
<table><tr><th>地方</th><th>原来</th><th>琴房</th></tr>${[
  ["颜色", "黑白灰，绿色表示播放和选中", "米白和鼠尾草绿。颜色只放在底上，选中用黑色，正在唱的用浅绿底深绿字"],
  ["字体", "系统字体", "中文思源黑体，英文和数字 Instrument Sans。标题细，按钮中等"],
  ["圆角", "12、14、24", "大卡片和弹窗 28，小卡片 20，密码格 18，歌的小方块 12，按钮全圆"],
  ["间距", "没有统一", "只用 4、8、12、16、20、24、32"],
  ["图标", "几套线条混用", "一套 1.5 的圆角线条，声部用谱号"],
  ["谱夹封面", "纯色书本", "48 张插画，新建时选"],
].map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</table>
<h2>没有变的</h2><p>主按钮还是黑底浅色字，一个弹窗还是一个主按钮，最多再加一个次要按钮。</p>
<h2>还没有设计的</h2><p>深色模式、英文界面和 iPad。</p>`);

const colours = [
  ["背景", "bg", "页面和弹窗"], ["卡片", "card", "次要按钮、切换的底"], ["封面底", "cover", "乐谱卡片"], ["纸", "paper", "乐谱、输入框"],
  ["主色", "sage", "鼠尾草绿"], ["主色浅", "sage-light", "继续练习"], ["主色更浅", "sage-pale", "底部导航选中、已复制"],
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
  doc("图标", "24 × 24，线宽 1.5，圆角，线条只用黑色，深色底上用浅色。练习页的工具打开以后，里面填主色。", `<h2>全部图标</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(96px,1fr))">${Object.entries(icons).map(([k, [n]]) => `<div>${icon(k, 32)}<small>${n}</small></div>`).join("")}</div>`);

export const 按钮和切换 = () =>
  doc("按钮和切换", "主按钮和次要按钮高 54。切换可以点，黑色块会滑过去。声部按钮的谱号有宽有窄，空隙都是 8。", `
<h2>按钮</h2>${parts(`<div class="rm-stack">${p.button("复制链接和密码")}${p.button("管理分享", "secondary")}</div>`, `<div style="display:flex;gap:16px;align-items:center">${p.play()}${p.play("small")}${p.round("share", "分享")}${p.round("add", "添加", "filled")}</div>`)}
<h2>切换</h2>${parts(p.segments())}
<h2>声部</h2><div class="parts" style="gap:12px">${p.voice()}${p.voice("男高", "treble8")}${p.voice("男低", "bass")}</div>
<h2>已复制</h2><span class="rm-toast-note">${icon("check", 18)}已复制</span>`);

export const 弹窗和列表 = () =>
  doc("弹窗和列表", "弹窗里的列表用单独的图标，对齐第一行字。歌的列表用方块和音符，分隔线从文字开始。圆的是按钮，方的是内容。", `<h2>弹窗</h2>${parts(
    `<div class="framed"><div class="rm-sheet">${p.head("管理分享")}${p.row("link", "复制链接和密码", "正在分享：晚风里的歌 等 2 首")}${p.row("lock", "更改密码", "当前密码：1357")}${p.row("preview", "预览", "查看团员看到的页面")}${p.row("close", "关闭分享", "链接将立即失效", "danger")}</div></div>`,
    `<div class="framed"><div class="rm-sheet">${p.head("选择你的声部")}${p.voiceRow("女高声部", "treble", true)}${p.voiceRow("女低声部", "treble", false)}${p.voiceRow("男高声部", "treble8", false)}${p.voiceRow("男低声部", "bass", false)}</div></div>`,
    `<div class="framed"><div class="rm-sheet">${p.head("登录后开启分享", "登录后可以管理这个谱夹和它的分享链接。团员不用登录，只需要密码。", "two")}<div class="rm-stack">${p.button("用 Google 继续")}</div></div></div>`)}
<h2>页面上的列表</h2>${parts(["晚风里的歌", "清晨练声", "归途"].map((t) => p.pageRow(t, "16 小节 · 4 个声部")).join(""))}`);

export const 输入 = () =>
  doc("输入", "密码格可以直接打字试试，只收数字。输入框高 44。", `<h2>密码</h2>${parts(`<div class="framed"><div class="rm-sheet">${p.head("设置密码", "团员输入密码后即可打开这 2 首乐谱。")}<div class="rm-label">4 位密码</div>${p.code()}<div style="height:16px"></div>${p.button("随机生成")}</div></div>`, p.code("13"))}<h2>输入框</h2>${parts(`<input class="rm-field" aria-label="谱夹名称" value="新春音乐会">`)}`);

export const 乐谱和谱夹 = () =>
  doc("乐谱和谱夹", "选乐谱时可以点卡片。继续练习显示这首歌所在谱夹的封面。", `<h2>乐谱卡片</h2>${parts(`<div class="rm-shelf">${p.score("晚风里的歌", 1)}${p.score("清晨练声", 2)}</div>`, `<div class="rm-shelf">${p.score("归途", 3, true)}${p.score("山谷回声", 4, false)}</div>`)}<h2>继续练习</h2>${parts(p.resume(), p.resume("40", "雪落无声"))}`);

export const 封面 = () =>
  doc("封面", "48 张，每张都有方的和横的两种裁法，用的是同一张图。", themes.map(([t, , list]) => `<h2>${t}</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,104px);gap:16px">${list.map(([id, n]) => `<div>${p.cover(id, n)}<small style="margin-top:4px">${n}</small></div>`).join("")}</div>`).join(""));

export const 练习页的栏 = () =>
  doc("练习页的栏", "线条一直是黑色，打开以后里面填主色，字也变黑变粗。节拍器和循环可以点一下看。会动的在「组件/练习页」。", `<h2>顶部和底部</h2><div class="parts"><div style="width:390px;max-width:100%">${p.practiceHead()}</div></div><div class="parts" style="margin-top:16px"><div style="width:390px;max-width:100%">${p.player()}</div></div>`);

export const 底部导航 = () =>
  doc("底部导航", "浮在页面上，只有选中的写名字，所以不只靠颜色。加号单独放在旁边。会动的在「组件/谱夹」。", `<h2>三个标签</h2><div class="parts">${[0, 1, 2].map((i) => `<div style="width:390px;max-width:100%">${p.nav(i)}</div>`).join("")}</div>`);

// Signing out sat under one link's settings, though it is about the whole
// account. The first way in is in the app now.
export const 个人界面 = () => {
  const phone = (html, foot) => `<div class="rm-phone" style="margin:0"><div class="page">${html}</div><div class="foot">${foot}</div></div>`;
  const head = (text, ...tools) => `<header><h1>${text}</h1>${tools.join("")}</header>`;
  const me = p.round("account", "我的");
  const four = (at) =>
    `<nav class="rm-nav" aria-label="主导航"><span>${[["binder", "谱夹"], ["song", "全部乐谱"], ["history", "最近练习"], ["account", "我的"]].map(([name, text], i) => `<button data-tab="${i}" aria-label="${text}"${i === at ? ' aria-current="page"' : ""}>${icon(i === at && i < 3 ? name + "On" : name)}${i === at ? text : ""}</button>`).join("")}</span><button aria-label="添加">${icon("add", 26)}</button></nav>`;
  const home = (tools) => `${head("谱夹", ...tools)}${p.resume("23", "晚风里的歌", "冬季音乐会 · 第 5 小节")}<h2>我管理的谱夹</h2><div class="rm-binders">${p.binder("23", "冬季音乐会", "6 首 · 分享中")}${p.binder("13", "日常练声", "3 首")}</div>`;
  const shares = `<h2>正在分享</h2>${p.pageRow("冬季音乐会", "整个谱夹 · 密码 2468", "forward").replace(/<i>.*?<\/i>/s, `<img src="${p.coverUrl("23")}" alt="" style="width:44px;height:44px;border-radius:var(--rm-r-tile)">`)}${p.pageRow("归途", "仅这首乐谱 · 密码 1357", "forward")}`;
  const settings = (out) => `<h2>设置</h2>${p.row("language", "语言", "Switch to English")}${out ? p.row("signOut", "退出登录", "乐谱会保留在此设备", "danger") + p.row("trash", "删除账号", "关闭所有分享，并删除已上传的乐谱", "danger") : ""}`;
  const mail = `<small style="display:block;margin:-8px 4px 0;color:var(--rm-muted)">lina@example.org</small>`;
  const back = `<div class="bar">${p.round("back", "返回")}<span></span></div>`;
  const signIn = `<p style="margin:0 4px 16px;color:var(--rm-muted)">不登录也可以练习。<br>登录后可以分享，并在其他设备下载</p>${p.button("登录")}`;
  const set = (list) => `<div class="parts" style="gap:24px">${list.map(([t, html]) => `<div style="width:390px;max-width:100%"><small>${t}</small>${html}</div>`).join("")}</div>`;
  return doc("个人界面", "退出登录现在放在某个链接的「管理分享」里，但它管的是整个账号。这里把账号、正在分享的链接和语言放到一起。比较过两种入口，2026 年 12 月 25 日选了方案一，已经用到网站里。", `
<h2>方案一：右上角（已采用）</h2>${set([["首页：人像图标代替语言图标", phone(home([me]), p.nav(0))], ["我的", phone(back + head("我的") + mail + shares + settings(true), "")], ["未登录", phone(back + head("我的") + signIn + settings(false), "")]])}
<h2>方案二：底部第四个（未采用）</h2>${set([["首页：语言图标不变", phone(home([p.round("language", "Switch to English")]), four(0))], ["我的", phone(head("我的") + mail + shares + settings(true), four(3))]])}`);
};

// Waiting for approval, 29 December 2026: a page of its own instead of 我的 with
// next to nothing on it. The sheet cannot hold a picture and the way past it.
export const 登录页 = () => {
  const look = `<style>
.rm-welcome{height:844px;background:var(--rm-sage)}
.rm-welcome .art{position:relative;flex:1;min-height:0;overflow:hidden}
.rm-welcome .rm-round.filled{background:var(--rm-bg)}
.rm-welcome .art>.bar{gap:8px;position:absolute;inset:12px 10px auto;margin:0;z-index:1}
.rm-welcome .art>.photo{width:100%;height:calc(100% + 28px);object-fit:cover}
.rm-welcome .hello{position:absolute;left:24px;bottom:56px;z-index:1}
.rm-welcome .hello span{font:var(--rm-body)}
.rm-welcome h1{font:var(--rm-large);letter-spacing:-.02em}
.rm-welcome .record{position:absolute;width:360px;aspect-ratio:1;right:-24px;top:64px}
.rm-welcome .record img{position:absolute;inset:0;width:100%;height:100%}
.rm-welcome .record .disc{inset:auto;left:3.516%;top:8.984%;width:85.94%;height:85.94%;animation:rm-turn 9s linear infinite}
@keyframes rm-turn{to{transform:rotate(1turn)}}
@media(prefers-reduced-motion:reduce){.rm-welcome .record .disc{animation:none}}
.rm-welcome .panel{position:relative;display:flex;flex-direction:column;padding:32px 24px 24px;border-radius:28px 28px 0 0;background:var(--rm-bg);margin-top:-28px;z-index:1}
.rm-welcome .panel h1{padding-bottom:8px}
.rm-welcome .panel p{margin:0 0 24px;color:var(--rm-muted)}
.rm-welcome .guest{height:54px;margin-top:4px;text-align:center;font:var(--rm-body);color:var(--rm-muted)}
</style>`;
  const bar = (side, kind = "") =>
    `<div class="bar">${p.round("back", "返回", kind)}${side === "right" ? "<span></span>" : ""}${p.round("language", "Switch to English", kind)}</div>`;
  const panel = (title) =>
    `<div class="panel">${title}<p>登录后可以分享，并在其他设备下载</p>${p.button("用 Google 继续")}<button class="guest">以访客身份继续</button></div>`;
  const part = (name, look = "") => `<img class="${look}" src="./app/loading/${name}.webp" alt="">`;
  const phone = (art, title = "", side = "left", kind = "") => `<div class="rm-phone rm-welcome" style="margin:0"><div class="art">${bar(side, kind)}${art}</div>${panel(title)}</div>`;
  const record = `<div class="record">${part("disc", "disc")}${part("pivot")}${part("arm")}</div><div class="hello"><span>欢迎来到</span><h1>合唱练习</h1></div>`;
  return doc("登录页", "没有登录时点右上角的人像，直接到这一页。不再多点一次「登录」，也不再出弹窗。", look + `<div class="parts" style="gap:24px">${[
    ["方案一：唱片，语言在左上角", phone(record)],
    ["方案一：唱片，语言在右上角", phone(record, "", "right")],
    ["方案二：琴房", phone(`<img class="photo" src="${p.coverUrl("piano")}" alt="">`, "<h1>合唱练习</h1>", "left", "filled")],
  ].map(([t, html]) => `<div class="step" style="width:390px;max-width:100%"><small style="display:block;margin-bottom:8px">${t}</small>${html}</div>`).join("")}</div>`);
};

// Several binders, as first agreed. The app has its own now.
export const 可以点的谱夹 = () => {
  const names = Object.fromEntries(themes.flatMap(([, , list]) => list));
  const songs = ["晚风里的歌", "清晨练声", "归途", "山谷回声", "星河渡口", "雪落无声"];
  const binders = [
    { title: "冬季音乐会", cover: "23", songs, note: "分享中 · 需要密码" },
    { title: "日常练声", cover: "13", songs: songs.slice(1, 4), note: "仅自己可见" },
    { title: "音乐剧选段", cover: "29", songs: songs.slice(0, 2), from: "Mia" },
    { title: "春季专场", cover: "20", songs: songs.slice(2), from: "Alex" },
  ];
  let picked = "07", title = "", tab = 0, source = 0;
  const box = node(`<div class="rm-phone"><div class="page"></div><div class="foot"></div><div class="over"></div></div>`);
  const page = box.querySelector(".page"), foot = box.querySelector(".foot"), over = box.querySelector(".over");
  const safe = (text) => Object.assign(document.createElement("i"), { textContent: text }).innerHTML;
  const head = (text) => `<header><h1>${text}</h1>${p.round("account", "我的")}</header>`;
  const show = (html) => {
    page.innerHTML = html;
    page.scrollTop = 0;
    foot.innerHTML = p.nav(tab);
    over.innerHTML = "";
  };
  const shelf = (shared) =>
    `<div class="rm-binders">${binders.map((b, i) => (!b.from === !shared ? p.binder(b.cover, safe(b.title), `${b.songs.length} 首${b.from ? ` · 来自 ${b.from}` : b.note.startsWith("分享中") ? " · 分享中" : ""}`, i) : "")).join("")}</div>`;
  const home = () => {
    if (tab === 0)
      show(`${head("谱夹")}${p.resume("23", "晚风里的歌", "冬季音乐会 · 第 5 小节")}<h2>我管理的谱夹</h2>${shelf(false)}<h2>别人分享的谱夹</h2>${shelf(true)}`);
    if (tab === 1) {
      const where = {};
      binders.forEach((b) => !b.from === (source === 0) && b.songs.forEach((t) => (where[t] ??= []).push(safe(b.title))));
      show(`${head("全部乐谱")}<div class="rm-switch" style="--at:${source};margin-bottom:12px">${["我管理的", "别人分享的", "本机乐谱"].map((t, i) => `<button data-source="${i}" aria-pressed="${i === source}">${t}</button>`).join("")}</div>${source === 2 ? '<p class="none">还没有本机乐谱</p>' : Object.entries(where).map(([t, w]) => p.pageRow(t, w.join("、"))).join("")}`);
    }
    if (tab === 2)
      show(`${head("最近练习")}<h2>今天</h2>${p.pageRow("晚风里的歌", "冬季音乐会 · 第 5 小节")}${p.pageRow("归途", "春季专场 · 第 12 小节")}<h2>昨天</h2>${p.pageRow("清晨练声", "日常练声 · 第 1 小节")}`);
  };
  const open = (b) => {
    const tools = b.from ? "" : `${b.songs.length ? p.round("share", "分享") : ""}${p.round("more", "更多操作")}`;
    show(`<div class="bar"><button class="rm-round" data-go="home" aria-label="返回">${icon("back")}</button><span></span>${tools}</div>
<div class="inside">${p.cover(b.cover, names[b.cover])}<div><h1>${safe(b.title)}</h1><small>${b.songs.length} 首</small><small>${b.from ? `来自 ${b.from} · 仅供查看和练习` : b.note}</small></div></div>
${b.songs.length ? b.songs.map((t) => p.pageRow(t, "16 小节 · 4 个声部")).join("") : `<p class="none">谱夹里还没有乐谱</p>${p.button("添加乐谱")}`}`);
  };
  const sheet = (html) => (over.innerHTML = `<div class="rm-veil"></div><div class="rm-sheet">${html}</div>`);
  const top = (text) => `<div class="rm-sheet-head"><h2>${text}</h2><button class="rm-round" data-go="shut" aria-label="关闭">${icon("close")}</button></div>`;
  const add = () =>
    sheet(top("添加") + p.row("binder", "新建谱夹", "把一场演出的乐谱放在一起").replace("<button", '<button data-go="new"') + p.row("song", "导入乐谱", "选择 MuseScore 或 MusicXML 文件"));
  const form = () => {
    // The chosen cover comes first when it is not one of the usual eight.
    const eight = picks.includes(picked) ? picks : [picked, ...picks.slice(0, 7)];
    sheet(`${top("新建谱夹")}<div class="rm-label" style="padding-top:8px">谱夹名称</div><input class="rm-field" aria-label="谱夹名称" placeholder="例如：新春音乐会">
<div class="rm-label" style="padding-top:20px"><span>封面</span><button data-go="all">查看全部${icon("forward", 16)}</button></div>${p.coverGrid(eight.map((id) => [id, names[id]]), picked)}
<div style="height:24px;flex:none"></div><button class="rm-button" data-go="create" style="flex:none">创建谱夹</button>`);
    over.querySelector("input").value = title;
  };
  const all = () =>
    sheet(`<div class="rm-sheet-head back"><button class="rm-round" data-go="form" aria-label="返回">${icon("back")}</button><h2>选择封面</h2></div><div class="scroll">${themes.map(([t, , list]) => `<section><div class="rm-label">${t}</div>${p.coverGrid(list, picked)}</section>`).join("")}</div>`);
  const create = () => {
    if (!title.trim()) return over.querySelector("input").focus();
    const made = { title: title.trim(), cover: picked, songs: [], note: "仅自己可见" };
    binders.splice(binders.findIndex((b) => b.from), 0, made);
    tab = 0;
    open(made);
  };
  const go = { add, form, all, create, home, shut: () => (over.innerHTML = ""), new: () => ((title = ""), (picked = "07"), form()) };
  box.addEventListener("input", (e) => e.target.matches(".rm-field") && (title = e.target.value));
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-go], [data-cover], [data-open], [data-tab], [data-source]");
    if (!b) return;
    const d = b.dataset;
    if (d.go) go[d.go]();
    else if (d.open) open(binders[d.open]);
    else if (d.tab) (tab = +d.tab), home();
    else if (d.source) (source = +d.source), home();
    else if (over.querySelector(".scroll")) (picked = d.cover), form();
    else (picked = d.cover), over.querySelectorAll("[data-cover]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  });
  home();
  return box;
};
