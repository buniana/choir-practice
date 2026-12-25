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
  [...w.document.querySelectorAll("#songfoliopreview .library-group [data-score] b")].map((b) => b.textContent);
test("导入多首后首页就是谱夹，坏文件单独说明，重新打开后还在，可以改名和删除", async () => {
  const db = new IDBFactory();
  // Safari's private browsing refuses files in the database, so none may be put there.
  const put = IDBObjectStore.prototype.put,
    kept = [];
  IDBObjectStore.prototype.put = function (value) {
    if (value.id !== "private-check") kept.push(value.file);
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
  assert.deepEqual(
    kept.map((file) => [file.name, new TextDecoder().decode(file.bytes)]),
    [["甲.musicxml", score("C")], ["乙.musicxml", score("D")]],
  );
  assert.match(first.q("#songfoliopreview .sheet").textContent, /已导入 2 首，1 首失败.*甲.*乙.*1 首未能导入.*坏的\.musicxml/s);
  assert.equal(first.w.document.querySelectorAll("[data-open]").length, 2);
  first.q("#songfoliopreview .confirm").click();
  assert.equal(first.q("#songfoliopreview .veil").hidden, true);
  first.w.close();
  const again = await page(db);
  assert.equal(again.q("#desk").hidden, true);
  // Scores from before there were several binders are all in the first one.
  assert.match(again.q("[data-binder=main]").textContent, /我的乐谱2 首/);
  again.q("[data-binder=main]").click();
  await wait(() => titles(again.w).length);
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
test("无痕浏览时说明乐谱不会保留，平时不提示，检查后不留下任何东西", async () => {
  const put = IDBObjectStore.prototype.put;
  for (const refuses of [true, false]) {
    const db = new IDBFactory();
    IDBObjectStore.prototype.put = function (value) {
      if (value.id !== "private-check") return put.call(this, value);
      const request = put.call(this, { id: value.id });
      if (!refuses) return request;
      // As Safari does it: the request fails instead of throwing.
      const failed = { error: { name: "UnknownError" } };
      request.onsuccess = () => {
        this.transaction.abort();
        failed.onerror();
      };
      return failed;
    };
    const { w, q } = await page(db);
    assert.equal(q("#desk").hidden, false);
    assert.equal(/关闭无痕浏览/.test(q("#desk .private").textContent), refuses);
    w.close();
  }
  IDBObjectStore.prototype.put = put;
});
test("六首以内默认书架，更多时默认列表，切换后记住", async () => {
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (value) {
    return put.call(this, { ...JSON.parse(JSON.stringify(value)), file: null });
  };
  const { w, q, choose } = await page(new IDBFactory());
  const file = (i) => [`${i}.musicxml`, score("CDEFGAB"[i]).replace("<octave>4", `<octave>${i % 2 ? 4 : 5}`)];
  choose("#ch-phone .file", [0, 1, 2, 3, 4, 5].map(file));
  await wait(() => titles(w).length === 6);
  assert.equal(w.document.querySelectorAll(".shelf .tile .sheetcover svg").length, 6);
  q("#songfoliopreview .confirm").click();
  choose("#songfoliopreview .folder-file", [file(6)]);
  await wait(() => titles(w).length === 7);
  assert.equal(q("#songfoliopreview .library-group .shelf"), null);
  assert.equal(w.localStorage.getItem("choir:view"), null);
  q("#songfoliopreview .mode").click();
  await wait(() => q("#songfoliopreview .shelf"));
  assert.equal(w.localStorage.getItem("choir:view"), "shelf");
  w.close();
  IDBObjectStore.prototype.put = put;
});
test("导入一首后可以直接开始练习", async () => {
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (value) {
    return put.call(this, { ...JSON.parse(JSON.stringify(value)), file: null });
  };
  const { w, q, choose } = await page(new IDBFactory());
  choose("#ch-phone .file", [["甲.musicxml", score("C")]]);
  await wait(() => q("#songfoliopreview .imported"));
  assert.equal(q("#folder-title").textContent, "已导入");
  assert.equal(q("#songfoliopreview .imported b").textContent, "甲");
  q("[data-open]").click();
  assert.match(w.location.hash, /^#id=/);
  w.close();
  IDBObjectStore.prototype.put = put;
});
test("导入同名的新版会先询问，更新后旧版留在历史中，可以恢复", async () => {
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (value) {
    return put.call(this, { ...JSON.parse(JSON.stringify(value)), file: null });
  };
  const { w, q, choose } = await page(new IDBFactory()),
    act = (name) => q(`#songfoliopreview [data-do=${name}]`).click(),
    title = () => q("#folder-title")?.textContent;
  choose("#ch-phone .file", [["甲.musicxml", score("C")]]);
  await wait(() => titles(w).length === 1);
  choose("#songfoliopreview .folder-file", [["甲 (1).musicxml", score("D").replace("<score-partwise>", "<score-partwise><work><work-title>甲</work-title></work>")]]);
  await wait(() => title() === "更新已有的乐谱？");
  act("yes");
  await wait(() => title() === "已更新");
  assert.deepEqual(titles(w), ["甲"]);
  choose("#songfoliopreview .folder-file", [["甲.musicxml", score("E")]]);
  await wait(() => title() === "更新已有的乐谱？");
  act("both");
  await wait(() => title() === "已导入");
  assert.deepEqual(titles(w), ["甲", "甲"]);
  q("[data-more]").click();
  q(".sheetmenu .versions").click();
  assert.equal(w.document.querySelectorAll("[data-version]").length, 1);
  q("[data-version]").click();
  await wait(() => /的版本$/.test(title()));
  act("back");
  await wait(() => title() === "版本管理");
  assert.equal(w.document.querySelectorAll("[data-version]").length, 1);
  w.close();
  IDBObjectStore.prototype.put = put;
});
test("可以新建谱夹、放入乐谱、换封面和删除，乐谱始终保留", async () => {
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (value) {
    return put.call(this, { ...JSON.parse(JSON.stringify(value)), file: null });
  };
  const { w, q, choose } = await page(new IDBFactory()),
    p = "#songfoliopreview ",
    act = (name) => q(`${p}[data-do=${name}]`).click(),
    kept = () => JSON.parse(w.localStorage.getItem("choir:binders")),
    go = async (hash, ready) => {
      w.location.hash = hash;
      await wait(ready);
    };
  choose("#ch-phone .file", [
    ["甲.musicxml", score("C")],
    ["乙.musicxml", score("D")],
  ]);
  await wait(() => titles(w).length === 2);
  q(p + ".confirm").click();
  await go("", () => q("[data-binder]"));
  q(p + ".nav .add").click();
  act("binder");
  q(p + ".binder-form .solid").click();
  assert.equal(q(p + "[role=alert]").textContent, "请输入谱夹名称。");
  q(p + ".binder-form input").value = "<i>春天</i>";
  // Every cover has a file, and looking at them all keeps the name typed so far.
  q(p + ".see-all").click();
  const shown = [...w.document.querySelectorAll(p + ".covers img")].map((i) => i.getAttribute("src"));
  assert.equal(shown.length, 48);
  for (const src of shown) assert.ok(fs.existsSync("dist/" + src), src);
  q(p + "[data-cover='33']").click();
  assert.equal(q(p + ".binder-form input").value, "<i>春天</i>");
  assert.equal(q(p + "[aria-pressed=true]").dataset.cover, "33");
  q(p + ".binder-form .solid").click();
  await wait(() => q(p + ".add-scores"));
  assert.equal(q(p + "h1").textContent, "<i>春天</i>");
  const id = kept()[1].id;
  // An existing score can be in two binders.
  q(p + ".add-scores").click();
  act("have");
  assert.equal(q(p + "[data-do=add]").disabled, true);
  w.document.querySelectorAll(p + ".pick")[1].click();
  act("add");
  await wait(() => titles(w).length === 1);
  assert.deepEqual(titles(w), ["乙"]);
  assert.deepEqual(kept().map((b) => b.scores.length), [2, 1]);
  // Files chosen here go here.
  choose(p + ".folder-file", []);
  assert.equal(kept()[1].cover, "33");
  assert.equal(q(p + ".nav .add").getAttribute("aria-label"), "添加乐谱");
  q(p + ".nav .add").click();
  act("file");
  choose(p + ".folder-file", [["丙.musicxml", score("E")]]);
  await wait(() => titles(w).length === 2);
  assert.deepEqual(kept().map((b) => b.scores.length), [2, 2]);
  q(p + ".confirm").click();
  q(p + ".binder-more").click();
  act("cover");
  q(p + "[data-cover='20']").click();
  await wait(() => q(p + ".veil").hidden);
  assert.equal(kept()[1].cover, "20");
  // Deleting the binder keeps every score.
  q(p + ".binder-more").click();
  act("remove");
  act("yes");
  await wait(() => w.document.querySelectorAll("[data-binder]").length === 1);
  await go("tab=scores", () => titles(w).length);
  assert.deepEqual(titles(w), ["甲", "乙", "丙"]);
  // From the home page too: each binder has its menu there, and the page follows.
  await go("", () => q("[data-binder]"));
  q(p + ".nav .add").click();
  act("binder");
  q(p + ".binder-form input").value = "夏天";
  q(p + ".binder-form .solid").click();
  await wait(() => q(p + ".add-scores"));
  await go("", () => w.document.querySelectorAll("[data-binder-more]").length === 2);
  w.document.querySelectorAll("[data-binder-more]")[1].click();
  assert.equal(q(p + ".sheet h2").textContent, "夏天");
  act("remove");
  act("yes");
  await wait(() => w.document.querySelectorAll("[data-binder]").length === 1);
  // The first binder cannot be deleted.
  await go("binder=main", () => q(p + ".binder-more"));
  q(p + ".binder-more").click();
  assert.equal(q(p + "[data-do=remove]"), null);
  assert.equal(kept().some((b) => b.id === id), false);
  // A broken list only costs the arrangement.
  w.localStorage.setItem("choir:binders", "{");
  await go("", () => q("[data-binder=main] small")?.textContent === "3 首");
  w.close();
  IDBObjectStore.prototype.put = put;
});
