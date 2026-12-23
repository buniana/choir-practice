import { screen } from "./stage.js";
// Clickable drafts with pretend sign-in and links. Not part of the app.
export default { title: "原型", parameters: { controls: { disable: true }, a11y: { test: "off" } } };
export const 分享流程 = () => screen("../prototypes/share-flow.html");
