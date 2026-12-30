import player from "../src/player.css?raw";
import home from "../src/home.css?raw";
import feedback from "../src/feedback.css?raw";
import stage from "./stage.css?raw";
import binders from "../src/binders.html?raw";
import { fonts } from "../stories/piano-room/fonts.js";
import piano from "../src/covers/piano.webp";
import logo from "../src/logo.webp";
// Loaded as plain text: the bundler would otherwise rewrite light-dark().
// The binder page keeps its styles inline, so they are read from the page.
const style = document.createElement("style");
style.textContent = [
  fonts,
  `:root{--piano:url(${piano});--logo:url(${logo})}`,
  player,
  home,
  binders.match(/<style>([\s\S]*?)<\/style>/)[1],
  feedback,
  stage,
].join("\n");
document.head.append(style);
const preview = {
  parameters: {
    layout: "fullscreen",
    controls: { expanded: true },
  },
};
export default preview;
