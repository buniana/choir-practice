import { fixtures as f, home } from "./stage.js";
export default { title: "组件/首页" };
export const 顶部栏 = () => home(f.homeHeader);
export const 上传区 = () => home(`<section>${f.drop}</section>`);
export const 常见问题 = () => home(`<section>${f.faq}</section>`);
// Shown for under a second on each new visit; held still here.
export const 打开画面 = () =>
  home('<div class="opening" style="position:relative;inset:auto;height:600px;animation:none"><span></span></div>');
