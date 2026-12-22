root.style.setProperty("--rail-height", Math.min(pages * 12, 210) + "px");
q(".rail").hidden = pages < 2;
try {
  restore(JSON.parse(localStorage.getItem(storageKey)));
  const voice = Number(localStorage.getItem("choir:voice"));
  if (voices[voice]) part = voice;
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
  pos = (begin - 1) * 16;
  browsing = null;
  loop = Number.isInteger(end) && end >= begin && end <= barCount;
  left = begin - 1;
  right = loop ? end : begin;
  manual = Number.isInteger(speed) && speed >= 30 && speed <= 240;
  if (manual) bpm = speed;
  save();
  if (!shared)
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
      if (err.name !== "AbortError") info(err.message || "请稍后重试。");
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
  history.replaceState(null, "", location.pathname + location.search);
  location.reload();
}
const picker = q(".file");
function selectFile() {
  picker.value = "";
  picker.onchange = async () => {
    const f = picker.files[0];
    if (!f) return;
    const status = info("正在读谱…");
    try {
      const imported = await readScore(f);
      if (
        params.has("bar") &&
        params.get("id") !== "demo" &&
        !project &&
        songId(imported) !== params.get("id")
      )
        throw Error("这份谱和链接中的版本不一致。请重新选择。");
      try {
        localStorage.setItem(localKey, JSON.stringify(imported));
      } catch {
        throw Error("浏览器无法保存乐谱，请检查可用空间和存储设置。");
      }
      if (project || !params.has("bar") || params.get("id") === "demo") {
        history.replaceState(null, "", "#id=" + songId(imported));
        location.reload();
      } else location.reload();
    } catch (e) {
      status.textContent = e.message;
    }
  };
  picker.click();
}
function library() {
  panelTitle("我的乐谱", q(".library"));
  info("选择「文件」里的 .mscz 或 .mscx。当前支持 4/4 拍的四声部合唱谱。");
  action("打开本机乐谱", selectFile, true);
  info("只在本机保存最近导入的一首，新谱会替换旧谱。");
  action("回到首页", home);
  if (!song.demo)
    action("试听示例《晚风里的歌》", () => {
      location.hash = "id=demo&bar=1";
    });
  if (local)
    action("清除本机保存的乐谱", () => {
      localStorage.removeItem(localKey);
      home();
    });
}
q(".library").onclick = library;
const settings = new URLSearchParams();
function practiceURL(projectId) {
  settings.set("id", id);
  settings.set("bar", loop ? left + 1 : Math.floor(pos / 16) + 1);
  if (loop) settings.set("end", right);
  else settings.delete("end");
  if (manual) settings.set("bpm", bpm);
  else settings.delete("bpm");
  if (projectId) settings.set("project", projectId);
  else settings.delete("project");
  const url = new URL(location.pathname, location.origin);
  url.hash = settings.toString();
  return url.href;
}
function offerLink(projectId) {
  const link = practiceURL(projectId);
  const copy = action(
    "复制练习链接",
    async () => {
      try {
        await navigator.clipboard.writeText(link);
        if (closing || cover.hidden || !copy.isConnected) return;
        clearTimeout(copyTimer);
        q(".copy-toast span").textContent = "已复制";
        q(".copy-toast").classList.add("visible");
        copyTimer = setTimeout(hideCopyNotice, 1600);
      } catch {
        if (closing || cover.hidden || !copy.isConnected) return;
        hideCopyNotice();
        const f =
          choices.querySelector(".copy-fallback") || field("长按复制链接");
        f.className = "copy-fallback";
        copy.after(f);
        f.readOnly = true;
        f.value = link;
        f.select();
      }
    },
    true,
  );
  if (navigator.share) action("分享给…", () => navigator.share({ url: link }));
}
function share() {
  panelTitle("分享练习", q(".share"));
  info(
    (loop
      ? "循环第 " + describe(left, right) + " 小节"
      : "从第 " + (Math.floor(pos / 16) + 1) + " 小节开始") +
      " · " +
      (manual ? bpm + " BPM" : "跟随原谱速度"),
  );
  info(
    shared
      ? "只有获准的成员才能打开团内谱。"
      : song.demo
        ? "链接打开示例曲目，保留对方的声部。"
        : "链接只带练习设置。对方需要在自己的设备上打开同一份谱。",
  );
  offerLink(shared?.id);
  if (db)
    cloudPanel({
      db,
      shared,
      song,
      action,
      info,
      field,
      practiceURL,
      home,
      share,
      root,
      choices,
    });
}
q(".share").onclick = share;
if (project && !shared) {
  panelTitle("团内乐谱", q(".share"));
  info(
    db
      ? "请用获准的邮箱登录。如果已登录，请团长检查名单。"
      : "此页面尚未连接团内曲库。",
  );
  if (db)
    cloudPanel({ db, action, info, field, home, root, choices, pending: true });
  action("回到本机练习", home);
} else if (params.has("id") && params.get("id") !== id) {
  panelTitle("打开练习链接", q(".library"));
  info("需要在这台设备上选择相同版本的 MuseScore 乐谱，再跳到指定小节。");
  action("选择对应的本机乐谱", selectFile, true);
  action("忽略链接", home);
}
