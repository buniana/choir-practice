// Components the app no longer uses, kept to look back at. They carry their
// own styles, so changes to the app do not reach them.
import css from "./piano-room/room.css?raw";
import own from "./archive.css?raw";
import { fonts } from "./piano-room/fonts.js";
import { icon } from "./piano-room/icons.js";
import { fixtures as f, binder, screen } from "./stage.js";
import barCode from "./prototypes/loading-bar/loading.js?raw";
import barCss from "./prototypes/loading-bar/loading.css?raw";
import * as p from "./piano-room/parts.js";
const style = document.createElement("style");
style.textContent = fonts + css + own;
document.head.append(style);
export default { title: "归档", parameters: { controls: { disable: true }, a11y: { test: "off" } } };

function doc(title, note, html) {
  const box = document.createElement("div");
  box.className = "room old";
  box.innerHTML = `<div class="rm-doc"><h1>${title}</h1><p>${note}</p>${html}</div>`;
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button[aria-pressed]");
    if (!b) return;
    if (b.matches(".tool")) return b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
    const peers = [...b.parentElement.children];
    peers.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    b.parentElement.style.setProperty("--at", peers.indexOf(b));
  });
  return box;
}
const wide = (html) => `<div style="width:390px;max-width:100%;margin-bottom:16px">${html}</div>`;
const tick = `<svg class="rm-icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2L18.5 8"/></svg>`;
const nav = (at) =>
  `<nav class="old-nav" aria-label="主导航">${[["binder", "谱夹"], ["song", "全部乐谱"], ["history", "最近练习"]].map(([name, text], i) => `<button${i === at ? ' aria-current="page"' : ""}><i>${icon(i === at ? name + "On" : name)}</i>${text}</button>`).join("")}</nav>`;

export const 练习页 = () =>
  doc("练习页", "2026 年 12 月 25 日换掉。听法收进了底部，颜色从黄底深棕字换成浅绿底深绿字，打开的工具不再用黑色圆底。", `
<h2>顶部栏</h2>${wide(`<header class="rm-practice-head">${p.round("back", "返回")}<h1>晚风里的歌</h1>${p.round("share", "分享")}${p.voice()}</header>`)}
<h2>声部按钮</h2><div class="parts" style="gap:12px">${p.voice()}${p.voice("男高", "treble8")}${p.voice("男低", "bass")}</div>
<h2>听法切换</h2>${wide(p.segments())}
<h2>播放栏</h2>${wide(`<div class="old-player"><button>♩ = 88</button>${p.play()}<button class="tool" aria-label="节拍器" aria-pressed="true">${icon("metronome", 30)}</button><button class="tool" aria-label="循环" aria-pressed="false">${icon("loop", 30)}</button></div>`)}
<h2>正在唱的颜色</h2><div class="grid"><div><div class="swatch" style="background:#f9eed0"></div>正在唱的行<small>#F9EED0</small></div><div><div class="swatch" style="background:#8a4a22"></div>正在唱的字<small>#8A4A22</small></div><div><div class="swatch" style="background:#e6eddf"></div>正在唱的行<small>#E6EDDF，2026-12-29 换掉：想要更淡</small></div></div>`);

export const 首页 = () =>
  doc("首页", "2026 年 12 月 25 日换掉。导航改成浮在页面上，加号单独放在旁边，语言改成图标。", `
<h2>底部导航</h2>${[0, 1, 2].map((i) => wide(nav(i))).join("")}
<h2>顶部栏</h2>${wide(`<header class="old-head"><h1>谱夹</h1><button>EN</button>${p.round("add", "添加", "filled")}</header>`)}`);

export const 首页的分享 = () =>
  doc("首页的分享", "2026 年 12 月 25 日换掉。先点分享再选谱夹，多一步。现在每个谱夹的「⋯」里直接分享这个谱夹。", `
<h2>顶部栏</h2>${wide(`<header class="old-head"><h1>谱夹</h1>${p.round("share", "分享")}${p.round("language", "Switch to English")}</header>`)}
<h2>选择谱夹</h2><div class="framed" style="width:390px;max-width:100%"><div class="rm-sheet">${p.head("选择要分享的谱夹")}${["冬季音乐会", "日常练声"].map((t) => p.pageRow(t, "3 首", "forward").replace(/<i>.*?<\/i>/s, `<i>${icon("binder")}</i>`)).join("")}</div></div>`);

// Compared on 25 December 2026. The staff was chosen: only there can the tune be
// read, and the notes stay. From the bar they fly away again.
export const 下载画面的四种进度条 = () => screen("../prototypes/loading.html");
const bar = (print) => {
  const box = document.createElement("div"),
    look = document.createElement("style");
  look.textContent = barCss;
  box.append(look);
  new Function(barCode + ";return loadingScreen")()({
    into: box,
    picture: (name) => `./${name.startsWith("strip") ? "prototypes/loading-bar" : "app/loading"}/${name}.webp`,
    print,
  }).to(6, 92, "正在下载 晚风里的歌 · 1 / 6 首");
  return box;
};
export const 下载画面_进度条蹦出音符 = () => bar(false);
export const 下载画面_进度条蹦出音符_丝印 = () => bar(true);

// Only Google since 29 December 2026: without a domain and an email service of our
// own, nobody but the owner got the emails. Can come back with them.
const field = (label, type, value, extra = "", hint = "") =>
  `<div class="rm-label"><span>${label}</span>${extra}</div><input class="rm-field" type="${type}" aria-label="${label}" value="${value}" placeholder="${hint}"><div style="height:20px"></div>`;
const signSheet = (title, body, note = "", lines = "one") => `<div class="framed"><div class="rm-sheet">${p.head(title, note, lines)}${note ? "" : '<div style="height:8px"></div>'}${body}</div></div>`;
const steps = (list) => `<div class="parts" style="gap:24px">${list.map(([t, html]) => `<div class="step" style="width:390px;max-width:100%"><small style="display:block;margin-bottom:8px">${t}</small>${html}</div>`).join("")}</div>`;
export const 登录_邮箱链接 = () =>
  doc("登录，邮箱链接", "2026 年 12 月 29 日拿掉：没有自己的域名和发信服务，除了网站主人，别人收不到登录邮件。有了以后可以拿回来。", steps([
    ["1 点登录", signSheet("登录", `<div class="rm-stack">${p.button("用 Google 继续")}${p.button("用邮箱继续", "secondary")}</div>`, "登录后可以分享谱夹，并管理分享链接。")],
    ["2 用邮箱继续", signSheet("用邮箱登录", field("邮箱地址", "email", "lina@example.org") + p.button("发送登录邮件"))],
    ["3 查看邮件", signSheet("查看邮件", field("邮件里有验证码时，也可以直接输入", "text", "") + p.button("继续"), "已发送到 lina@example.org。请在这台设备上点邮件里的登录链接，再回到这里点「继续」。", "two")],
  ]));

export const 登录_邮箱和密码 = () => {
  const mail = field("邮箱", "email", "lina@example.org");
  const wrong = (text) => `<p style="margin:-8px 8px 16px;font:var(--rm-small);color:var(--rm-danger)">${text}</p>`;
  const sheet = signSheet;
  const stack = (...b) => `<div class="rm-stack">${b.join("")}</div>`;
  const forgot = "<button>忘记密码</button>";
  const list = [
    ["1 点登录", sheet("登录", stack(p.button("用 Google 继续"), p.button("用邮箱继续", "secondary")), "登录后可以分享谱夹，并管理分享链接。")],
    ["2 用邮箱继续", sheet("用邮箱登录", mail + field("密码", "password", "12345678", forgot) + stack(p.button("登录"), p.button("注册新账号", "secondary")))],
    ["3 注册新账号", sheet("注册新账号", mail + field("密码", "password", "", "<small style=\"color:var(--rm-muted)\">至少 8 位</small>") + stack(p.button("注册"), p.button("返回登录", "secondary")), "请确认邮箱无误，忘记密码时需要用它重设。")],
    ["4 密码错误", sheet("用邮箱登录", mail + field("密码", "password", "1234567", forgot) + wrong("邮箱或密码错误。") + stack(p.button("登录"), p.button("注册新账号", "secondary")))],
    ["5 忘记密码", sheet("重设密码", mail + p.button("发送邮件"), "重设密码的链接将发送到注册时的邮箱。")],
    ["6 点邮件里的链接以后", sheet("设置新密码", field("新密码", "password", "", "<small style=\"color:var(--rm-muted)\">至少 8 位</small>") + p.button("保存并登录"))],
  ];
  return doc("登录，邮箱和密码", "没有采用。2026 年 12 月 29 日决定先只用 Google：重设密码也要能发邮件。", steps(list));
};

export const 我的_没有登录 = () =>
  doc("我的，没有登录", "2026 年 12 月 29 日换掉：整页只有一句话和一个按钮，点了还要再点一次弹窗。现在直接是登录页，语言在右上角。", steps([
    ["1 我的", `<div class="framed" style="display:block;padding:16px;background:var(--rm-bg)">${p.round("back", "返回")}<h1 style="font:var(--rm-large);margin:8px 8px 4px">我的</h1><p style="margin:0 8px 16px;color:var(--rm-muted)">不登录也可以练习。<br>登录后可以分享，并在其他设备下载</p>${p.button("登录")}<h2 style="margin:24px 8px 8px">设置</h2>${p.row("language", "语言", "Switch to English")}</div>`],
    ["2 点登录", signSheet("登录", p.button("用 Google 继续"), "登录后可以分享谱夹，并管理分享链接。")],
  ]));
export const 我的_已登录 = () =>
  doc("我的，已登录", "2026 年 12 月 29 日换掉：退出登录和删除账号是整页最显眼的两行红字。现在收进「账号管理」，顶部换成和登录页一样的唱片。", steps([
    ["我的", `<div class="framed" style="display:block;padding:16px;background:var(--rm-bg)">${p.round("back", "返回")}<h1 style="font:var(--rm-large);margin:8px 8px 0">我的</h1><small style="display:block;margin:0 8px;color:var(--rm-muted)">lina@example.org</small><h2 style="margin:24px 8px 8px">正在分享</h2>${p.pageRow("归途", "仅这首乐谱 · 密码 7315", "forward")}<h2 style="margin:24px 8px 8px">设置</h2>${p.row("language", "语言", "Switch to English")}${p.row("signOut", "退出登录", "乐谱会保留在此设备", "danger")}${p.row("trash", "删除账号", "关闭所有分享，并删除已上传的乐谱", "danger")}</div>`],
  ]));
export const 登录页_琴房 = () =>
  doc("登录页，琴房", "没有采用。2026 年 12 月 29 日选了唱片：和标志、下载画面是一套，这张又和谱夹的封面太像。", p.welcome({ art: `<img class="photo" src="${p.coverUrl("piano")}" alt="">`, filled: "filled" }));

export const 分享弹窗 = () =>
  doc("分享弹窗", "2026 年 12 月 25 日换掉。分享单首时多出一步，现在直接设置密码。再次分享的弹窗改成和「分享谱夹」同一种，单首用乐谱自己的封面。", `
<div class="framed" style="width:390px;max-width:100%"><div class="rm-sheet">${p.head("分享乐谱", "晚风里的歌<br>仅分享这首乐谱。", "two")}<div class="rm-stack">${p.button("分享这首乐谱")}</div></div></div>`);

// Whole pages with pretend songs. The home page linked to them until 25 December
// 2026, but they had fallen behind the app and looked like the real thing.
export const 示例谱夹 = () => screen("sample-binders.html?lang=zh");
export const 示例谱夹_谱夹内 = () => screen("sample-binders.html?binder=0&lang=zh");
export const 示例谱夹_英文 = () => screen("sample-binders.html?lang=en");
export const 示例谱夹_列表和纸页切换 = () => binder(f.binderActions);
export const 示例谱夹_来源标签 = () => binder(f.sourceTabs);
export const 示例谱夹_纸页 = () => binder(f.paper);

export const 勾 = () => doc("勾", "2026 年 12 月 25 日换成圆转角。", `<div class="parts">${tick}</div>`);
