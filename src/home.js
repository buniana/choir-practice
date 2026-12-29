// Whether a finger or mouse was used last, or the keyboard: see the end of home.css.
const touched = (yes) => document.documentElement.toggleAttribute("data-touch", yes);
addEventListener("pointerdown", () => touched(true), true);
addEventListener("keydown", (e) => !e.metaKey && !e.ctrlKey && !e.altKey && touched(false), true);
const desk = document.querySelector("#desk"),
  find = (s) => desk.querySelector(s);
function showDesk() {
  watchAddress();
  desk.hidden = false;
  // The way in for someone who has shared before and has no scores here yet.
  if (db) {
    find(".account").hidden = false;
    find(".account").onclick = openMe;
    find(".tell").hidden = false;
    find(".tell").onclick = askFeedback;
    fillEmptyShelf();
  }
  if (privateBrowsing) find(".private").lastChild.textContent = uiText(privateNote);
  for (const question of desk.querySelectorAll(".faq button")) {
    const answer = document.getElementById(
      question.getAttribute("aria-controls"),
    );
    question.onclick = () => {
      const opening = question.getAttribute("aria-expanded") !== "true";
      question.setAttribute("aria-expanded", String(opening));
      answer.toggleAttribute("inert", !opening);
    };
  }
  const drop = find(".drop"),
    choose = find(".choose"),
    notice = find(".feedback"),
    picker = q(".file");
  // The demo in one file has no other pages.
  find(".policy-link").hidden = standalone;
  if (isEnglish) find(".policy-link").href = "./privacy-en.html";
  if (standalone)
    find(".sharing").closest(".faq").hidden = true;
  if (db)
    find(".sharing").textContent = uiText(
      "先导入乐谱，再点谱夹旁边的「⋯」，选择「分享」。登录后设置 4 位密码，把链接和密码发给团员。团员不用登录，在手机上打开链接、输入密码就能练习。",
    );
  if (window.matchMedia?.("(pointer:coarse)").matches)
    find("strong").textContent = uiText("导入 MuseScore 乐谱");
  function enter(song) {
    if (!standalone)
      history.pushState(null, "", "#id=" + songId(song));
    openPlayer(song);
  }
  find(".example").onclick = () => enter(demo());
  if (local?.parts?.length) {
    find(".recent").hidden = false;
    find(".recent b").textContent = local.title;
    find(".recent button").onclick = () => enter(local);
  }
  async function keep(files) {
    if (!files.length || choose.disabled) return;
    if (!shelf) return preview(files[0]);
    choose.disabled = true;
    notice.textContent = uiText("正在读谱…");
    const { added, failed, clashes } = await importFiles(files);
    choose.disabled = false;
    notice.textContent = "";
    if (added.length || clashes.length) {
      // The first scores are shown in the binder they went into.
      const [first] = allBinders() || [];
      if (first) history.replaceState(null, "", binderAddress(first));
      showFolder({ added, failed, clashes });
    }
    else
      notice.textContent = failed
        .map(([name, why]) => (failed.length > 1 ? name + "：" : "") + why)
        .join(" ");
  }
  async function preview(file) {
    if (!file || choose.disabled) return;
    choose.disabled = true;
    notice.textContent = uiText("正在读谱…");
    try {
      if (!/\.(msc[zx]|musicxml|mxl|xml)$/i.test(file.name))
        throw Error(uiText("请选择 MuseScore 或 MusicXML 格式的乐谱。"));
      const song = await readScore(file);
      try {
        localStorage.setItem(localKey, JSON.stringify(song));
      } catch {
        if (!standalone)
          throw Error(uiText("无法保存乐谱，请检查浏览器的存储空间。"));
      }
      enter(song);
    } catch (e) {
      notice.textContent = importMessage(e);
    } finally {
      choose.disabled = false;
    }
  }
  drop.onclick = () => {
    if (choose.disabled) return;
    picker.value = "";
    picker.click();
  };
  picker.multiple = !!shelf;
  picker.onchange = () => keep([...picker.files]);
  drop.ondragover = (e) => {
    e.preventDefault();
    drop.classList.add("over");
  };
  drop.ondragleave = (e) => {
    if (!drop.contains(e.relatedTarget)) drop.classList.remove("over");
  };
  drop.ondrop = (e) => {
    e.preventDefault();
    drop.classList.remove("over");
    keep([...e.dataTransfer.files]);
  };
}
