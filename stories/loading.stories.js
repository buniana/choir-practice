import css from "../src/loading.css?raw";
import code from "../src/loading.js?raw";
// The same code as the app. Only the progress is pretended.
const loadingScreen = new Function(code + ";return loadingScreen")();
const style = document.createElement("style");
style.textContent = css;
export default { title: "组件/下载画面", parameters: { controls: { disable: true } } };
const songs = ["晚风里的歌", "清晨练声", "归途", "山谷回声", "星河渡口", "雪落无声"];
const wait = (s) => new Promise((resolve) => setTimeout(resolve, s * 1000));
function stage(run, options) {
  const box = document.createElement("div");
  box.append(style);
  const screen = loadingScreen({ into: box, picture: (name) => `./app/loading/${name}.webp`, ...options });
  run(screen);
  return box;
}
async function download(screen, until = songs.length) {
  screen.to(0, 6, "正在查找你的乐谱");
  await wait(1.2);
  for (let i = 0; i < until; i++) {
    screen.to(6 + (86 * i) / 6, 6 + (86 * (i + 1)) / 6, `正在下载 ${songs[i]} · ${i + 1} / 6 首`);
    await wait(0.9);
  }
}
const whole = async (screen) => {
  await download(screen);
  await screen.finish("下载完成 · 共 6 首", "正在整理谱夹");
};
export const 下载中 = () => stage(whole, { tune: "usual" });
export const 圣诞节_平安夜 = () => stage(whole, { tune: "carol" });
export const 下载中断 = () =>
  stage(async (screen) => {
    await download(screen, 3);
    await screen.stop("下载中断，网络连接失败，请稍后重试", ["重试", "稍后下载"]);
    await whole(screen);
  }, { tune: "usual" });
