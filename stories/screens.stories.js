import { screen } from "./stage.js";
// The built app itself, so every tap, swipe and sound works here.
export default { title: "完整页面", parameters: { controls: { disable: true }, a11y: { test: "off" } } };
export const 首页 = () => screen("index.html");
export const 练习页 = () => screen("index.html?lang=zh#id=demo");
export const 谱夹首页 = () => screen("binders.html?lang=zh");
export const 谱夹内 = () => screen("binders.html?binder=0&lang=zh");
export const 练习页_英文 = () => screen("index.html?lang=en#id=demo");
export const 谱夹首页_英文 = () => screen("binders.html?lang=en");
