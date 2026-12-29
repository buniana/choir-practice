import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

test("访问统计不会带出分享编号、密码、登录信息或曲目", () => {
  const window = {};
  vm.runInNewContext(readFileSync("src/analytics.js", "utf8"), { window, URL });
  const [name, clean] = window.vaq[0],
    sent = (path) => clean({ type: "pageview", url: "https://choir.example" + path }).url;
  assert.equal(name, "beforeSend");
  const token = "0123456789abcdef0123456789abcdef";
  for (const [path, kind] of [
    [`/?s=${token}&lang=en#2468.5`, "/shared"],
    [`/?s=${token}#song=1b9d6bcd`, "/shared"],
    ["/?code=secret", "/"],
    ["/#id=abc&bar=3", "/"],
    ["/?lang=en", "/"],
  ])
    assert.equal(sent(path), "https://choir.example" + kind);
});
test("隐私政策是单独的网页，中英文互通，首页能点到，不加载统计", () => {
  const page = (name) => readFileSync(`dist/${name}.html`, "utf8");
  for (const [name, other, title] of [["privacy", "privacy-en", "隐私政策"], ["privacy-en", "privacy", "Privacy policy"]]) {
    const html = page(name);
    assert.ok(html.includes(`<h1>${title}</h1>`));
    assert.ok(html.includes(`href="./${other}.html"`));
    assert.ok(html.includes("mailto:"));
    assert.ok(!/undefined|_vercel/.test(html));
  }
  assert.ok(page("index").includes('href="./privacy.html"'));
});
