const desk = document.querySelector("#desk"),
  find = (s) => desk.querySelector(s);
let activeFile;
function showDesk() {
  desk.hidden = false;
  const drop = find(".drop"),
    choose = find(".choose"),
    notice = find(".feedback"),
    picker = q(".file");
  if (db)
    find(".sharing").textContent =
      "预览时点分享，登录后明确选择上传原谱，再添加获准的邮箱。复制链接给团员即可。成员还需要有站点访问权限。";
  if (window.matchMedia?.("(pointer:coarse)").matches)
    find("strong").textContent = "导入 MuseScore 乐谱";
  function enter(song) {
    history.pushState(null, "", "#id=" + songId(song));
    openPlayer(song);
  }
  find(".example").onclick = () => enter(demo());
  if (local?.parts?.length === 4) {
    find(".recent").hidden = false;
    find(".recent b").textContent = local.title;
    find(".recent button").onclick = () => enter(local);
  }
  async function preview(file) {
    if (!file || choose.disabled) return;
    choose.disabled = true;
    notice.textContent = "正在读谱…";
    try {
      if (!/\.msc[zx]$/i.test(file.name))
        throw Error("请选择 .mscz 或 .mscx 格式的乐谱。");
      const song = await readScore(file);
      try {
        localStorage.setItem(localKey, JSON.stringify(song));
      } catch {
        throw Error("无法保存乐谱，请检查浏览器的存储空间。");
      }
      activeFile = file;
      enter(song);
    } catch (e) {
      notice.textContent = e.message;
    } finally {
      choose.disabled = false;
    }
  }
  choose.onclick = () => {
    picker.value = "";
    picker.click();
  };
  picker.onchange = () => preview(picker.files[0]);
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
    preview(e.dataTransfer.files[0]);
  };
}
