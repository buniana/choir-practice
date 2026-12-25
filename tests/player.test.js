import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { JSDOM } from "jsdom";
const html = fs.readFileSync("dist/index.html", "utf8");
function page(hash = "#id=demo", voice = "S 女高声部") {
  const { window: w } = new JSDOM(html, {
    url: "https://example.org/" + hash,
    runScripts: "dangerously",
    beforeParse(w) {
      w.TextDecoder = TextDecoder;
      if (voice) w.localStorage.setItem("choir:voice-name", voice);
    },
  });
  return { w, q: (s) => w.document.querySelector(s) };
}
test("四声部、速度、节拍器和本机读谱入口", () => {
  const { q, w } = page();
  assert.equal(q(".name").textContent, "晚风里的歌");
  assert.ok(q("svg [data-at]"));
  assert.equal(q(".hear .word").textContent, "突出我的");
  q(".hear").click();
  assert.equal(q(".hear .word").textContent, "只听我的");
  assert.equal(q(".hears [aria-checked=true]").textContent, "只听我的");
  q(".hears button").click();
  assert.equal(q(".hear .word").textContent, "听合唱");
  q(".part").click();
  q(".choices button:nth-child(3)").click();
  assert.equal(q(".part .mine").textContent, "男高");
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
test("逐个编辑声部名称，可取消或保存，刷新后保留，清空恢复原名", () => {
  const { w, q } = page();
  assert.equal(q(".part .mine").textContent, "女高");
  const edit = () => {
    q(".part").click();
    q(".choices .quiet").click();
  };
  const choose = (index) => {
    w.document.querySelectorAll(".voice-rename-row")[index].click();
    assert.equal(w.document.querySelectorAll(".choices input").length, 1);
    return q(".voice-names input");
  };
  const saveName = () => q(".voice-name-actions .primary").click();
  edit();
  assert.equal(w.document.querySelectorAll(".voice-rename-row").length, 4);
  const firstInput = choose(0);
  assert.match(firstInput.closest("label").textContent, /女高声部/);
  firstInput.value = "未保存";
  q('.voice-name-actions button[type="button"]').click();
  assert.equal(q(".part .mine").textContent, "女高");
  assert.equal(w.localStorage.getItem("choir:names:demo"), null);
  choose(0).value = "<b>小鸟组</b>";
  assert.equal(q(".part .mine").textContent, "女高");
  saveName();
  choose(1).value = "第二组";
  saveName();
  assert.equal(q(".part .mine").textContent, "<b>小鸟组</b>");
  assert.equal(q(".part b"), null);
  const saved = w.localStorage.getItem("choir:names:demo");
  assert.deepEqual(JSON.parse(saved), { 0: "<b>小鸟组</b>", 1: "第二组" });
  assert.equal(q(".voice-rename-row small").textContent, "女高声部");
  const { window: again } = new JSDOM(html, {
    url: "https://example.org/#id=demo",
    runScripts: "dangerously",
    beforeParse(v) {
      v.TextDecoder = TextDecoder;
      v.localStorage.setItem("choir:names:demo", saved);
    },
  });
  assert.equal(
    again.document.querySelector(".part .mine").textContent,
    "<b>小鸟组</b>",
  );
  again.close();
  choose(0).value = "  ";
  saveName();
  choose(1).value = "";
  saveName();
  assert.equal(q(".part .mine").textContent, "女高");
  assert.equal(w.localStorage.getItem("choir:names:demo"), null);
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
  fs.readFileSync("src/import.js", "utf8") +
    fs.readFileSync("src/musicxml.js", "utf8") +
    ";return readScore",
)(DOMParser);
test("本机读取单旋律 SATB 和其他拍号，拒绝损坏的文件", async () => {
  const staff =
    "<Staff><Measure><voice><Rest><durationType>measure</durationType></Rest></voice></Measure></Staff>";
  const xml = "<museScore><Score>" + staff.repeat(4) + "</Score></museScore>";
  const file = (x) => new File([x], "test.mscx");
  assert.equal((await read(file(xml))).parts.length, 4);
  const waltz = await read(
    file(
      xml.replace(
        "<voice>",
        "<voice><TimeSig><sigN>3</sigN><sigD>4</sigD></TimeSig>",
      ),
    ),
  );
  assert.deepEqual(waltz.starts, [0, 12]);
  assert.deepEqual(waltz.meters, [[3, 4]]);
  await assert.rejects(read(new File(["bad"], "test.mscz")), /压缩/);
});
const note = (type, pitch, extra = "") =>
  `<Chord><durationType>${type}</durationType>${extra}<Note><pitch>${pitch}</pitch><tpc>14</tpc></Note></Chord>`;
const word = (text, verse = 0) =>
  `<Lyrics>${verse ? `<no>${verse}</no>` : ""}<text>${text}</text></Lyrics>`;
const mscx = (...staves) =>
  new File(
    [
      "<museScore><Score>" +
        staves
          .map(
            ([name]) =>
              `<Part><Staff/><Instrument><longName>${name}</longName></Instrument></Part>`,
          )
          .join("") +
        staves
          .map(
            ([, ...bars]) =>
              "<Staff>" +
              bars.map((b) => `<Measure>${b}</Measure>`).join("") +
              "</Staff>",
          )
          .join("") +
        "</Score></museScore>",
    ],
    "song.mscx",
  );
const voice = (...items) => "<voice>" + items.join("") + "</voice>";
test("转调、变拍、三连音和任意声部数量保持正确时值", async () => {
  const song = await read(
    mscx([
      "Solo",
      voice(
        "<TimeSig><sigN>2</sigN><sigD>4</sigD></TimeSig>",
        "<Tuplet><normalNotes>2</normalNotes><actualNotes>3</actualNotes></Tuplet>",
        note("eighth", 60, word("a")),
        note("eighth", 62, word("b")),
        note("eighth", 64, word("c")),
        "<endTuplet/>",
        note("quarter", 65, word("d")),
      ),
      voice(
        "<KeySig><concertKey>3</concertKey></KeySig>",
        "<TimeSig><sigN>6</sigN><sigD>8</sigD></TimeSig>",
        note("half", 69, "<dots>1</dots>" + word("e")),
      ),
    ]),
  );
  assert.deepEqual(song.starts, [0, 8, 20]);
  assert.deepEqual(song.keys, [0, 3]);
  assert.deepEqual(
    song.events[0].map((e) => e[0]),
    [0, 1.3333, 2.6667, 4, 8],
  );
  assert.deepEqual(song.parts[0][0][0].slice(8, 10), [2, 3]);
  assert.deepEqual(song.lines, [
    [0, 1],
    [1, 2],
  ]);
  const { window: w } = new JSDOM(html, {
    url: "https://example.org/#id=x",
    runScripts: "dangerously",
    beforeParse(v) {
      v.TextDecoder = TextDecoder;
      v.localStorage.setItem("choir:score", JSON.stringify(song));
    },
  });
  const rows = w.document.querySelectorAll(".live svg");
  assert.equal(rows[0].querySelector('text[y="57"]').textContent, "2");
  assert.equal(rows[1].querySelector('text[y="57"]').textContent, "6");
  assert.equal(rows[1].textContent.split("♯").length - 1, 3);
  assert.equal(w.document.querySelector(".part .mine").textContent, "Solo");
  w.close();
});
test("一行谱里的两个声部保持一个声部，两条线都画出，同音只发一次声", async () => {
  const song = await read(
    mscx(
      [
        "Soprano",
        voice(note("whole", 72, word("oh"))) +
          voice(
            note("half", 67, word("你", 1)),
            note("half", 65, word("好", 1)),
          ),
        voice(note("whole", 71, word("la"))) + voice(note("half", 71)),
      ],
      ["Piano", voice(note("whole", 48)), voice(note("whole", 50))],
    ),
  );
  assert.deepEqual(song.names, [["女高声部", ""]]);
  assert.deepEqual(song.events[0], [
    [0, 16, 72],
    [0, 8, 67],
    [8, 8, 65],
    [16, 16, 71],
  ]);
  const { window: w } = new JSDOM(html, {
    url: "https://example.org/#id=x",
    runScripts: "dangerously",
    beforeParse(v) {
      v.TextDecoder = TextDecoder;
      v.localStorage.setItem("choir:score", JSON.stringify(song));
    },
  });
  const live = w.document.querySelector(".live");
  assert.equal(live.querySelectorAll(".notehead").length, 5);
  for (const text of ["oh", "你", "好", "la"])
    assert.ok(live.textContent.includes(text));
  w.close();
});
test("简谱数字和歌词分开，人声打击保留为声部", async () => {
  const digits = Array.from({ length: 6 }, () =>
    voice(
      ...[5, 6, 7, 1].map((n) =>
        note("quarter", 60, word(String(n)) + word("词", 1)),
      ),
    ),
  );
  const file = mscx(
    ["Soprano", ...digits, voice(note("whole", 60, word("光")))],
    ["Vp", ...Array(7).fill(voice(note("half", 36), note("half", 42)))],
    ["Drums", ...Array(7).fill(voice(note("whole", 38)))],
  );
  const drums = (await file.text())
    .replace(
      "<longName>Vp</longName>",
      '<longName>Vp</longName><useDrumset>1</useDrumset><Drum pitch="42"><head>cross</head><line>-1</line></Drum>',
    )
    .replace(
      "<longName>Drums</longName>",
      "<longName>Drums</longName><useDrumset>1</useDrumset>",
    );
  const song = await read(new File([drums], "vp.mscx"));
  assert.deepEqual(song.names, [
    ["女高声部", ""],
    ["Vp", ""],
  ]);
  assert.deepEqual(song.clefs, ["treble", "drums"]);
  assert.deepEqual(song.drums, [1, 2]);
  assert.equal(song.parts[0][0][0][4], "词");
  assert.deepEqual(song.parts[0][0][0][12], ["5", 1]);
  assert.equal(song.parts[0][6][0][4], "光");
  assert.deepEqual(song.parts[1][0][1].slice(2, 7), [42, 9, "", 0, "x"]);
});
test("和弦不拆成新声部，独唱算人声，八度记号改变实际音高", async () => {
  const quarters = (n, p) =>
    Array.from({ length: n }, () => note("quarter", p));
  const chord =
    "<Chord><durationType>whole</durationType><Note><pitch>48</pitch><tpc>14</tpc></Note><Note><pitch>43</pitch><tpc>15</tpc></Note></Chord>";
  const bars = Array.from({ length: 5 }, () => voice(...quarters(4, 48)));
  const song = await read(
    mscx(
      ["Solo", ...Array(6).fill(voice(note("whole", 67)))],
      ["Bass", ...bars, voice(chord)],
      [
        "Piano",
        voice(
          '<Spanner type="Ottava"><Ottava><subtype>8vb</subtype></Ottava><next><location><measures>1</measures></location></next></Spanner>',
          note("whole", 48),
        ),
        ...Array(5).fill(voice(note("whole", 48))),
      ],
    ),
  );
  assert.deepEqual(song.names, [
    ["Solo", ""],
    ["男低声部", ""],
  ]);
  assert.deepEqual(song.events[2].slice(0, 2), [
    [0, 16, 36],
    [16, 16, 48],
  ]);
  assert.deepEqual(song.events[1].slice(-2), [
    [80, 16, 48],
    [80, 16, 43],
  ]);
  assert.deepEqual(song.parts[1][5][0].slice(8), [16, 0, 0, [[0, ""]]]);
  assert.equal(song.notice, undefined);
});
test("读取带公开 DTD 的 MusicXML，反复和装饰音只提示不拒绝", async () => {
  const xml = `<?xml version="1.0"?><!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise><part-list><score-part id="P1"><part-name>Tenor</part-name></score-part></part-list><part id="P1"><measure number="1">
<attributes><divisions>2</divisions><key><fifths>-1</fifths></key><time><beats>3</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line><clef-octave-change>-1</clef-octave-change></clef></attributes>
<direction><sound tempo="96"/></direction>
<note><grace/><pitch><step>C</step><octave>4</octave></pitch><type>eighth</type></note>
<note><pitch><step>B</step><alter>-1</alter><octave>3</octave></pitch><duration>3</duration><type>quarter</type><dot/><lyric><syllabic>begin</syllabic><text>A</text></lyric></note>
<note><rest/><duration>3</duration><type>quarter</type><dot/></note>
<barline><repeat direction="backward"/></barline></measure></part></score-partwise>`;
  const song = await read(new File([xml], "x.musicxml"));
  assert.deepEqual(song.events, [[[0, 6, 58]]]);
  assert.deepEqual(song.starts, [0, 12]);
  assert.deepEqual(song.clefs, ["treble8"]);
  assert.equal(song.key, -1);
  assert.equal(song.tempo[0][1], 96);
  assert.equal(song.parts[0][0][0][4], "A-");
  assert.deepEqual(song.notice, ["反复记号暂时只放一遍", "已略过装饰音"]);
  await assert.rejects(
    read(new File(['<!DOCTYPE a [<!ENTITY b "c">]><a/>'], "x.xml")),
    /外部声明/,
  );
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
  assert.equal(w.getComputedStyle(q(".tempo-actions")).gap, "12px");
  assert.equal(
    w.getComputedStyle(q(".tempo-actions")).gridTemplateColumns,
    "minmax(0px, 1fr)",
  );
  for (const name of [".restore", ".done"])
    assert.equal(w.getComputedStyle(q(name)).minHeight, "54px");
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
  assert.equal(q(".sheet-toast.visible span").textContent, "已复制");
  q(".sheet button").click();
  assert.equal(q(".sheet-toast.visible"), null);
  w.close();
});
test("剪贴板不可用时可手动复制且不误报成功", async () => {
  const { w, q } = page();
  q(".share").click();
  const copy = q(".choices .primary");
  await copy.onclick();
  await copy.onclick();
  assert.equal(q(".sheet-toast.visible"), null);
  assert.equal(w.document.querySelectorAll(".copy-fallback").length, 1);
  assert.match(q(".copy-fallback").value, /#id=demo$/);
  w.close();
});
test("拍号按调号占宽定位，无降号时前移，降号保留空间", () => {
  for (const [key, x] of [
    [0, 36],
    [-2, 61],
  ]) {
    const { window: w } = new JSDOM(html, {
      url: "https://example.org/#id=demo",
      runScripts: "dangerously",
      beforeParse(w) {
        w.TextDecoder = TextDecoder;
      },
    });
    const score = new Function(
      "TextDecoder",
      fs.readFileSync("src/import.js", "utf8") + ";return demo()",
    )(TextDecoder);
    score.key = key;
    score.demo = false;
    const { window: view } = new JSDOM(html, {
      url: "https://example.org/#id=local",
      runScripts: "dangerously",
      beforeParse(v) {
        v.TextDecoder = TextDecoder;
        v.localStorage.setItem("choir:score", JSON.stringify(score));
      },
    });
    const svg = view.document.querySelector(".live svg");
    assert.equal(
      svg.querySelector('text[y="57"]').getAttribute("x"),
      String(x),
    );
    assert.equal(svg.textContent.includes("♭"), key === -2);
    view.close();
    w.close();
  }
});
test("English link opens the portfolio view, translates controls and keeps lyrics intact", async () => {
  const { w, q } = page("?lang=en");
  assert.equal(w.document.documentElement.lang, "en");
  assert.equal(q("h1").textContent, "Practice your part");
  assert.equal(q(".language").getAttribute("aria-label"), "切换到中文");
  assert.ok(!/[一-龥]/u.test(q("#desk section").textContent));
  q(".example").click();
  assert.equal(q(".name").textContent, "Evening Breeze");
  assert.match(q(".live").textContent, /晚/);
  assert.equal(q(".part .mine").textContent, "Soprano");
  assert.equal(q(".play").getAttribute("aria-label"), "Play");
  q(".part").click();
  q(".choices button:nth-child(2)").click();
  assert.equal(q(".part .mine").textContent, "Alto");
  q(".speed").click();
  q(".plus").click();
  assert.equal(q(".done").textContent, "Done");
  assert.match(q(".source").textContent, /Fixed tempo/);
  q(".done").click();
  q(".share").click();
  assert.equal(q(".choices .primary").textContent, "Copy practice link");
  await q(".choices .primary").onclick();
  assert.match(q(".copy-fallback").value, /lang=en#id=demo/);
  q(".sheet button").click();
  q(".library").click();
  assert.match(q(".choices").textContent, /切换到中文/);
  assert.equal(w.localStorage.getItem("choir:language"), "en");
  w.close();
});
test("Standalone portfolio opens without history or storage access", () => {
  const { window: w } = new JSDOM(html.replace('lang="zh-CN"', 'lang="en"'), {
    url: "file:///Choir-Practice-EN.html",
    runScripts: "dangerously",
    beforeParse(v) {
      v.TextDecoder = TextDecoder;
    },
  });
  const q = (s) => w.document.querySelector(s);
  q(".example").click();
  assert.equal(q(".name").textContent, "Evening Breeze");
  assert.equal(q(".share").hidden, true);
  q(".speed").click();
  assert.equal(q(".done").textContent, "Done");
  assert.equal(q(".cover").hidden, false);
  w.close();
});
test("第一次练习必须先选声部，之后按声部名字记住", () => {
  const { w, q } = page("#id=demo", null);
  assert.equal(q(".cover").hidden, false);
  assert.equal(q(".sheet strong").textContent, "选择你的声部");
  assert.equal(q(".choices [aria-pressed]"), null);
  q(".sheet button").click();
  q(".cover").click();
  assert.equal(q(".cover").hidden, false);
  w.dispatchEvent(new w.Event("pagehide"));
  assert.equal(w.localStorage.getItem("choir:voice-name"), null);
  w.document.querySelectorAll(".choices button")[2].click();
  assert.equal(q(".cover").hidden, true);
  assert.equal(q(".part .mine").textContent, "男高");
  assert.equal(w.localStorage.getItem("choir:voice-name"), "T 男高声部");
  q(".part").click();
  assert.equal(q(".sheet strong").textContent, "我的声部");
  q(".sheet button").click();
  assert.equal(q(".cover").hidden, true);
  w.close();
  const known = page("#id=demo", "T 男高声部");
  assert.equal(known.q(".cover").hidden, true);
  assert.equal(known.q(".part .mine").textContent, "男高");
  known.w.close();
  const other = page("#id=demo", "Vp");
  assert.equal(other.q(".cover").hidden, false);
  other.w.close();
});
test("修改循环时可以清除选择再退出，取消则保留原来的循环", () => {
  const { w, q } = page("#id=demo&bar=10&end=12&bpm=102");
  const looping = () => q(".loop").getAttribute("aria-pressed");
  q(".editLoop").click();
  assert.equal(q(".commitLoop").textContent, "完成");
  q(".clearRange").click();
  assert.equal(q(".chosen").textContent, "未选择小节");
  assert.equal(q(".commitLoop").textContent, "退出循环");
  assert.equal(q(".clearRange").hidden, true);
  assert.equal(q(".live .picking"), null);
  q(".cancelLoop").click();
  assert.equal(looping(), "true");
  assert.match(q(".editLoop").textContent, /10–12/);
  q(".editLoop").click();
  q(".clearRange").click();
  q(".commitLoop").click();
  assert.equal(looping(), "false");
  assert.equal(q(".loopEditor").hidden, true);
  assert.equal(q(".editLoop").hidden, true);
  q(".loop").click();
  assert.equal(q(".commitLoop").textContent, "开始循环");
  assert.equal(q(".commitLoop").disabled, true);
  assert.equal(q(".clearRange").hidden, true);
  w.close();
});
test("输入起止小节号可以跨页设置循环，超出范围时不能完成", () => {
  const { w, q } = page("#id=demo&bar=1");
  q(".loop").click();
  q(".typeRange").click();
  const [from, to] = w.document.querySelectorAll(".bar-range input"),
    done = q(".bar-range .primary");
  const type = (field, value) => {
    field.value = value;
    field.dispatchEvent(new w.Event("input", { bubbles: true }));
  };
  assert.equal(done.disabled, true);
  type(from, "14");
  type(to, "17");
  assert.equal(done.disabled, true);
  assert.equal(q(".bar-range p").textContent, "请输入 1 至 16 之间的小节号");
  type(to, "0");
  assert.equal(done.disabled, true);
  type(to, "3x");
  assert.equal(to.value, "3");
  assert.equal(q(".bar-range p").textContent, "全曲共 16 小节");
  done.click();
  assert.match(q(".chosen").textContent, /3–14/);
  assert.equal(q(".commitLoop").disabled, false);
  q(".cancelLoop").click();
  assert.equal(q(".loop").getAttribute("aria-pressed"), "false");
  w.close();
});

test("循环时点范围外的音不会退出，点叉才退出；声部可以换图标并保存", () => {
  const { w, q } = page("#id=demo&bar=1&end=2");
  const looping = () => q(".loop").getAttribute("aria-pressed");
  const at = q(".location").textContent;
  w.document.querySelectorAll(".live .notes")[2].click();
  assert.equal(looping(), "true");
  assert.equal(q(".location").textContent, at);
  assert.ok(q(".live .ranged"));
  q(".leaveLoop").click();
  assert.equal(looping(), "false");
  assert.equal(q(".leaveLoop").hidden, true);
  assert.equal(q(".live .ranged"), null);
  w.document.querySelectorAll(".live .notes")[2].click();
  assert.notEqual(q(".location").textContent, at);

  const pressed = () => q(".roles [aria-pressed=true]").textContent;
  const form = () => {
    q(".part").click();
    q(".choices .quiet").click();
    q(".voice-rename-row").click();
  };
  form();
  assert.equal(pressed(), "高音谱号");
  const input = q(".voice-names input");
  input.value = "Solo 领唱";
  input.dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.equal(pressed(), "领唱");
  w.document.querySelectorAll(".roles button")[3].click();
  input.dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.equal(pressed(), "B-box");
  q(".voice-name-actions .primary").click();
  assert.equal(q(".part").dataset.clef, "beatbox");
  assert.equal(w.localStorage.getItem("choir:roles:demo"), '{"0":"beatbox"}');
  q(".sheet button").click();
  form();
  assert.equal(pressed(), "B-box");
  q(".roles button").click();
  q(".voice-name-actions .primary").click();
  assert.equal(q(".part").dataset.clef, "treble");
  assert.equal(w.localStorage.getItem("choir:roles:demo"), null);
  w.close();
});

test("歌词按自己的宽度写，每个声部按自己的音符分行，连线跨行也完整", () => {
  const { w, q } = page("#id=demo");
  assert.equal(q(".live [textLength]"), null);
  assert.equal(q(".foot").textContent, "");
  q(".loop").click();
  assert.match(q(".foot").textContent, /拖选/);
  q(".cancelLoop").click();
  assert.equal(q(".foot").textContent, "");
  w.close();
  const code = ["import", "staff"].map((n) => fs.readFileSync(`src/${n}.js`, "utf8")).join("\n"),
    { layout, drawLine, frameOf } = new Function("DOMParser", code + ";return { layout, drawLine, frameOf }")(DOMParser);
  // t, length, midi, step, word, bits, accidental, width
  const busy = (t) => Array.from({ length: 8 }, (_, i) => [t + i * 2, 2, 60, 4, "seize", 0, 0, 34]),
    calm = (t, bits = 0) => [[t, 16, 60, 4, "la", bits, 0, 30]],
    song = {
      parts: [[busy(0), busy(16), busy(32), busy(48)], [calm(0), calm(16, 1), calm(32, 2), calm(48)]],
      events: [[], []], tempo: [], lines: [], doubleBars: [], key: -2, clefs: ["treble", "bass"],
    };
  assert.equal(layout({ ...song, lines: [] }, 350, 0).lines.length, 4);
  assert.deepEqual(layout({ ...song, lines: [] }, 350, 1).lines, [[0, 2], [2, 4]]);
  song.lines = [[0, 2], [2, 4]];
  const frame = frameOf(song),
    ties = (n) => (drawLine(frame, 1, n).svg.match(/stroke-width=".5" stroke-linejoin/g) || []).length;
  assert.deepEqual([ties(0), ties(1)], [1, 1]);
});
