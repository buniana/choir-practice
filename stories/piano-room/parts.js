// The markup of each part, shared by the stories.
import { icon } from "./icons.js";
const scores = import.meta.glob("./scores/*.svg", { eager: true, query: "?url", import: "default" });
const covers = import.meta.glob("../../src/covers/*.webp", { eager: true, query: "?url", import: "default" });
export const coverUrl = (id) => covers[`../../src/covers/${id}.webp`];
export const button = (text, kind = "") => `<button class="rm-button ${kind}">${text}</button>`;
export const round = (name, label, kind = "") =>
  `<button class="rm-round ${kind}" aria-label="${label}">${icon(name)}</button>`;
export const play = (kind = "") =>
  `<button class="rm-play ${kind}" aria-label="播放">${icon("play", kind ? 20 : 30)}</button>`;
export const segments = (at = 1) =>
  `<div class="rm-switch" style="--at:${at}">${["听合唱", "突出我的", "只听我的"].map((t, i) => `<button aria-pressed="${i === at}">${t}</button>`).join("")}</div>`;
export const voice = (name = "女高", clef = "treble") =>
  `<button class="rm-voice ${clef}">${icon(clef, 26)}${name}${icon("expand", 16)}</button>`;
export const head = (title, note = "", lines = "one") =>
  `<div class="rm-sheet-head"><h2>${title}</h2>${round("close", "关闭")}</div>${note ? `<p class="rm-caption ${lines}">${note}</p>` : ""}`;
export const row = (name, title, note, kind = "") =>
  `<button class="rm-row ${kind}">${icon(name)}<span>${title}<small>${note}</small></span></button>`;
export const voiceRow = (name, clef, on) =>
  `<button class="rm-voice-row" aria-pressed="${on}">${icon(clef, 28)}<span>${name}</span><i class="tick">${icon("check", 22)}</i></button>`;
export const pageRow = (title, note, end = "more") =>
  `<button class="rm-page-row"><i>${icon("song")}</i><span><span>${title}<small>${note}</small></span>${icon(end, end === "more" ? 22 : 20)}</span></button>`;
export const code = (value = "") =>
  `<div class="rm-code"><input inputmode="numeric" maxlength="4" autocomplete="off" aria-label="4 位密码" value="${value}">${[0, 1, 2, 3].map((i) => `<i class="${i < value.length ? "filled" : i === value.length ? "next" : ""}">${value[i] ?? ""}</i>`).join("")}</div>`;
export const score = (title, n, picked) => {
  const body = `<i><img src="${scores[`./scores/${n}.svg`]}" alt=""></i><b>${title}</b><small>16 小节 · 4 个声部</small>`;
  return picked === undefined
    ? `<div class="rm-score">${body}<button class="more" aria-label="更多操作">${icon("more", 22)}</button></div>`
    : `<button class="rm-score" aria-pressed="${picked}">${body}<span class="tick">${icon("check", 18)}</span></button>`;
};
export const cover = (id, name = "") => `<img class="rm-cover" src="${coverUrl(id)}" alt="${name}">`;
export const coverGrid = (list, on) =>
  `<div class="rm-covers">${list.map(([id, name]) => `<button data-cover="${id}" aria-pressed="${id === on}" aria-label="${name}">${cover(id)}<span class="tick">${icon("check", 16)}</span></button>`).join("")}</div>`;
// The piano is shown from the top, so the lamp on it is not cut off.
export const resume = (id = "07", title = "晚风里的歌", note = "第 5 小节 · 女高声部") =>
  `<button class="rm-resume"><img src="${coverUrl(id)}" alt=""${id === "07" ? ' style="object-position:top"' : ""}><span><span><small>继续练习</small><b>${title}</b><small>${note}</small></span><span class="rm-play small">${icon("play", 20)}</span></span></button>`;
export const practiceHead = () =>
  `<header class="rm-practice-head">${round("back", "返回")}<h1>晚风里的歌</h1>${voice()}${round("share", "分享")}</header>`;
const tool = (name, text, on) =>
  `<button class="tool"${on === undefined ? "" : ` aria-pressed="${on}"`}><i>${icon(name, 30)}</i>${text}</button>`;
export const player = () =>
  `<div class="rm-player">${tool("hearMine", "突出我的")}<button class="tool"><i>♩ = 88</i>速度</button>${play()}${tool("metronomeTint", "节拍器", true)}${tool("loopTint", "循环", false)}</div>`;
export const binder = (id, title, note, at = "") =>
  `<div class="rm-binder"><button data-open="${at}">${cover(id)}<b>${title}</b><small>${note}</small></button><button class="more" aria-label="更多操作：${title}">${icon("more", 22)}</button></div>`;
export const nav = (at = 0) =>
  `<nav class="rm-nav" aria-label="主导航"><span>${[["binder", "谱夹"], ["song", "全部乐谱"], ["history", "最近练习"]].map(([name, text], i) => `<button data-tab="${i}" aria-label="${text}"${i === at ? ' aria-current="page"' : ""}>${icon(i === at ? name + "On" : name)}${i === at ? text : ""}</button>`).join("")}</span><button data-go="add" aria-label="添加">${icon("add", 26)}</button></nav>`;
// The sign-in page. The art is the record of the logo, as on the download page.
const print = (name, look = "") => `<img class="${look}" src="./app/loading/${name}.webp" alt="">`;
const words = {
  zh: ["欢迎来到", "合唱练习", "登录后可以分享，并在其他设备下载", "用 Google 继续", "以访客身份继续", "我已阅读并同意<a href=\"#\">《隐私政策》</a>", "返回", "Switch to English", "同意隐私政策"],
  en: ["Welcome to", "Choir Practice", "Sign in to share, and to download on other devices", "Continue with Google", "Continue as a guest", "I have read and agree to the <a href=\"#\">privacy policy</a>", "Back", "切换到中文", "Agree to the privacy policy"],
};
export const record = (t = words.zh) =>
  `<div class="record">${print("disc", "disc")}${print("pivot")}${print("arm")}</div><div class="hello"><span>${t[0]}</span><h1>${t[1]}</h1></div>`;
export const welcome = ({ lang = "zh", look = "", art, filled = "", agreed = false, missed = false, weChat = false } = {}) => {
  const t = words[lang];
  return `<div class="rm-phone rm-welcome ${look}" style="margin:0"><div class="art"><div class="bar">${round("back", t[6], filled)}<span></span>${round("language", t[7], filled)}</div>${art || record(t)}</div><div class="panel">${art ? `<h1 style="padding-bottom:8px">${t[1]}</h1>` : ""}<p>${weChat ? "微信内无法使用 Google 登录<br>请点右上角「⋯」，在浏览器中打开" : t[2]}</p>${weChat ? button(t[4]) : `<button class="rm-google" onclick="const a=this.closest('.panel').querySelector('.agree');a.classList.toggle('missed',!a.querySelector('input').checked)"><img src="${new URL("../../src/google.webp", import.meta.url)}" alt="">${t[3]}</button><button class="rm-button secondary">${t[4]}</button><div class="agree${missed ? " missed" : ""}"><label><input type="checkbox" aria-label="${t[8]}"${agreed ? " checked" : ""}${missed ? ' aria-invalid="true"' : ""} onchange="this.closest('.agree').classList.remove('missed')"><i>${icon("check", 14)}</i></label><span>${t[5]}</span></div>`}</div></div>`;
};
// 我的: one line for each thing, and what is rarely needed one step further in.
export const line = (name, title, value = "") =>
  `<button class="rm-line">${icon(name)}<span>${title}</span>${value ? `<small>${value}</small>` : ""}${icon("forward", 20)}</button>`;
const out = [["23", "冬季音乐会", "整个谱夹 · 密码 2468"], ["13", "日常练声", "整个谱夹 · 密码 7315"], ["20", "春季专场", "整个谱夹 · 密码 0926"]];
const mail = "lina@example.org";
const settings = `<h2>设置</h2>${line("language", "语言", "中文")}${line("account", "账号管理")}`;
const others = `<h2>其他</h2>${line("support", "问题反馈")}${line("lock", "隐私政策")}`;
const nothing = `<div class="rm-none"><b>暂无分享</b>${button("选择谱夹")}</div>`;
export const mePlain = (shared = true) =>
  `<div class="rm-phone rm-me" style="margin:0"><div class="page"><div class="bar">${round("back", "返回")}<span></span></div><header><h1>我的</h1></header><div class="rm-who"><i>${print("disc")}</i><div><b>${mail}</b><small>已使用 Google 登录</small></div></div><h2>正在分享</h2>${shared ? `<div class="rm-shared">${out.map(([id, name, note]) => `<button>${cover(id)}<b>${name}</b><small>${note.split(" · ")[1]}</small></button>`).join("")}</div>` : nothing}${settings}${others}</div></div>`;
// Four ways to say that nothing is shared yet. The row was picked on 29 December 2026.
const mini = (id) => `<img src="${coverUrl(id)}" alt="">`;
export const empties = {
  row: `<button class="rm-page-row rm-start"><i>${icon("add")}</i><span><span>选择谱夹<small>暂无分享</small></span>${icon("forward", 20)}</span></button>`,
  covers: `<p class="rm-hint">暂无分享，点一个谱夹开始</p><div class="rm-shared">${out.map(([id, name], i) => `<button>${cover(id)}<b>${name}</b><small>${[6, 3, 4][i]} 首</small></button>`).join("")}</div>`,
  side: `<div class="rm-side"><div><b>暂无分享</b><button>选择谱夹</button></div>${mini("07")}</div>`,
  stack: `<div class="rm-fan"><div>${mini("13")}${mini("23")}${mini("20")}</div><p>暂无分享</p><button>选择谱夹</button></div>`,
};
export const meSage = (shared = true, empty = empties.row) =>
  `<div class="rm-phone rm-me sage" style="margin:0"><div class="art"><div class="bar">${round("back", "返回")}<span></span></div><div class="record">${print("disc", "disc")}${print("pivot")}${print("arm")}</div><h1>我的</h1><small>${mail}</small></div><div class="panel"><h2>正在分享</h2>${shared ? out.slice(0, 2).map(([id, name, note]) => pageRow(name, note, "forward").replace(/<i>.*?<\/i>/s, `<img src="${coverUrl(id)}" alt="" style="width:44px;height:44px;border-radius:var(--rm-r-tile)">`)).join("") : empty}${settings}${others}</div></div>`;
export const meAccount = `<div class="rm-sheet">${head("账号管理", mail + "<br>已使用 Google 登录", "two")}${row("trash", "删除账号", "关闭所有分享，并删除已上传的乐谱", "danger")}${row("signOut", "退出登录", "乐谱会保留在此设备", "danger")}</div>`;
// Deleting the account asks twice. Three looks for the second time.
const lost = `<ul class="rm-lost"><li>${icon("link")}<span>1 个分享链接立即失效</span></li><li>${icon("song")}<span>9 首已上传的乐谱永久删除</span></li><li>${icon("account")}<span>账号和邮箱永久删除</span></li></ul>`;
export const deleteFirst = `<div class="rm-sheet">${head("删除账号？", "正在分享的 1 个链接将立即失效，团员无法再打开。<br>邮箱和已上传的乐谱将从服务器删除，无法恢复。此设备上的乐谱会保留。", "two")}<div class="rm-stack">${button("继续")}${button("取消", "secondary")}</div></div>`;
export const deleteAgain = {
  button: `<div class="rm-sheet">${head("确定永久删除？", "此操作无法撤销，也无法找回。")}${lost}<div class="rm-stack">${button("永久删除账号", "erase")}${button("取消", "secondary")}</div></div>`,
  calm: `<div class="rm-sheet calm">${head("确定永久删除？", "此操作无法撤销，也无法找回。")}${lost}<div class="rm-stack">${button("永久删除账号", "erase")}${button("取消", "secondary")}</div></div>`,
  sheet: `<div class="rm-sheet alarm">${head("确定永久删除？", "此操作无法撤销，也无法找回。")}${lost}<div class="rm-stack">${button("永久删除账号", "erase")}${button("取消", "secondary")}</div></div>`,
  hold: `<div class="rm-sheet">${head("确定永久删除？", "此操作无法撤销，也无法找回。")}${lost}<div class="rm-stack"><button class="rm-button hold" data-text="按住 2 秒，永久删除"><span>按住 2 秒，永久删除</span></button>${button("取消", "secondary")}</div></div>`,
};
export const pickBinder = `<div class="rm-sheet">${head("选择谱夹", "选择要分享给团员的谱夹。")}${[["23", "冬季音乐会", "6 首"], ["13", "日常练声", "3 首"]].map(([id, name, note]) => pageRow(name, note, "forward").replace(/<i>.*?<\/i>/s, `<img src="${coverUrl(id)}" alt="" style="width:44px;height:44px;border-radius:var(--rm-r-tile)">`)).join("")}</div>`;
// A form instead of an email: works inside WeChat, and nobody's address is public.
const shot = (n) => `<span class="rm-shot"><img src="${Object.values(scores)[n]}" alt=""><button aria-label="移除截图">${icon("close", 14)}</button></span>`;
export const feedbackForm = (text = "", shots = 0, from = "") =>
  `<div class="rm-sheet">${head("问题反馈")}<div style="height:4px"></div><textarea class="rm-field rm-text" aria-label="问题或建议" placeholder="请描述遇到的问题或建议">${text}</textarea><div class="rm-label" style="padding-top:16px"><span>截图（选填，最多 3 张）</span></div><div class="rm-shots">${Array.from({ length: shots }, (_, n) => shot(n)).join("")}${shots < 3 ? `<button class="rm-add" aria-label="添加截图">${icon("add")}</button>` : ""}</div>${from ? "" : `<div class="rm-label" style="padding-top:16px"><span>联系方式（选填）</span></div><input class="rm-field" aria-label="联系方式" placeholder="邮箱或微信号，方便回复">`}<p style="margin:12px 8px 16px;font:var(--rm-small);color:var(--rm-muted)">${from ? `需要时会通过 ${from} 联系你<br>` : ""}会附上设备类型、浏览器和窗口大小</p>${text ? button("发送") : button("发送").replace("<button", '<button disabled style="opacity:.35"')}</div>`;
export const feedbackSent = `<div class="rm-sheet">${head("已收到反馈", "谢谢，我们会尽快查看。")}${button("完成")}</div>`;
export const feedbackInbox = `<div class="rm-phone rm-me" style="margin:0;height:844px"><div class="page"><div class="bar">${round("back", "返回")}<span></span></div><header><h1>收到的反馈</h1></header>${[["循环时节拍器会停", "今天 14:20 · iPhone Safari · 2 张截图"], ["希望可以调整歌词大小", "昨天 · 微信"], ["第 12 小节的音不对", "12 月 27 日 · iPad Safari · 1 张截图"]].map(([a, b]) => pageRow(a, b, "forward").replace(/<svg class="rm-icon"[^]*?<\/svg>/, icon("support"))).join("")}</div></div>`;
const tell = `<div class="bar"><span></span>${round("support", "问题反馈")}</div>`;
export const guestCode = `<div class="rm-phone rm-guest" style="margin:0"><div class="page">${tell}<div class="ask">${cover("23")}<h1>冬季音乐会</h1><p>6 首乐谱 · 请输入密码</p>${code("24")}${button("打开")}<p style="margin-top:20px">没有密码？请联系分享者。</p></div></div></div>`;
export const guestList = `<div class="rm-phone rm-guest" style="margin:0"><div class="page">${tell}<div class="top">${cover("23")}<div><h1>冬季音乐会</h1><small>6 首 · 仅供查看和练习</small></div></div>${["晚风里的歌", "清晨练声", "归途", "山谷回声", "星河渡口", "雪落无声"].map((t) => pageRow(t, "16 小节 · 4 个声部", "forward")).join("")}</div></div>`;
// 我的 in the navigation once signed in, agreed on 29 December 2026.
export const navMe = (at = 0) =>
  `<nav class="rm-nav four" aria-label="主导航"><span>${[["binder", "谱夹"], ["song", "全部乐谱"], ["history", "最近练习"], ["account", "我的"]].map(([name, text], i) => `<button data-tab="${i}" aria-label="${text}"${i === at ? ' aria-current="page"' : ""}>${icon(i !== at ? name : name === "account" ? "accountOn" : name + "On")}${i === at ? `<b>${text}</b>` : ""}</button>`).join("")}</span><button class="add" aria-label="添加">${icon("add", 26)}</button></nav>`;
