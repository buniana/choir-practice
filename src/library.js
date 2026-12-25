// Imported scores stay on this device in IndexedDB, with the original file kept
// for sharing later. Without IndexedDB the app keeps only the last score.
let shelf = null,
  privateBrowsing = false;
const settle = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
async function openShelf() {
  if (standalone || !window.indexedDB) return;
  try {
    const request = indexedDB.open("choir", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("scores", { keyPath: "id" });
    shelf = await settle(request);
    privateBrowsing = await refusesFiles();
    // The one score older versions kept.
    if (local?.parts?.length && !(await shelfGet(songId(local))))
      await shelfAdd(local, null);
  } catch {
    shelf = null;
  }
}
// Safari says nowhere that a page is private, but only then does it refuse to
// store a file. The trial is always undone, so it never leaves anything behind.
function refusesFiles() {
  return new Promise((resolve) => {
    try {
      const store = scores("readwrite"),
        trial = store.put({ id: "private-check", file: new File(["1"], "1") });
      trial.onsuccess = () => {
        store.transaction.abort();
        resolve(false);
      };
      trial.onerror = () => resolve(trial.error?.name === "UnknownError");
    } catch {
      resolve(false);
    }
  });
}
const privateNote = "无痕浏览不会保留乐谱，如需保存请关闭无痕浏览";
const scores = (mode) => shelf.transaction("scores", mode).objectStore("scores");
const shelfGet = (id) => settle(scores("readonly").get(id));
async function shelfList() {
  const list = await settle(scores("readonly").getAll());
  return list.sort((a, b) => a.added - b.added);
}
// Safari's private browsing refuses to store a File, so keep its bytes.
// A real File is told apart by arrayBuffer(): newer ones also have a bytes() method.
const keepable = async (file) =>
  typeof file.arrayBuffer === "function"
    ? { name: file.name, type: file.type || "", bytes: await file.arrayBuffer() }
    : file;
async function shelfAdd(song, file) {
  const id = songId(song),
    old = await shelfGet(id);
  // A name the user chose survives importing the same score again.
  if (old) song.title = old.song.title;
  const original = file && (await keepable(file));
  const store = scores("readwrite");
  store.put({ ...old, id, song, file: original || old?.file || null, added: old?.added || Date.now() });
  await new Promise((resolve, reject) => {
    store.transaction.oncomplete = resolve;
    store.transaction.onabort = store.transaction.onerror = () =>
      reject(Error("浏览器无法保存乐谱，请检查可用空间和存储设置。"));
  });
  fileScore(id, !old);
  return id;
}
async function shelfRename(entry, title) {
  entry.song.title = title;
  await settle(scores("readwrite").put(entry));
  if (local && songId(local) === entry.id) {
    local.title = title;
    rememberLast(local);
  }
}
async function shelfRemove(ids) {
  const store = scores("readwrite");
  for (const id of ids) store.delete(id);
  await new Promise((resolve, reject) => {
    store.transaction.oncomplete = resolve;
    store.transaction.onabort = () => reject(store.transaction.error);
  });
  forgetScores(ids);
  if (local && ids.includes(songId(local))) {
    localStorage.removeItem(localKey);
    local = null;
  }
}
// The home page resumes this one. The shelf already holds it, so a full
// localStorage is no reason to stop.
function rememberLast(song) {
  try {
    localStorage.setItem(localKey, JSON.stringify(song));
  } catch {
    try {
      localStorage.removeItem(localKey);
    } catch {}
  }
}
// Reads every file and keeps what works. Returns the files that did not.
async function importFiles(files) {
  const failed = [],
    clashes = [],
    added = new Set(),
    before = await shelfList();
  for (const file of files)
    try {
      if (!/\.(msc[zx]|musicxml|mxl|xml)$/i.test(file.name))
        throw Error("请选择 MuseScore 或 MusicXML 格式的乐谱。");
      const song = await readScore(file),
        original = await keepable(file),
        twin = before.find((e) => e.id === songId(song)),
        entry = twin || before.find((e) => sameName(e, song, file));
      if (entry && !(twin && (await sameScore(twin, song, original)))) {
        clashes.push({ entry, song, file: original });
        continue;
      }
      added.add(await shelfAdd(song, file));
      rememberLast(song);
    } catch (error) {
      failed.push([file.name, importMessage(error)]);
    }
  return { added: [...added], failed, clashes };
}
