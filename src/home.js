const desk = document.querySelector("#desk"),
  find = (s) => desk.querySelector(s);
let activeFile;
function showDesk() {
  watchAddress();
  desk.hidden = false;
  const binderLink = find(".binder-trial");
  binderLink.hidden = standalone;
  if (isEnglish) binderLink.href = "./binders.html?lang=en";
  if (shelf)
    shelfList().then((list) => {
      if (!list.length) return;
      binderLink.href = "#binder";
      binderLink.textContent =
        uiText("打开临时谱夹") + " · " + countText(list.length);
    });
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
  if (standalone)
    find(".sharing").closest(".faq").hidden = true;
  if (db)
    find(".sharing").textContent = uiText(
      "目前仅项目所有者可测试。点分享可以复制练习设置，登录曲库后也能主动上传原谱。团员使用前还需开放站点访问并配置团外邮件投递。",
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
    const { added, failed } = await importFiles(files);
    choose.disabled = false;
    notice.textContent = "";
    if (added) {
      history.pushState(null, "", "#binder");
      showFolder(failed);
    } else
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
      activeFile = file;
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
