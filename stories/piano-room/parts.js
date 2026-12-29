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
export const welcome = ({ lang = "zh", look = "", art, filled = "", agreed = false, missed = false } = {}) => {
  const t = words[lang];
  return `<div class="rm-phone rm-welcome ${look}" style="margin:0"><div class="art"><div class="bar">${round("back", t[6], filled)}<span></span>${round("language", t[7], filled)}</div>${art || record(t)}</div><div class="panel">${art ? `<h1 style="padding-bottom:8px">${t[1]}</h1>` : ""}<p>${t[2]}</p><button class="rm-google" onclick="const a=this.closest('.panel').querySelector('.agree');a.classList.toggle('missed',!a.querySelector('input').checked)"><img src="${new URL("../../src/google.webp", import.meta.url)}" alt="">${t[3]}</button><button class="rm-button secondary">${t[4]}</button><div class="agree${missed ? " missed" : ""}"><label><input type="checkbox" aria-label="${t[8]}"${agreed ? " checked" : ""}${missed ? ' aria-invalid="true"' : ""} onchange="this.closest('.agree').classList.remove('missed')"><i>${icon("check", 14)}</i></label><span>${t[5]}</span></div></div></div>`;
};
