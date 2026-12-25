import { fixtures as f, player, playerSheet } from "./stage.js";
export default { title: "组件/练习页" };
const toast = (text) =>
  `<div class="sheet-toast visible" role="status"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.3 12.1l2.9 2.9q1.5 1.5 3 0L18.7 7.5"/></svg><span></span></div>`.replace("<span></span>", `<span>${text}</span>`);
export const 顶部栏 = () => player(f.header);
export const 播放控件 = () => player(f.controls);
export const 播放控件_打开 = () => player(f.controlsOn);
export const 听法 = () =>
  player(`<div class="controls" style="grid-template-columns:repeat(3,1fr)">${f.hearing.join("")}</div>`);
export const 听法菜单 = () =>
  player(`<div style="height:180px"></div>${f.controls.replace(/(class="hears"[^>]*) hidden=""/, "$1")}`);
export const 一行谱 = () => player(`<div style="height:130px">${f.notes}</div>`);
export const 位置和回到播放处 = {
  args: { bar: 12 },
  argTypes: { bar: { name: "第几小节", control: { type: "number", min: 1 } } },
  render: ({ bar }) =>
    player(`<div class="line jump"><span>第 3 / 4 页</span><button class="back">回到第 ${Number(bar)} 小节</button></div>`),
};
export const 循环选择 = () =>
  player(`<div class="player selecting">${f.loopEditor.replace(" hidden", "").replace(" disabled", "").replace("选择小节", "12–18 小节")}</div>`);
export const 弹窗_选声部 = () => playerSheet(f.voiceSheet);
export const 弹窗_改名列表 = () => playerSheet(f.renameList);
export const 弹窗_改名输入 = () => playerSheet(f.renameForm);
export const 弹窗_速度 = () => playerSheet(f.speedSheet);
export const 弹窗_分享 = () => playerSheet(f.shareSheet);
export const 弹窗_我的乐谱 = () => playerSheet(f.librarySheet);
export const 提示 = {
  args: { text: "已复制" },
  argTypes: { text: { name: "文字" } },
  render: ({ text }) => {
    const box = playerSheet(f.shareSheet, toast(""));
    box.querySelector(".sheet-toast span").textContent = text;
    return box;
  },
};
