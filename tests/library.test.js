import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { JSDOM } from "jsdom";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
const html = fs.readFileSync("dist/index.html", "utf8");
const score = (pitch) =>
  `<score-partwise><part-list><score-part id="P1"><part-name>Soprano</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes><note><pitch><step>${pitch}</step><octave>4</octave></pitch><duration>4</duration><type>whole</type><lyric number="1"><text>la</text></lyric></note></measure></part></score-partwise>`;
const wait = async (check) => {
  for (let i = 0; i < 200; i++) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.fail("等待超时");
};
async function page(indexedDB, hash = "") {
  const { window: w } = new JSDOM(html, {
    url: "https://example.org/" + hash,
    runScripts: "dangerously",
    beforeParse(w) {
      w.TextDecoder = TextDecoder;
      w.indexedDB = indexedDB;
    },
  });
  const q = (s) => w.document.querySelector(s);
  await wait(() => !q("#desk").hidden || !q("#songfoliopreview").hidden || !q("#ch-phone").hidden);
  const choose = (selector, files) => {
    const input = q(selector);
    Object.defineProperty(input, "files", {
      configurable: true,
      value: files.map(([name, text]) => ({
        name,
        size: text.length,
        text: async () => text,
        arrayBuffer: async () => new TextEncoder().encode(text).buffer,
      })),
    });
    input.onchange();
  };
  return { w, q, choose };
}
const titles = (w) =>
  [...w.document.querySelectorAll("#songfoliopreview .content .listitem b")].map((b) => b.textContent);
test("导入多首后首页就是谱夹，坏文件单独说明，重新打开后还在，可以改名和删除", async () => {
  const db = new IDBFactory();
  // The test double cannot clone a file, so keep only what it can store.
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (value) {
    return put.call(this, { ...JSON.parse(JSON.stringify(value)), file: null });
  };
  const first = await page(db);
  first.choose("#ch-phone .file", [
    ["甲.musicxml", score("C")],
    ["乙.musicxml", score("D")],
    ["坏的.musicxml", "<nope/>"],
  ]);
  await wait(() => !first.q("#songfoliopreview").hidden);
  assert.deepEqual(titles(first.w), ["甲", "乙"]);
  assert.equal(first.q("#desk").hidden, true);
  assert.match(first.q("#songfoliopreview .sheet").textContent, /坏的\.musicxml/);
  first.q("#songfoliopreview .confirm").click();
  assert.equal(first.q("#songfoliopreview .veil").hidden, true);
  first.w.close();
  const again = await page(db);
  assert.equal(again.q("#desk").hidden, true);
  assert.deepEqual(titles(again.w), ["甲", "乙"]);
  again.q("[data-more]").click();
  again.q(".sheetmenu .rename").click();
  again.q("#songfoliopreview .binder-form input").value = "<b>新名字</b>";
  again.q("#songfoliopreview .binder-form button").click();
  await wait(() => titles(again.w)[0] === "<b>新名字</b>");
  again.q("[data-more]").click();
  again.q(".sheetmenu .trash").click();
  again.q("#songfoliopreview .remove").click();
  await wait(() => titles(again.w).length === 1);
  assert.deepEqual(titles(again.w), ["乙"]);
  again.q("[data-more]").click();
  again.q(".sheetmenu .trash").click();
  again.q("#songfoliopreview .remove").click();
  await wait(() => !again.q("#desk").hidden);
  assert.equal(again.q("#songfoliopreview").hidden, true);
  again.w.close();
});
