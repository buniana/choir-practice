import player from "../src/player.css?raw";
import home from "../src/home.css?raw";
import stage from "./stage.css?raw";
import binders from "../src/binders.html?raw";
// Loaded as plain text: the bundler would otherwise rewrite light-dark().
// The binder page keeps its styles inline, so they are read from the page.
const style = document.createElement("style");
style.textContent = [
  player,
  home,
  binders.match(/<style>([\s\S]*?)<\/style>/)[1],
  stage,
].join("\n");
document.head.append(style);
const preview = {
  globalTypes: {
    theme: {
      description: "浅色 / 深色",
      toolbar: {
        title: "主题",
        icon: "mirror",
        dynamicTitle: true,
        items: [
          { value: "light", title: "浅色" },
          { value: "dark", title: "深色" },
        ],
      },
    },
  },
  initialGlobals: { theme: "light" },
  parameters: {
    layout: "fullscreen",
    controls: { expanded: true },
  },
  decorators: [
    (story, { globals }) => {
      document.documentElement.style.colorScheme = globals.theme;
      return story();
    },
  ],
};
export default preview;
