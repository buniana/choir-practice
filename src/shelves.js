import { picks as coverPicks, themes as coverThemes } from "./src/covers.js";

// Binders are lists of score ids beside the shelf. The scores never move, so a
// lost or broken list costs an arrangement, not a score, and versions of the app
// from before binders still find everything.
const bindersKey = "choir:binders",
  recentKey = "choir:recent";
const coverList = coverThemes.flatMap(([, , list]) => list);
// The first binder is the one that was there before there were several.
const mainBinder = "main";
const storedList = (key) => {
  try {
    const list = JSON.parse(localStorage.getItem(key));
    return Array.isArray(list) ? list : null;
  } catch {
    return null;
  }
};
function allBinders() {
  const list = storedList(bindersKey)?.filter((b) => b && typeof b.id === "string" && Array.isArray(b.scores));
  return list?.length ? list : null;
}
// tidying: the scores themselves are saved already, so a full localStorage must
// not look like a failed import. Such a score is still under all scores.
function changeBinders(change, tidying = false) {
  try {
    const list = allBinders();
    change(list);
    localStorage.setItem(bindersKey, JSON.stringify(list));
  } catch {
    if (tidying) return;
    throw shownError(uiText("浏览器无法保存乐谱，请检查可用空间和存储设置。"));
  }
}
// Everything kept so far goes into the first binder, once.
async function openBinders() {
  if (!shelf || allBinders()) return;
  const scores = (await shelfList()).map(({ id }) => id);
  try {
    localStorage.setItem(bindersKey, JSON.stringify([{ id: mainBinder, title: "", cover: "07", scores }]));
  } catch {}
}
// Without storage for the list there is one binder with everything in it.
const bindersFor = (list) =>
  allBinders() || [{ id: mainBinder, title: "", cover: "07", scores: list.map(({ id }) => id) }];
const binderTitle = (b) => b.title || (b.id === mainBinder && db && mine?.title) || say("我的乐谱", "My scores");
const holders = (id) =>
  allBinders()?.filter((b) => b.scores.includes(id)) || [{ id: mainBinder, title: "", cover: "07", scores: [id] }];
const knownCover = (b) => (coverList.some(([id]) => id === b?.cover) ? b.cover : "07");
// The piano is part of the page itself, so the first binder never waits for it.
const coverOf = (b, look = "") => {
  const id = knownCover(b);
  return `<div aria-hidden="true" class="${look}book${id === "07" ? ' piano"' : `" style="background-image:url(./covers/${id}.webp)"`}></div>`;
};

// Where the next import goes: the binder it was started from.
let importInto = null;
function fileScore(id, isNew) {
  if (!importInto && !isNew) return;
  changeBinders((list) => {
    const target = list.find((b) => b.id === importInto) || list[0];
    if (!target.scores.includes(id)) target.scores.push(id);
  }, true);
}
// The label changes with the notes when a score is replaced.
function relabelScore(from, to) {
  if (from === to) return;
  changeBinders((list) => {
    for (const b of list) b.scores = b.scores.map((id) => (id === from ? to : id));
  }, true);
  keepRecent((storedList(recentKey) || []).map((r) => (r.id === from ? { ...r, id: to } : r)));
}
const forgetScores = (ids) =>
  changeBinders((list) => {
    for (const b of list) b.scores = b.scores.filter((id) => !ids.includes(id));
  }, true);

function keepRecent(list) {
  try {
    localStorage.setItem(recentKey, JSON.stringify(list.slice(0, 50)));
  } catch {}
}
const markPractised = (id) =>
  keepRecent([{ id, at: Date.now() }, ...(storedList(recentKey) || []).filter((r) => r.id !== id)]);

// Pages of the shelf each have an address: a binder, or one of the three tabs.
const tabs = [
  ["", "binder", "谱夹", "Binders"],
  ["scores", "note", "全部乐谱", "Scores"],
  ["recent", "versions", "最近练习", "Recent"],
];
function placeNow(binders) {
  const at = new URLSearchParams(location.hash.slice(1)),
    binder = binders.find((b) => b.id === at.get("binder"));
  return { binder, tab: binder ? 0 : Math.max(0, tabs.findIndex(([name]) => name && name === at.get("tab"))) };
}
const binderAddress = (b) => "#binder=" + encodeURIComponent(b.id);
const cameFrom = "choir:from";
// The page the score was opened from, so its title leads back there.
function wayBack() {
  try {
    return sessionStorage.getItem(cameFrom) || "";
  } catch {
    return "";
  }
}
// The plus stays in the same place and adds to the page that is open.
function drawNav(tab, add) {
  const nav = part$(".nav");
  nav.hidden = false;
  floatingNav(nav, {
    label: say("主导航", "Main"),
    items: tabs.map(([, icon, zh, en]) => ({ name: say(zh, en), icon: iconLines(icon), on: iconLines(icon + "On") })),
    at: tab,
    pick: (i) => (location.hash = tabs[i][0] && "tab=" + tabs[i][0]),
    add,
  });
}

const binderRow = (b, extra = "") =>
  `<button type="button" class="listitem" data-binder="${plain(b.id)}">${coverOf(b, "mini ")}<div class="grow"><b>${plain(binderTitle(b))}</b><small>${countText(b.scores.length)}${extra}</small></div>${folderIcon("next", 20)}</button>`;
const binderTile = (b) =>
  `<button type="button" data-binder="${plain(b.id)}">${coverOf(b)}<b>${plain(binderTitle(b))}</b><small>${countText(b.scores.length)}${db && wholeShare(b.id) ? " · " + say("分享中", "Shared") : ""}</small></button>`;
const placeText = (id) => holders(id).map((b) => plain(binderTitle(b))).join("、");

// Adding ---------------------------------------------------------------------
function pickFiles(binder) {
  importInto = binder?.id || null;
  const picker = part$(".folder-file");
  picker.value = "";
  picker.click();
}
// With several binders the import asks for one first, and the tap on it opens
// the files.
function startImport(binders) {
  if (binders.length < 2) return pickFiles(binders[0]);
  const sheet = folderSheet(
    say("导入到哪个谱夹", "Import into"),
    `<div class="failedlist" tabindex="0">${binders.map((b) => binderRow(b)).join("")}</div>`,
  );
  sheet.querySelectorAll("[data-binder]").forEach((row, i) => {
    row.onclick = () => pickFiles(binders[i]);
  });
}
// Sharing picks scores on the page of their binder, so that page opens first.
async function shareFrom(binder, everything) {
  history.pushState(null, "", binderAddress(binder));
  await showFolder();
  return startSharing(everything.filter(({ id }) => binder.scores.includes(id)), binder.id);
}
function shareWhich(binders, everything) {
  if (binders.length < 2) return shareFrom(binders[0], everything);
  const sheet = folderSheet(
    say("选择要分享的谱夹", "Choose a binder to share"),
    `<div class="failedlist" tabindex="0">${binders.map((b) => binderRow(b)).join("")}</div>`,
  );
  sheet.querySelectorAll("[data-binder]").forEach((row, i) => {
    row.onclick = () => shareFrom(binders[i], everything);
  });
}
const sheetRow = (name, icon, title, note, look = "") =>
  `<button type="button" class="listitem ${look}" data-do="${name}">${folderIcon(icon, 24)}<div class="grow"><b>${title}</b><small>${note}</small></div></button>`;
const fileNote = () => say("选择 MuseScore 或 MusicXML 文件", "Choose MuseScore or MusicXML files");
const addSheet = (binders) =>
  shareSheet(
    say("添加", "Add"),
    `<div class="sheetmenu">${sheetRow("binder", "binder", say("新建谱夹", "New binder"), say("把一场演出的乐谱放在一起", "Keep the scores of a concert together"))}${sheetRow("score", "note", uiText("导入乐谱"), fileNote())}</div>${problem}`,
    { binder: () => newBinder(), score: () => startImport(binders) },
  );
function nameForm(title, name, action, save, extra = "") {
  const sheet = folderSheet(
    title,
    `<form class="binder-form"><label><span>${say("谱夹名称", "Binder name")}</span><input maxlength="40" autocomplete="off" placeholder="${say("例如：新春音乐会", "Such as Spring Concert")}" value="${plain(name)}"></label><small role="alert"></small>${extra}<button class="pill solid">${action}</button></form>`,
  );
  const input = sheet.querySelector("input"),
    alert = sheet.querySelector("[role=alert]"),
    main = sheet.querySelector(".solid");
  sheet.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const title = input.value.trim();
    if (!title) {
      alert.textContent = say("请输入谱夹名称。", "Enter a name.");
      return input.focus();
    }
    main.disabled = true;
    try {
      await save(title);
    } catch (error) {
      main.disabled = false;
      alert.textContent = friendly(error);
    }
  };
  // With covers to choose from as well, the keyboard would hide them.
  if (extra) return;
  input.focus();
  input.select();
}
const coverGrid = (list, on) =>
  `<div class="covers">${list.map(([id, zh, en]) => `<button type="button" data-cover="${id}" aria-pressed="${id === on}" aria-label="${say(zh, en)}"><img src="./covers/${id}.webp" alt="" loading="lazy">${folderIcon("tick", 24)}</button>`).join("")}</div>`;
// The chosen cover comes first when it is not one of the usual eight.
function usualCovers(on) {
  const ids = coverPicks.includes(on) ? coverPicks : [on, ...coverPicks.slice(0, 7)];
  return ids.map((id) => coverList.find(([c]) => c === id));
}
function allCovers(on, back, pick) {
  const sheet = folderSheet(
    say("选择封面", "Choose a cover"),
    `<div class="scroll" tabindex="0">${coverThemes.map(([zh, en, list]) => `<div class="cover-label">${say(zh, en)}</div>${coverGrid(list, on)}`).join("")}</div>`,
  );
  sheet.classList.add("all-covers");
  const close = sheet.querySelector(".close");
  close.setAttribute("aria-label", say("返回", "Back"));
  close.innerHTML = folderIcon("back", 24);
  sheet.querySelector(".row").prepend(close);
  close.onclick = back;
  for (const b of sheet.querySelectorAll("[data-cover]")) b.onclick = () => pick(b.dataset.cover);
}
function newBinder(name = "", cover = "") {
  // A cover no other binder has yet.
  const used = (allBinders() || []).map(knownCover);
  cover ||= coverPicks.find((id) => !used.includes(id)) || coverPicks[0];
  nameForm(
    say("新建谱夹", "New binder"),
    name,
    say("创建谱夹", "Create binder"),
    (title) => {
      const id = Date.now().toString(36);
      changeBinders((list) => list.push({ id, title, cover, scores: [] }));
      closeFolderSheet();
      location.hash = binderAddress({ id });
    },
    `<div class="cover-label"><span>${say("封面", "Cover")}</span><button type="button" class="see-all">${say("查看全部", "See all")}${folderIcon("next", 16)}</button></div>${coverGrid(usualCovers(cover), cover)}`,
  );
  const sheet = part$(".sheet"),
    typed = () => sheet.querySelector("input").value;
  for (const b of sheet.querySelectorAll("[data-cover]"))
    b.onclick = () => {
      cover = b.dataset.cover;
      for (const x of sheet.querySelectorAll("[data-cover]")) x.setAttribute("aria-pressed", String(x === b));
    };
  sheet.querySelector(".see-all").onclick = () => {
    const kept = typed();
    allCovers(cover, () => newBinder(kept, cover), (id) => newBinder(kept, id));
  };
}
function addScores(binder, list) {
  const others = list.filter(({ id }) => !binder.scores.includes(id));
  if (!others.length) return pickFiles(binder);
  shareSheet(
    say("添加乐谱", "Add scores"),
    `<div class="sheetmenu">${sheetRow("file", "plus", uiText("导入乐谱"), fileNote())}${sheetRow("have", "note", say("从全部乐谱中选择", "Choose from my scores"), say("同一首可以放入多个谱夹", "A score can be in several binders"))}</div>${problem}`,
    { file: () => pickFiles(binder), have: () => chooseScores(binder, others) },
  );
}
const flipRow = (row) => row.setAttribute("aria-pressed", String(row.getAttribute("aria-pressed") !== "true"));
const pickLine = (id, text, on) =>
  `<button type="button" class="pick" aria-pressed="${on}" data-pick="${plain(id)}"><span>${plain(text)}</span>${folderIcon("tick", 18)}</button>`;
const pickedIn = (sheet) => [...sheet.querySelectorAll(".pick[aria-pressed=true]")].map((e) => e.dataset.pick);
function chooseScores(binder, others) {
  const sheet = shareSheet(
    say("选择乐谱", "Choose scores"),
    `<div class="failedlist" tabindex="0">${others.map((e) => pickLine(e.id, e.song.title, false)).join("")}</div>${button("add", "", "solid")}${problem}`,
    { add: () => placeScores(others.filter((e) => pickedIn(sheet).includes(e.id)), (b) => b.id === binder.id || null) },
  );
  const main = sheet.querySelector("[data-do=add]"),
    draw = () => {
      const n = pickedIn(sheet).length;
      main.disabled = !n;
      main.textContent = n ? say(`添加 ${n} 首`, `Add ${countText(n)}`) : say("请选择乐谱", "Choose scores");
    };
  for (const row of sheet.querySelectorAll(".pick")) row.onclick = () => (flipRow(row), draw());
  draw();
}
// belongs: true puts the scores into a binder, false takes them out, null leaves
// it. What singers see follows: out of the shared binder is out of their sight,
// and into it is asked first.
async function placeScores(entries, belongs) {
  const linked = db ? (allBinders() || []).filter((b) => wholeShare(b.id)) : [],
    arrived = [];
  for (const b of linked) {
    const wanted = belongs(b),
      moved = entries.filter(({ id }) => wanted !== null && b.scores.includes(id) !== wanted);
    if (!moved.length) continue;
    if (wanted) arrived.push([b.id, moved]);
    else await setVisible(b.id, moved, false);
  }
  changeBinders((list) => {
    for (const b of list) {
      const wanted = belongs(b);
      if (wanted === null) continue;
      const ids = entries.map(({ id }) => id);
      b.scores = b.scores.filter((id) => !ids.includes(id) || wanted);
      if (wanted) b.scores.push(...ids.filter((id) => !b.scores.includes(id)));
    }
  });
  await showFolder();
  // One shared binder after the other.
  const ask = async () => {
    const [binder, moved] = arrived.shift() || [];
    if (!binder) return showFolder();
    askAccess(moved, ask, binder);
  };
  if (arrived.length) await ask();
}
function placeScore(entry) {
  const binders = allBinders() || [],
    leaving = db ? openHolders(entry.id).filter((b) => isListed(entry.id, b.id)) : [];
  const sheet = shareSheet(
    say("放入谱夹", "Put in binders"),
    `<div class="failedlist" tabindex="0">${binders.map((b) => pickLine(b.id, binderTitle(b), b.scores.includes(entry.id))).join("")}</div>${leaving.length ? `<p>${say(`从${leaving.map((b) => `「${plain(binderTitle(b))}」`).join("")}移出后，团员将无法在分享的谱夹中看到。`, "Singers no longer see it once it leaves the shared binder.")}</p>` : ""}${button("save", say("完成", "Done"), "solid")}${problem}`,
    {
      save: () => {
        const wanted = pickedIn(sheet);
        return placeScores([entry], (b) => wanted.includes(b.id));
      },
    },
  );
  for (const row of sheet.querySelectorAll(".pick")) row.onclick = () => flipRow(row);
}

// One binder -------------------------------------------------------------------
function binderMenu(binder, list) {
  const removable = binder.id !== mainBinder;
  shareSheet(
    plain(binderTitle(binder)),
    `<div class="sheetmenu">${db && list.length ? sheetRow("share", "share", uiText("分享"), say("分享整个谱夹，或选择部分乐谱", "The whole binder, or some of its scores")) : ""}${sheetRow("name", "rename", uiText("重命名"), say("更改谱夹名称", "Change the name of the binder"))}${sheetRow("cover", "picture", say("更换封面", "Change cover"), say("从插画中选择", "Choose a picture"))}${removable ? sheetRow("remove", "trash", say("删除谱夹", "Delete binder"), say("乐谱会保留在「全部乐谱」中", "Its scores stay under Scores"), "trash") : ""}</div>`,
    {
      share: () => {
        closeFolderSheet();
        return startSharing(list, binder.id);
      },
      name: () => renameBinder(binder),
      cover: () => pickCover(binder, list),
      remove: () => deleteBinder(binder),
    },
  );
}
function renameBinder(binder) {
  nameForm(uiText("重命名"), binderTitle(binder), uiText("保存名称"), async (title) => {
    // Singers see the name too, so the server hears of it first.
    if (binder.id === mainBinder && db && mine) {
      await rpc("save_choir_binder", { new_title: title, new_passcode: mine.passcode });
      await refreshMine();
    } else if (db && cloudGroup(binder.id)) {
      await saveGroup(binder, cloudGroup(binder.id).scores, { title });
      await refreshMine();
    }
    changeBinders((list) => (list.find((b) => b.id === binder.id).title = title));
    await showFolder();
  });
}
// The page changes at once. Singers get the new cover too; if that fails now, it
// goes along the next time the binder is shared.
const pickCover = (binder, list) =>
  allCovers(knownCover(binder), () => binderMenu(binder, list), async (cover) => {
    changeBinders((list) => (list.find((b) => b.id === binder.id).cover = cover));
    await showFolder();
    if (!db || !mine) return;
    try {
      if (binder.id === mainBinder) await saveCover(localBinder(mainBinder));
      else if (cloudGroup(binder.id)) await saveGroup(localBinder(binder.id), cloudGroup(binder.id).scores);
      else return;
      await refreshMine();
    } catch {}
  });
function deleteBinder(binder) {
  const linked = db && wholeShare(binder.id);
  shareSheet(
    say("删除谱夹？", "Delete this binder?"),
    `<p>${plain(binderTitle(binder))}<br>${say("仅删除谱夹，其中的乐谱会保留在「全部乐谱」中。", "Only the binder goes. Its scores stay under Scores.")}${linked ? "<br>" + say("分享链接将立即失效，团员无法再打开。", "Its link stops working at once.") : ""}</p>${button("yes", say("删除谱夹", "Delete binder"), "solid remove")}${problem}`,
    {
      yes: async () => {
        if (db && cloudGroup(binder.id)) {
          await rpc("remove_choir_group", { group_local_id: binder.id });
          await refreshMine();
        }
        changeBinders((list) => {
          const i = list.findIndex((b) => b.id === binder.id);
          if (i > 0) list.splice(i, 1);
        });
        closeFolderSheet();
        location.hash = "";
      },
    },
  );
}

// Recent -----------------------------------------------------------------------
// The scores practised, newest first: where each is in the list, and when.
const practised = (list) =>
  (storedList(recentKey) || [])
    .map(({ id, at }) => ({ at, i: list.findIndex((e) => e.id === id) }))
    .filter(({ i }) => i >= 0);
function recentGroups(list, asList, viewSwitch) {
  const today = new Date().setHours(0, 0, 0, 0),
    yesterday = new Date(today).setDate(new Date(today).getDate() - 1),
    groups = [
      [say("今天", "Today"), []],
      [say("昨天", "Yesterday"), []],
      [say("更早", "Earlier"), []],
    ],
    note = (entry) => [placeText(entry.id), barText(entry)].filter(Boolean).join(" · ");
  for (const { i, at } of practised(list)) groups[at >= today ? 0 : at >= yesterday ? 1 : 2][1].push(i);
  return groups
    .filter(([, rows]) => rows.length)
    .map(
      ([title, rows], k) =>
        `<section class="library-group"><div class="row"><h2>${title}</h2>${k ? "" : viewSwitch}</div>${
          asList
            ? // No swipe here: it would delete the score, not the practice.
              rows.map((i) => `<div class="swipeline">${scoreRow(list[i], i, note)}</div>`).join("")
            : `<div class="shelf">${rows.map((i) => shelfTile(list[i], i, note)).join("")}</div>`
        }</section>`,
    )
    .join("");
}
