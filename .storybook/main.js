export default {
  framework: "@storybook/html-vite",
  // Listed one by one: this is also the order in the sidebar.
  stories: ["piano-room", "prototypes", "foundations", "player", "binders", "loading", "home", "screens", "archive"].map(
    (name) => `../stories/${name}.stories.js`,
  ),
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y"],
  // The built app, so the screen stories run the real pages.
  staticDirs: [
    { from: "../dist", to: "/app" },
    { from: "../dist/covers", to: "/covers" },
    { from: "../stories/generated/prototypes", to: "/prototypes" },
    { from: "../node_modules/@fontsource-variable/noto-sans-sc/files", to: "/fonts/chinese" },
    { from: "../node_modules/@fontsource-variable/instrument-sans/files", to: "/fonts/latin" },
  ],
  core: { disableTelemetry: true },
};
