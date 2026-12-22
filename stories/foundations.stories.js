import { doc } from "./stage.js";
export default { title: "基础", parameters: { controls: { disable: true } } };
const roles = [
  ["底色", "页面和弹窗", ["--paper", "#fff", "#1c1c1d"], ["--bg", "#fff", "#1c1c1d"], ["--paper", "#fff", "#1b1b1c"]],
  ["文字", "正文，也用作主按钮的底色", ["--ink", "#191919", "#f5f5f5"], ["--ink", "#1b1c1c", "#fafafa"], ["--ink", "#191a19", "#f5f5f6"]],
  ["次要文字", "说明、未选中的标签", ["--hint", "#696969", "#b7b7b8"], ["--muted", "#686d6b", "#babfbd"], ["--sub", "#646866", "#b4bab8"]],
  ["浅灰底", "普通按钮、分段控件", ["--soft", "#f3f3f3", "#313132"], ["直接写色值", "#f4f5f4", "#303030"], ["--soft", "#f3f4f3", "#2e3030"]],
  ["线", "分隔线和输入框边", ["--edge", "#e5e5e5", "#424243"], ["--line", "#cdd5d1", "#49554f"], ["--line", "#e9ebe9", "#383b39"]],
  ["强调绿", "当前音符、选中状态", ["--mark", "#216852", "#98ddc2"], ["--green", "#216852", "#99dfc1"], ["--green", "#1d6953", "#9adfc4"]],
  ["浅绿底", "选中项的底色", ["--tone", "#e3ede9", "#314a43"], ["--pale", "#e5efea", "#28493e"], ["--mint", "#e5f0eb", "#254539"]],
];
const cell = ([name, light, dark]) =>
  `<td><span class="sb-swatch" style="background:light-dark(${light},${dark})"></span><code>${name}<br>${light} / ${dark}</code></td>`;
export const 颜色 = () =>
  doc(`<h1>颜色</h1><p>黑白灰为主，绿色只表示「现在」和「选中」。主按钮用黑底白字。每格写的是浅色 / 深色，切换上方工具栏的主题可以看深色。</p>
<table><tr><th>角色</th><th>练习页</th><th>首页</th><th>谱夹</th></tr>${roles.map(([r, use, ...c]) => `<tr><td><b>${r}</b><br><small>${use}</small></td>${c.map(cell).join("")}</tr>`).join("")}</table>
<h2>谱夹专用</h2><div class="sb-row">${[["Winter", "#245849"], ["Showtime", "#b9593e"], ["Warm up", "#e8d9bc"], ["Spring", "#465a80"], ["谱纸", "#fffcf4"], ["谱纸墨色", "#302d27"]].map(([n, c]) => `<div><span class="sb-swatch" style="background:${c}"></span>${n} <code>${c}</code></div>`).join("")}</div>`);
const type = [
  ["首页大标题", "clamp(27px, 4vw, 37px)", 650, "准备一份合唱练习"],
  ["页面标题", "26px", 660, "冬季音乐会"],
  ["曲名", "18px", 600, "晚风里的歌"],
  ["小标题", "17px", 610, "我管理的谱夹"],
  ["弹窗标题、主按钮", "16px", 600, "选择声部"],
  ["列表项", "15px", 570, "清晨练声"],
  ["正文、按钮", "14px", 500, "突出我的"],
  ["标签切换", "13px", 550, "听合唱"],
  ["辅助说明", "12px", 400, "第 3 小节 · 女高声部"],
];
export const 文字 = () =>
  doc(`<h1>文字</h1><p>用系统字体，中文是苹方。谱夹封面和纸页的标题用 Georgia。输入框至少 16px，避免 iPhone 点进去时自动放大。</p><table>${type.map(([n, s, w, t]) => `<tr><td>${n}<br><code>${s} · ${w}</code></td><td style="font-size:${s};font-weight:${w};line-height:1.3">${t}</td></tr>`).join("")}</table>`);
export const 圆角和尺寸 = () =>
  doc(`<h1>圆角和尺寸</h1><h2>圆角</h2><div class="sb-row">${[["12px", "输入框"], ["14px", "气泡、谱行"], ["24px", "弹窗、上传区"], ["999px", "按钮、标签"]].map(([r, u]) => `<div style="text-align:center"><div class="sb-box" style="border-radius:${r}">${r}</div><small>${u}</small></div>`).join("")}</div>
<h2>可点区域</h2><p>手机上所有能点的东西至少 44px 高。弹窗里的主按钮是 50px，播放按钮是 58px。看起来更小的按钮，会用透明边补足 44px。例外是「听合唱 / 突出我的 / 只听我的」，按钮高 36px。</p>
<h2>页面</h2><p>内容最宽 520px，左右留白 18 到 20px。首页最宽 1050px。</p>`);
const moves = [
  ["--spring", "cubic-bezier(0.23, 1.25, 0.36, 1)", "320ms", "分段控件的滑块、按钮松手回弹"],
  ["--ease", "cubic-bezier(0.22, 1, 0.32, 1)", "210ms", "提示出现、翻页气泡"],
  ["--glide", "cubic-bezier(0.22, 0.75, 0.18, 1)", "190ms", "底色变化"],
];
export const 动效 = () =>
  doc(`<h1>动效</h1><p>鼠标放到灰条上，或用 Tab 选中它，可以看曲线。按下时按钮缩到 94%，播放按钮缩到 89%。系统开了「减弱动态效果」时，动画会关掉。</p>${moves.map(([n, c, d, u]) => `<h2><code>${n}</code></h2><p>${u} · ${d}</p><div class="sb-track" tabindex="0" role="img" aria-label="${n} 演示"><div class="sb-move" style="transition:transform ${d} ${c}"></div></div>`).join("")}`);
export const 待统一 = () =>
  doc(`<h1>待统一</h1><p>这些是整理时发现的不一致，目前只记录，没有改动产品。</p><table><tr><th>地方</th><th>现在</th><th>建议</th></tr>${[
    ["颜色名字", "同一种绿色有 <code>--mark</code>、<code>--green</code> 两个名字，次要文字有三个", "三处共用一套名字和色值，以练习页为准"],
    ["主按钮", "分享和改名里有绿色主按钮和黑色主按钮，谱夹里是黑色", "统一成黑底白字，绿色只表示状态"],
    ["分段控件", "练习页一种，谱夹右上角和来源标签另一种", "保留一种样子，分大小两档"],
    ["弹窗圆角", "练习页 24px，谱夹 26px", "统一 24px"],
    ["分隔线", "首页的线比另外两处深", "普通线用浅的，上传区虚线保留深的"],
    ["字重", "500 到 660 之间用了十来种", "收成 500、600、650 三档"],
    ["字号", "12 到 19px 之间几乎每个像素都有", "收成 12、14、16、18、26"],
    ["复制后的提示", "练习页在弹窗上方弹出黑色提示，谱夹把按钮文字改成「已复制」", "都用黑色提示"],
    ["按下反馈", "练习页缩到 94%，谱夹缩到 96.5%", "统一 94%"],
    ["试听方式按钮", "高 36px，低于 44px", "视觉不变，用透明区域补到 44px"],
  ].map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</table>`);
