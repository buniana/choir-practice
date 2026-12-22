export default {
  framework: "@storybook/html-vite",
  // Listed one by one: this is also the order in the sidebar.
  stories: ["foundations", "player", "binders", "home", "screens"].map(
    (name) => `../stories/${name}.stories.js`,
  ),
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y"],
  // The built app, so the screen stories run the real pages.
  staticDirs: [{ from: "../dist", to: "/app" }],
  core: { disableTelemetry: true },
};
