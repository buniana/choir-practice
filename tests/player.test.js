import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { JSDOM } from "jsdom";
const html = fs.readFileSync("dist/index.html", "utf8");
function page(hash = "#id=demo") {
  const { window: w } = new JSDOM(html, {
    url: "https://example.org/" + hash,
    runScripts: "dangerously",
    beforeParse(w) {
      w.TextDecoder = TextDecoder;
    },
  });
  return { w, q: (s) => w.document.querySelector(s) };
}
test("四声部、速度、节拍器和本机读谱入口", () => {
  const { q, w } = page();
  assert.equal(q(".name").textContent, "晚风里的歌");
  assert.ok(q("svg [data-at]"));
  q(".part").click();
  q(".choices button:nth-child(3)").click();
  assert.equal(q(".part span").textContent, "男高声部");
  q(".speed").click();
  q(".plus").click();
  assert.equal(q(".bpm").value, "89");
  q(".restore").click();
  assert.equal(q(".bpm").value, "88");
  q(".done").click();
  q(".metro").click();
  assert.equal(q(".metro").getAttribute("aria-pressed"), "true");
  assert.equal(q(".play").getAttribute("aria-label"), "播放");
  q(".library").click();
  assert.match(q(".choices").textContent, /打开本机乐谱/);
  w.close();
});
test("链接还原循环、速度和页码，不覆盖个人声部", () => {
  const { w, q } = page("#id=demo&bar=10&end=12&bpm=102");
  assert.match(q(".editLoop").textContent, /10–12/);
  assert.match(q(".speed").textContent, /102/);
  assert.match(q(".jump span").textContent, /2 \/ 2/);
  q(".share").click();
  assert.match(q(".choices").textContent, /复制练习链接/);
  w.close();
});
test("曲目不一致时请用户导入，不能在错误的谱子上套用循环", () => {
  const { w, q } = page("#id=other&bar=3&end=6");
  assert.match(q(".choices").textContent, /同一|相同/);
  assert.equal(q(".editLoop").hidden, true);
  w.close();
});
const { DOMParser } = new JSDOM("").window;
const read = new Function(
  "DOMParser",
  fs.readFileSync("src/import.js", "utf8") + ";return readScore",
)(DOMParser);
test("本机读取单旋律 SATB，拒绝错误节拍和损坏的文件", async () => {
  const staff =
    "<Staff><Measure><voice><Rest><durationType>measure</durationType></Rest></voice></Measure></Staff>";
  const xml = "<museScore><Score>" + staff.repeat(4) + "</Score></museScore>";
  const file = (x) => new File([x], "test.mscx");
  assert.equal((await read(file(xml))).parts.length, 4);
  await assert.rejects(
    read(
      file(
        xml.replace(
          "<voice>",
          "<voice><TimeSig><sigN>3</sigN><sigD>4</sigD></TimeSig>",
        ),
      ),
    ),
    /4\/4/,
  );
  await assert.rejects(read(new File(["bad"], "test.mscz")), /压缩/);
});
test("上传首页可直接试听，练习链接跳过上传页", () => {
  const { w, q } = page("");
  assert.equal(q("#desk").hidden, false);
  assert.equal(q("#ch-phone").hidden, true);
  q(".example").click();
  assert.equal(q("#desk").hidden, true);
  assert.ok(q(".live svg"));
  w.close();
});
test("首页问答允许快速反向切换、独立展开和收起", () => {
  const { w, q } = page("");
  const buttons = w.document.querySelectorAll(".faq button");
  assert.equal(buttons.length, 2);
  for (const b of buttons) {
    const panel = w.document.getElementById(b.getAttribute("aria-controls"));
    assert.ok(panel.hasAttribute("inert"));
    b.click();
    b.click();
    b.click();
    assert.equal(b.getAttribute("aria-expanded"), "true");
    assert.ok(!panel.hasAttribute("inert"));
  }
  buttons[0].click();
  assert.ok(q("#answer-formats").hasAttribute("inert"));
  assert.ok(!q("#answer-sharing").hasAttribute("inert"));
  w.close();
});
test("主屏幕启动进入首页，调速操作占满实际按钮高度", () => {
  const { w, q } = page("#id=demo");
  assert.equal(q('meta[name="apple-mobile-web-app-capable"]').content, "yes");
  const manifest = JSON.parse(fs.readFileSync("dist/app.webmanifest", "utf8"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "./");
  assert.ok(fs.existsSync("dist/" + manifest.icons[0].src));
  q(".speed").click();
  assert.equal(w.getComputedStyle(q(".tempo-actions")).gap, "14px");
  assert.equal(
    w.getComputedStyle(q(".tempo-actions")).gridTemplateColumns,
    "minmax(0px, 1fr)",
  );
  for (const name of [".restore", ".done"])
    assert.equal(w.getComputedStyle(q(name)).minHeight, "50px");
  q(".done").click();
  assert.equal(q(".cover").hidden, true);
  w.close();
});
test("复制成功时只显示居中提示，连点不追加文字，关闭后清除", async () => {
  const { w, q } = page();
  let value = "";
  Object.defineProperty(w.navigator, "clipboard", {
    value: {
      writeText: async (t) => {
        value = t;
      },
    },
  });
  q(".share").click();
  const copy = q(".choices .primary"),
    before = q(".choices").textContent;
  await copy.onclick();
  await copy.onclick();
  assert.ok(value.includes("#id=demo"));
  assert.equal(q(".choices").textContent, before);
  assert.equal(q(".copy-toast.visible span").textContent, "已复制");
  q(".sheet button").click();
  assert.equal(q(".copy-toast.visible"), null);
  w.close();
});
test("剪贴板不可用时可手动复制且不误报成功", async () => {
  const { w, q } = page();
  q(".share").click();
  const copy = q(".choices .primary");
  await copy.onclick();
  await copy.onclick();
  assert.equal(q(".copy-toast.visible"), null);
  assert.equal(w.document.querySelectorAll(".copy-fallback").length, 1);
  assert.match(q(".copy-fallback").value, /#id=demo/);
  w.close();
});
