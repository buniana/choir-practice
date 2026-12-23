import { readFileSync, mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { build } from "esbuild";
const read = (name) => readFileSync("src/" + name, "utf8");
const portfolio = process.argv.includes("--portfolio");
const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = portfolio
  ? {}
  : process.env;
if (
  (url || key) &&
  (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) ||
    !/^sb_publishable_[\w-]+$/.test(key))
)
  throw Error("需要 Supabase 项目 URL 和 sb_publishable_ 开头的公开密钥");
const cloud = url
  ? 'import {createClient} from "@supabase/supabase-js";const db=createClient(' +
    JSON.stringify(url) +
    "," +
    JSON.stringify(key) +
    ",{auth:{flowType:'pkce',detectSessionInUrl:false}});" +
    `const cloudURL=${JSON.stringify(url)},cloudKey=${JSON.stringify(key)};` +
    read("sharing.js")
  : "const db=null;";
// The binder page owns its styles; the app borrows all but the page background.
const binderStyles = read("binders.html")
  .match(/<style>([\s\S]*?)<\/style>/)[1]
  .replace(/^body\{.*$/m, "");
const source = [
  read("language.js"),
  read("import.js"),
  read("musicxml.js"),
  read("sheets.js"),
  cloud,
  read("staff.js"),
  read("library.js"),
  read("versions.js"),
  read("folder.js"),
  read("home.js"),
  read("start.js").replace(
    "// INSERT_PLAYER",
    [read("notation.js"), read("player.js"), read("actions.js")].join("\n"),
  ),
].join("\n");
const { outputFiles } = await build({
  stdin: { contents: source, resolveDir: process.cwd() },
  bundle: true,
  write: false,
  format: "iife",
  target: "es2022",
  minify: !!url,
});
// Only Vercel serves this script, so other builds go without it.
const statistics =
  process.env.VERCEL && !portfolio
    ? `<script>${read("analytics.js")}</script><script defer src="/_vercel/insights/script.js"></script>`
    : "";
const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="合唱练习">
<link rel="apple-touch-icon" href="./choir.png"><link rel="manifest" href="./app.webmanifest">
<meta name="color-scheme" content="light dark"><meta name="referrer" content="no-referrer">
<title>合唱练习</title><style>${read("player.css") + read("home.css") + binderStyles}</style></head>
<body>${read("home.html") + read("folder.html") + read("player.html")}<script>${outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script>${statistics}</body></html>`;
mkdirSync("dist", { recursive: true });
if (portfolio) {
  const standalone = html
    .replace('lang="zh-CN"', 'lang="en"')
    .replace(
      '<link rel="apple-touch-icon" href="./choir.png"><link rel="manifest" href="./app.webmanifest">',
      "",
    );
  writeFileSync("dist/Choir-Practice-EN.html", standalone);
  console.log("English standalone demo");
  process.exit(0);
}
writeFileSync("dist/index.html", html);
console.log(url ? "已启用 Supabase" : "本机练习模式");
for (const file of ["app.webmanifest", "choir.png", "binders.html"])
  copyFileSync("src/" + file, "dist/" + file);
