import { doc } from "./stage.js";
import page from "../src/binders.html?raw";
import { icon, icons } from "./piano-room/icons.js";
export default { title: "基础", parameters: { controls: { disable: true } } };
// Read from the app itself, so this page cannot drift from it.
const value = (name) => page.match(new RegExp(`--rm-${name}:([^;]+);`))[1];
const roles = [
  ["背景", "bg", "页面和弹窗"],
  ["卡片", "card", "次要按钮、切换的底、声部按钮、歌的小方块"],
  ["封面底", "cover", "乐谱卡片"],
  ["纸", "paper", "乐谱、输入框、密码格"],
  ["主色", "sage", "练习页里打开的工具"],
  ["主色浅", "sage-light", "继续练习"],
  ["主色更浅", "sage-pale", "底部导航选中、已复制"],
  ["正在唱的行", "singing", "正在唱的行、循环的范围"],
  ["正在唱的字", "singing-ink", "音符、歌词、小节"],
  ["文字", "ink", "文字、图标、黑色按钮、选中"],
  ["次要文字", "muted", "说明"],
  ["分隔线", "line", "列表"],
  ["边框", "edge", "输入框、密码格"],
  ["删除", "danger", "关闭、删除、错误"],
];
export const 颜色 = () =>
  doc(`<h1>颜色</h1><p>颜色只放在底上，按钮和选中都是黑色。正在唱的地方用浅绿底深绿字，练习页的工具打开以后里面填主色。深色模式还没有设计，现在只有浅色。</p>
<table><tr><th>角色</th><th>色值</th><th>变量名</th></tr>${roles.map(([r, name, use]) => `<tr><td><b>${r}</b><br><small>${use}</small></td><td><span class="sb-swatch" style="background:var(--rm-${name})"></span><code>${value(name)}</code></td><td><code>--rm-${name}</code></td></tr>`).join("")}</table>`);
const type = [
  ["大标题", 36, 46, 300, "谱夹"],
  ["弹窗标题", 24, 34, 300, "分享乐谱"],
  ["卡片标题、曲名", 22, 30, 300, "晚风里的歌"],
  ["小标题", 18, 26, 500, "本机乐谱"],
  ["按钮", 17, 24, 500, "复制链接和密码"],
  ["列表", 17, 25, 400, "女高声部"],
  ["正文", 15, 23, 400, "团员输入密码后即可打开这 2 首乐谱。"],
  ["说明", 13, 19, 400, "第 5 小节 · 女高声部"],
];
export const 文字 = () =>
  doc(`<h1>文字</h1><p>中文是思源黑体，英文和数字是 Instrument Sans，字体文件放在我们自己的网站上。输入框至少 16px，避免 iPhone 点进去时自动放大。</p><table>${type.map(([n, s, l, w, t]) => `<tr><td>${n}<br><code>${s} / ${l} · ${w}</code></td><td style="font-size:${s}px;line-height:${l}px;font-weight:${w}">${t}</td></tr>`).join("")}</table>`);
export const 图标 = () =>
  doc(`<h1>图标</h1><p>24 × 24，线宽 1.5，圆角，线条只用黑色。圆的是按钮，方的是内容。插画是谱夹，音符是歌。</p><div class="sb-row">${Object.entries(icons).map(([k, [n]]) => `<div style="width:88px;text-align:center"><div style="display:grid;place-items:center;height:44px">${icon(k, 28)}</div><small>${n}</small></div>`).join("")}</div>`);
export const 圆角和尺寸 = () =>
  doc(`<h1>圆角和尺寸</h1><h2>圆角</h2><div class="sb-row">${[["28px", "大卡片、弹窗"], ["20px", "乐谱卡片、封面、正在唱的行"], ["18px", "输入框、密码格"], ["12px", "歌的小方块"], ["8px", "纸"], ["999px", "按钮"]].map(([r, u]) => `<div style="text-align:center;width:104px"><div class="sb-box" style="margin:auto;border-radius:${r}">${r}</div><small>${u}</small></div>`).join("")}</div>
<h2>间距</h2><p>只用 4、8、12、16、20、24、32。页面左右留白 16，弹窗离屏幕边 12。</p>
<h2>可点区域</h2><p>手机上所有能点的东西至少 44px 高。主按钮 54，输入框 44，播放按钮 72。看起来更小的按钮，会用透明边补足 44px。</p>
<h2>分段切换</h2><p>高 42，选中块是黑底浅色字，会滑过去。</p>
<h2>页面</h2><p>内容最宽 520px，首页最宽 1050px。</p>`);
const moves = [
  ["--spring", "cubic-bezier(0.23, 1.25, 0.36, 1)", "320ms", "分段控件的滑块、按钮松手回弹"],
  ["--ease", "cubic-bezier(0.22, 1, 0.32, 1)", "210ms", "提示出现、翻页气泡"],
  ["--glide", "cubic-bezier(0.22, 0.75, 0.18, 1)", "190ms", "底色变化"],
];
export const 动效 = () =>
  doc(`<h1>动效</h1><p>鼠标放到灰条上，或用 Tab 选中它，可以看曲线。按下时按钮缩到 94%，播放按钮缩到 89%。系统开了「减弱动态效果」时，动画会关掉。</p>${moves.map(([n, c, d, u]) => `<h2><code>${n}</code></h2><p>${u} · ${d}</p><div class="sb-track" tabindex="0" role="img" aria-label="${n} 演示"><div class="sb-move" style="transition:transform ${d} ${c}"></div></div>`).join("")}
<h2>练习页和首页里会动的</h2><table><tr><th>地方</th><th>怎么动</th><th>多久</th></tr>${[
  ["听法", "旁边两个人退到中间那个人后面，或者再站出来", "340ms"],
  ["节拍器", "针跟着拍子摆，每响一下正好到一边。停下就回到原位", "一拍"],
  ["循环", "两个箭头顺着自己的线跑半圈。打开时一次，播放时每 4.5 秒一次", "900ms"],
  ["选好声部", "谱号飞到右上角，落成小圆点，再向左打开，名字一个字一个字出来", "约 1 秒"],
  ["换声部", "谱线不动，新的音符从左到右落下来", "约 0.7 秒"],
  ["下载乐谱", "唱片一直转，指挥棒走到哪里，那里就落下一个音符。网络中断时，唱针抬起，唱片停下", "每个音符 300ms"],
  ["没勾隐私政策就登录", "那一行变红，左右抖两下，每点一次都抖", "400ms"],
  ["「我的」里的唱片", "平时停着，唱针抬起。按一下，唱针落下，唱片转起来；再按一下停在原处", "手机 9 秒一圈，电脑 24 秒"],
  ["底部导航", "绿底先伸到要去的那一格，尾巴再跟上。整条先变长，最后才变短", "460ms"],
].map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</table>`);
