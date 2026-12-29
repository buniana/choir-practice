import { readFileSync, mkdirSync, writeFileSync, copyFileSync, cpSync, rmSync, readdirSync } from "node:fs";
import { build } from "esbuild";
import { policy, policyDate } from "../src/privacy.js";
const read = (name) => readFileSync("src/" + name, "utf8");
const line = (d, size) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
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
    `const cloudURL=${JSON.stringify(url)},cloudKey=${JSON.stringify(key)},policyDate=${JSON.stringify(policyDate)};` +
    [read("loading.js"), read("sharing.js"), read("feedback.js"), read("sync.js")].join("\n")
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
  read("nav.js"),
  read("shelves.js"),
  read("home.js"),
  read("start.js").replace(
    "// INSERT_PLAYER",
    [read("notation.js"), read("player.js"), read("tools.js"), read("actions.js")].join("\n"),
  ),
].join("\n");
// The binder cover is inlined once, so the single-file demo has it too.
const piano = `:root{--piano:url(data:image/webp;base64,${readFileSync("src/covers/piano.webp", "base64")})}`;
const logo = `:root{--logo:url(data:image/webp;base64,${readFileSync("src/logo.webp", "base64")})}`;
const { outputFiles, metafile } = await build({
  stdin: { contents: source, resolveDir: process.cwd() },
  bundle: true,
  write: false,
  format: "iife",
  target: "es2022",
  minify: !!url,
  metafile: true,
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
<link rel="icon" href="./choir.png"><link rel="apple-touch-icon" href="./choir.png"><link rel="manifest" href="./app.webmanifest">
<meta name="color-scheme" content="light"><meta name="referrer" content="no-referrer">
<title>合唱练习</title><link rel="stylesheet" href="./fonts/room.css"><style>${piano + logo + read("player.css") + read("home.css") + read("loading.css") + binderStyles + read("welcome.css") + read("feedback.css")}</style></head>
<body>${read("home.html") + read("folder.html") + read("player.html")}<script>${outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script>${statistics}</body></html>`;
mkdirSync("dist", { recursive: true });
if (portfolio) {
  const standalone = html
    .replace('lang="zh-CN"', 'lang="en"')
    .replace(
      '<link rel="icon" href="./choir.png"><link rel="apple-touch-icon" href="./choir.png"><link rel="manifest" href="./app.webmanifest">',
      "",
    )
    .replace('<link rel="stylesheet" href="./fonts/room.css">', "");
  writeFileSync("dist/Choir-Practice-EN.html", standalone);
  console.log("English standalone demo");
  process.exit(0);
}
writeFileSync("dist/index.html", html);
console.log(url ? "已启用 Supabase" : "本机练习模式");
// Hosted by us, not Google Fonts, which is slow or blocked in China. Each file is
// a slice of the characters, so a page only loads the ones it shows. Both fonts
// get the same ascent and descent, so text sits in the middle of a button.
mkdirSync("dist/fonts", { recursive: true });
let faces = "";
for (const [name, family] of [["Room Chinese", "noto-sans-sc"], ["Room Latin", "instrument-sans"]]) {
  const from = `node_modules/@fontsource-variable/${family}/`;
  faces += readFileSync(from + "index.css", "utf8")
    .replace(/\/\*[^]*?\*\//g, "")
    .replace(/font-family:[^;]+;/g, `font-family:"${name}";ascent-override:96.5%;descent-override:23.5%;line-gap-override:0%;`)
    .replaceAll("./files/", "./");
  for (const file of new Set(faces.match(new RegExp(family + "[\\w-]+\\.woff2", "g"))))
    copyFileSync(from + "files/" + file, "dist/fonts/" + file);
}
writeFileSync("dist/fonts/room.css", faces.replace(/\n\s*/g, ""));
// The fonts and the bundled packages ask that their licenses travel with them.
const packages = new Set(["@fontsource-variable/noto-sans-sc", "@fontsource-variable/instrument-sans"]);
for (const file of Object.keys(metafile.inputs)) {
  const [, name] = /.*node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(file) || [];
  if (name) packages.add(name);
}
writeFileSync(
  "dist/licenses.txt",
  [...packages]
    .map((name) => {
      const at = "node_modules/" + name + "/",
        file = readdirSync(at).find((f) => /^licen[cs]e/i.test(f));
      return `${name}\n\n${file ? readFileSync(at + file, "utf8").trim() : "License: " + JSON.parse(readFileSync(at + "package.json", "utf8")).license}\n`;
    })
    .join("\n" + "-".repeat(72) + "\n\n"),
);
rmSync("dist/covers", { recursive: true, force: true });
cpSync("src/covers", "dist/covers", { recursive: true });
cpSync("src/loading", "dist/loading", { recursive: true });
// A page of its own, with nothing to load first: Google asks for its address.
const tokens = binderStyles.match(/:root\{[^}]*\}/)[0];
for (const [name, lang, title, back, other, otherName] of [
  ["privacy", "zh", "隐私政策 · 合唱练习", "返回", "privacy-en", "Switch to English"],
  ["privacy-en", "en", "Privacy policy · Choir Practice", "Back", "privacy", "切换到中文"],
])
  writeFileSync(
    `dist/${name}.html`,
    `<!doctype html><html lang="${lang === "zh" ? "zh-CN" : lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="color-scheme" content="light"><meta name="referrer" content="no-referrer"><link rel="icon" href="./choir.png"><title>${title}</title><link rel="stylesheet" href="./fonts/room.css"><style>${tokens + read("privacy.css")}</style></head>
<body><main><nav><a class="back" href="./" aria-label="${back}">${line("M15 5l-6.1 6.1q-.9.9 0 1.8L15 19", 24)}</a><a href="./${other}.html" class="lang" aria-label="${otherName}">${line("M2.8 6.3h9.4M7.5 3.9v2.4M10.3 6.3q-1.3 4.9-6.9 7.5M4.9 6.3q1.3 4.3 5.2 6.3M11.9 20.3l4.5-10 4.5 10M13.4 17h6", 26)}</a></nav>${policy[lang]}</main>
<script>document.querySelector(".lang").onclick=(e)=>{e.preventDefault();location.replace(e.currentTarget.href)};document.querySelector(".back").onclick=(e)=>{if(history.length>1){e.preventDefault();history.back()}}</script></body></html>`,
  );
for (const file of ["app.webmanifest", "choir.png", "google.webp"])
  copyFileSync("src/" + file, "dist/" + file);
// The sample binders are only in Storybook now. Old addresses lead home.
writeFileSync(
  "dist/binders.html",
  '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=./"><title>合唱练习</title><a href="./">合唱练习</a>\n',
);
