root.style.setProperty("--rail-height", Math.min(pages * 12, 210) + "px");
q(".rail").hidden = pages < 2;
try {
  restore(JSON.parse(localStorage.getItem(storageKey)));
  // The same part in another score is found by its name, never by its position.
  const known = localStorage.getItem("choir:voice-name"),
    same = standardNames.indexOf(known);
  if (!voiced && same >= 0 && same === standardNames.lastIndexOf(known)) {
    part = same;
    voiced = true;
  }
} catch {}
const begin = Number(params.get("bar")),
  end = Number(params.get("end")),
  speed = Number(params.get("bpm"));
if (
  params.get("id") === id &&
  (!project || shared) &&
  Number.isInteger(begin) &&
  begin >= 1 &&
  begin <= barCount
) {
  pos = starts[begin - 1];
  browsing = null;
  loop = Number.isInteger(end) && end >= begin && end <= barCount;
  left = begin - 1;
  right = loop ? end : begin;
  manual = Number.isInteger(speed) && speed >= 30 && speed <= 240;
  if (manual) bpm = speed;
  save();
  if (!shared && !standalone)
    history.replaceState(
      null,
      "",
      location.pathname + location.search + ("#id=" + id),
    );
}
draw();
window.addEventListener("pagehide", save);
window.addEventListener("hashchange", () => location.reload());
const choices = q(".choices");
function panelTitle(title, button) {
  if (playing) {
    playing = false;
    change();
  }
  opener = button;
  q(".sheet strong").textContent = title;
  q(".tempo-panel").hidden = true;
  choices.replaceChildren();
  showSheet();
  q(".sheet button").focus({ preventScroll: true });
}
function info(msg) {
  const p = document.createElement("p");
  p.textContent = msg;
  choices.append(p);
  return p;
}
function action(label, handler, primary = false) {
  const b = document.createElement("button");
  b.textContent = label;
  if (primary) b.classList.add("primary");
  b.onclick = async () => {
    b.disabled = true;
    try {
      await handler();
    } catch (err) {
      if (err.name !== "AbortError")
        info(err.message || uiText("请稍后重试。"));
    } finally {
      b.disabled = false;
    }
  };
  choices.append(b);
  return b;
}
function field(label, type = "text") {
  const f = document.createElement("input");
  f.type = type;
  f.placeholder = label;
  f.setAttribute("aria-label", label);
  choices.append(f);
  return f;
}
function home() {
  if (standalone) {
    if (location.hash) location.hash = "";
    else location.reload();
    return;
  }
  history.replaceState(null, "", location.pathname + location.search);
  location.reload();
}
const picker = q(".file");
function selectFile() {
  picker.value = "";
  picker.multiple = false;
  picker.onchange = async () => {
    const f = picker.files[0];
    if (!f) return;
    const status = info(uiText("正在读谱…"));
    try {
      const imported = await readScore(f);
      if (
        params.has("bar") &&
        params.get("id") !== "demo" &&
        !project &&
        songId(imported) !== params.get("id")
      )
        throw Error(uiText("这份谱和链接中的版本不一致。请重新选择。"));
      if (shelf) await shelfAdd(imported, f);
      try {
        if (shelf) rememberLast(imported);
        else localStorage.setItem(localKey, JSON.stringify(imported));
      } catch {
        throw Error(uiText("浏览器无法保存乐谱，请检查可用空间和存储设置。"));
      }
      if (project || !params.has("bar") || params.get("id") === "demo") {
        if (standalone) {
          location.hash = "id=" + songId(imported);
          return;
        }
        history.replaceState(null, "", "#id=" + songId(imported));
        location.reload();
      } else location.reload();
    } catch (e) {
      status.textContent = importMessage(e);
    }
  };
  picker.click();
}
function library() {
  panelTitle(uiText("我的乐谱"), q(".library"));
  info(
    uiText("选择「文件」里的 MuseScore 或 MusicXML 乐谱。"),
  );
  action(uiText("打开本机乐谱"), selectFile, true);
  info(uiText("只在本机保存最近导入的一首，新谱会替换旧谱。"));
  action(isEnglish ? "切换到中文" : "Switch to English", switchLanguage);
  action(uiText("回到首页"), home);
  if (!song.demo)
    action(uiText("试听示例《晚风里的歌》"), () => {
      location.hash = "id=demo&bar=1";
    });
  if (local)
    action(uiText("清除本机保存的乐谱"), () => {
      localStorage.removeItem(localKey);
      home();
    });
}
q(".library").onclick = library;
const settings = new URLSearchParams();
function practiceURL(projectId) {
  settings.set("id", id);
  settings.set("bar", loop ? left + 1 : barAt(pos) + 1);
  if (loop) settings.set("end", right);
  else settings.delete("end");
  if (manual) settings.set("bpm", bpm);
  else settings.delete("bpm");
  if (projectId) settings.set("project", projectId);
  else settings.delete("project");
  const url = new URL(location.pathname, location.origin);
  if (binderTrial)
    for (const name of ["fromBinder", "binderView", "paperPage"])
      if (pageParams.has(name)) url.searchParams.set(name, pageParams.get(name));
  if (isEnglish) url.searchParams.set("lang", "en");
  url.hash = settings.toString();
  return url.href;
}
function offerLink(projectId) {
  const link = practiceURL(projectId);
  const copy = action(
    uiText("复制练习链接"),
    async () => {
      try {
        await navigator.clipboard.writeText(link);
        if (closing || cover.hidden || !copy.isConnected) return;
        showNotice(uiText("已复制"));
      } catch {
        if (closing || cover.hidden || !copy.isConnected) return;
        hideNotice();
        const f =
          choices.querySelector(".copy-fallback") ||
          field(uiText("长按复制链接"));
        f.className = "copy-fallback";
        copy.after(f);
        f.readOnly = true;
        f.value = link;
        f.select();
      }
    },
    true,
  );
  if (navigator.share)
    action(uiText("分享给…"), () => navigator.share({ url: link }));
}
function share() {
  panelTitle(uiText("分享练习"), q(".share"));
  info(
    (loop
      ? uiText("循环第 ") + describe(left, right) + uiText(" 小节")
      : uiText("从第 ") + (barAt(pos) + 1) + uiText(" 小节开始")) +
      " · " +
      (manual ? bpm + " BPM" : uiText("跟随原谱速度")),
  );
  info(
    shared
      ? uiText("只有获准的成员才能打开团内谱。")
      : song.demo || song.demoId
        ? uiText("链接打开示例曲目，保留对方的声部。")
        : uiText("链接只带练习设置。对方需要在自己的设备上打开同一份谱。"),
  );
  offerLink(shared?.id);
  if (db && !binderTrial)
    cloudPanel({
      db,
      shared,
      song,
      action,
      info,
      field,
      validateEmail,
      practiceURL,
      home,
      share,
      root,
      choices,
    });
}
q(".share").onclick = share;
if (project && !shared) {
  panelTitle(uiText("团内乐谱"), q(".share"));
  info(
    db
      ? uiText("请用获准的邮箱登录。如果已登录，请团长检查名单。")
      : uiText("此页面尚未连接团内曲库。"),
  );
  if (db)
    cloudPanel({
      db,
      action,
      info,
      field,
      validateEmail,
      home,
      root,
      choices,
      pending: true,
    });
  action(uiText("回到本机练习"), home);
} else if (params.has("id") && params.get("id") !== id) {
  panelTitle(uiText("打开练习链接"), q(".library"));
  info(
    uiText("需要在这台设备上选择相同版本的 MuseScore 乐谱，再跳到指定小节。"),
  );
  action(uiText("选择对应的本机乐谱"), selectFile, true);
  action(uiText("忽略链接"), home);
}
