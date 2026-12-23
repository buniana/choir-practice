// Included only in builds configured with a project URL and publishable key.
// Leaders sign in, name the binder and hand out links, each with its own passcode.
// Singers open a link with that passcode and have no account.
// Everything goes through the functions in supabase/migrations.
async function rpc(name, args) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw error;
  return data;
}

// The owner's binder as the server knows it, kept for the next visit so the page
// does not wait for the network.
const mineKey = "choir:binder";
let account = null,
  mine = null,
  asked = false;
function keepMine(binder) {
  mine = binder;
  try {
    if (account && mine) localStorage.setItem(mineKey, JSON.stringify({ user: account.id, mine }));
    else localStorage.removeItem(mineKey);
  } catch {}
}
async function findAccount() {
  const { data } = await db.auth.getSession();
  account = data.session?.user || null;
  if (!account) return keepMine(null);
  if (mine) return;
  try {
    const kept = JSON.parse(localStorage.getItem(mineKey));
    if (kept.user === account.id) mine = kept.mine;
  } catch {}
}
const refreshMine = async () => keepMine(await rpc("my_choir_binder"));
// Once per visit, after the page is already there.
async function refreshOnce() {
  if (asked || !account) return;
  asked = true;
  const before = JSON.stringify(mine);
  try {
    await refreshMine();
  } catch {
    return;
  }
  if (before !== JSON.stringify(mine) && part$(".veil").hidden && !folder.hidden && !part$(".pickhead")) showFolder();
}
const wholeShare = () => mine?.shares.find((s) => s.whole);
// A binder kept from before links had their own still has the one for all.
const codeOf = (share) => share.passcode || mine.passcode;
const cloudScore = (id) => mine?.scores.find((s) => s.local_id === id);
const isListed = (id) => !!cloudScore(id)?.listed;
const isShared = (id) =>
  (!!wholeShare() && isListed(id)) || !!mine?.shares.some((s) => s.scores.includes(id));
const accessText = (id) =>
  !wholeShare()
    ? isShared(id)
      ? ` · <span class="access">${say("已分享", "Shared")}</span>`
      : ""
    : ` · <span class="access">${isListed(id) ? say("团员可见", "Shared") : say("仅自己可见", "Only you")}</span>`;
const titleOf = (id) => cloudScore(id)?.title || "";
const listedCount = () => mine.scores.filter((s) => s.listed).length;
function shareLabel(share) {
  if (share.whole) return mine.title;
  const [first] = share.scores,
    n = share.scores.length;
  return n === 1 ? titleOf(first) : say(`${titleOf(first)} 等 ${n} 首`, `${titleOf(first)} and ${n - 1} more`);
}
const pickRow = (id, text, on) =>
  `<button type="button" class="pick" aria-pressed="${on}" data-pick="${plain(id)}"><span>${plain(text)}</span>${folderIcon("tick", 18)}</button>`;
function flipPick(row) {
  row.setAttribute("aria-pressed", String(row.getAttribute("aria-pressed") !== "true"));
}
const picked = () => [...folder.querySelectorAll(".pick[aria-pressed=true]")].map((e) => e.dataset.pick);

// Uploading ------------------------------------------------------------------
async function encoded(entry) {
  if (!entry.file)
    throw shownError(say(`「${entry.song.title}」没有保存原文件，请重新导入后再分享。`, `Import “${entry.song.title}” again to share it.`));
  const bytes = new Uint8Array((await keepable(entry.file)).bytes);
  if (bytes.length > 5e6)
    throw shownError(say(`「${entry.song.title}」超过 5 MB，无法分享。`, `“${entry.song.title}” is over 5 MB and cannot be shared.`));
  let text = "";
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
}
async function upload(entries, listed, progress = () => {}) {
  let done = 0;
  for (const entry of entries) {
    progress(++done, entries.length);
    if (cloudScore(entry.id)) {
      if (listed && !isListed(entry.id)) await rpc("list_choir_score", { score_local_id: entry.id, visible: true });
      continue;
    }
    await rpc("add_choir_score", {
      score_local_id: entry.id,
      score_title: entry.song.title,
      score_filename: entry.file?.name?.slice(-200) || "score.mscz",
      score_bars: entry.song.parts[0].length,
      score_parts: entry.song.parts.length,
      score_content: await encoded(entry),
      score_listed: listed,
    });
  }
}

async function replaceInCloud(entry, next) {
  await rpc("replace_choir_score", {
    old_local_id: entry.id,
    score_local_id: next.id,
    score_filename: next.file?.name?.slice(-200) || "score.mscz",
    score_bars: next.song.parts[0].length,
    score_parts: next.song.parts.length,
    score_content: await encoded(next),
  });
}

// Sharing --------------------------------------------------------------------
// What is being shared: { ids, whole, bar }.
async function startSharing() {
  const list = await shelfList();
  if (list.length > 1) return pickScores(list);
  // With one score there is nothing to pick.
  const [{ id, song }] = list,
    shares = mine?.shares || [];
  if (!shares.length) return shareScore(id, song.title);
  if (shares.length === 1) return showShare(shares[0]);
  showLinks();
}
// Picking happens on the shelf itself, so nobody has to match names to covers.
function pickScores(list) {
  const chosen = new Set(),
    // Scores kept private are only shared when picked one by one.
    open = list.filter(({ id }) => !wholeShare() || isListed(id)).map(({ id }) => id),
    has = (ids) => ids.length > 0 && ids.every((id) => chosen.has(id)),
    isWhole = () => chosen.size === list.length || (chosen.size === open.length && has(open)),
    links = mine?.shares.length;
  const content = part$(".content"),
    top = content.querySelector(".row");
  top.className = "pickhead";
  top.innerHTML = `<button type="button" class="every"></button><div><h1 tabindex="-1">${say("选择乐谱", "Choose scores")}</h1><small role="status"></small></div><button type="button" class="stop">${say("取消", "Cancel")}</button>`;
  const resume = content.querySelector(".resume");
  if (resume) resume.inert = true;
  for (const extra of content.querySelectorAll(".mode, .more, .swipe-remove")) extra.remove();
  content.insertAdjacentHTML(
    "beforeend",
    `<div class="pickbar">${problem}${button("go", "", "solid")}${links ? button("links", say("管理分享", "Manage sharing")) : ""}</div>`,
  );
  const every = content.querySelector(".every"),
    go = content.querySelector("[data-do=go]"),
    rows = [...content.querySelectorAll("[data-score]")];
  const draw = () => {
    const n = chosen.size;
    rows.forEach((row) => row.setAttribute("aria-pressed", String(chosen.has(list[row.dataset.score].id))));
    every.textContent = has(open) ? say("取消全选", "Clear all") : say("全选", "All");
    content.querySelector(".pickhead small").textContent = n
      ? say(`已选择 ${n} 首`, `${n} chosen`)
      : say("未选择", "None chosen");
    go.disabled = !n;
    go.textContent = !n
      ? say("请选择乐谱", "Choose scores")
      : isWhole()
        ? say("分享整个谱夹", "Share the binder")
        : n === 1
          ? say("分享这首乐谱", "Share this score")
          : say(`分享 ${n} 首乐谱`, `Share ${n} scores`);
  };
  for (const row of rows) {
    (row.querySelector(".sheetcover") || row).insertAdjacentHTML("beforeend", `<span class="ring">${folderIcon("tick", 16)}</span>`);
    row.onclick = () => {
      const { id } = list[row.dataset.score];
      if (!chosen.delete(id)) chosen.add(id);
      draw();
    };
  }
  every.onclick = () => {
    const all = has(open);
    chosen.clear();
    if (!all) for (const id of open) chosen.add(id);
    draw();
  };
  const stop = async () => {
    await showFolder();
    part$(".share-all")?.focus({ preventScroll: true });
  };
  content.querySelector(".stop").onclick = stop;
  content.onkeydown = (e) => {
    if (e.key === "Escape" && content.querySelector(".pickhead")) stop();
  };
  const alert = content.querySelector(".pickbar .problem");
  go.onclick = async () => {
    alert.textContent = "";
    go.disabled = true;
    try {
      await signThen({ ids: [...chosen], whole: isWhole() });
    } catch (error) {
      alert.textContent = friendly(error);
    }
    go.disabled = !chosen.size;
  };
  if (links) content.querySelector("[data-do=links]").onclick = showLinks;
  draw();
  content.querySelector("h1").focus({ preventScroll: true });
}
async function shareScore(id, title, bar = 0) {
  const from = bar > 1 ? pickRow("bar", say(`从第 ${bar} 小节开始`, `Start at bar ${bar}`), false) : "";
  const sheet = shareSheet(
    say("分享乐谱", "Share score"),
    `<p>${plain(title)}<br>${say("仅分享这首乐谱。", "Only this score is shared.")}</p>${from}${button("go", say("分享这首乐谱", "Share this score"), "solid")}${problem}`,
    { go: () => signThen({ ids: [id], bar: picked().length ? bar : 0 }) },
  );
  for (const row of sheet.querySelectorAll(".pick")) row.onclick = () => flipPick(row);
}
const pendingKey = "choir:sharing";
const returnAddress = () => location.origin + location.pathname;
async function signThen(what) {
  if (account) return create(what);
  let google = false;
  try {
    const reply = await fetch(cloudURL + "/auth/v1/settings", { headers: { apikey: cloudKey } });
    google = !!(await reply.json()).external?.google;
  } catch {}
  shareSheet(
    say("登录后开启分享", "Sign in to share"),
    `<p>${say("登录后可以管理这个谱夹和它的分享链接。团员不用登录，只需要密码。", "Signing in lets you manage this binder and its links. Singers only need the passcode.")}</p>${google ? button("google", say("用 Google 继续", "Continue with Google"), "solid") : ""}${button("email", say("用邮箱继续", "Continue with email"), google ? "" : "solid")}${problem}`,
    {
      google: async () => {
        localStorage.setItem(pendingKey, JSON.stringify(what));
        const { error } = await db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: returnAddress() } });
        if (error) throw error;
      },
      email: () => askEmail(what),
    },
  );
}
function shareForm(title, body, submit) {
  const sheet = folderSheet(title, `<form class="binder-form" novalidate>${body}</form>`),
    form = sheet.querySelector("form"),
    alert = form.querySelector("[role=alert]");
  form.oninput = () => (alert.textContent = "");
  form.onsubmit = async (e) => {
    e.preventDefault();
    const main = form.querySelector(".solid");
    if (main.disabled) return;
    main.disabled = true;
    try {
      await submit(form);
    } catch (error) {
      if (alert.isConnected) alert.textContent = friendly(error);
    } finally {
      main.disabled = false;
    }
  };
  return form;
}
function askEmail(what) {
  const form = shareForm(
    say("用邮箱登录", "Sign in with email"),
    `<label><span>${say("邮箱地址", "Email address")}</span><input type="email" autocomplete="email" enterkeyhint="send" maxlength="254"></label><small role="alert"></small><button class="pill solid">${say("发送登录邮件", "Send email")}</button>`,
    async () => {
      const email = input.value.trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) {
        input.focus();
        throw shownError(say("请检查邮箱格式。", "Please check the address."));
      }
      localStorage.setItem(pendingKey, JSON.stringify(what));
      const { error } = await db.auth.signInWithOtp({ email, options: { emailRedirectTo: returnAddress() } });
      if (error)
        throw shownError(
          error.status === 429
            ? say("发送太频繁，请稍后再试。", "Too many emails. Please wait a while.")
            : say("登录邮件未能发送，请检查邮箱后重试。", "The email could not be sent. Please check the address."),
        );
      askCode(what, email);
    },
  );
  const input = form.querySelector("input");
  input.focus();
}
// Supabase sends a link by default. With an email service of one's own the email
// can carry a code too, so both ways work here.
function askCode(what, email) {
  const form = shareForm(
    say("查看邮件", "Check your email"),
    `<p>${say(`已发送到 ${plain(email)}。请在这台设备上点邮件里的登录链接，再回到这里点「继续」。`, `Sent to ${plain(email)}. Open the link in it on this device, then come back and continue.`)}</p><label><span>${say("邮件里有验证码时，也可以直接输入", "Or enter the code, if there is one")}</span><input inputmode="numeric" autocomplete="one-time-code" maxlength="12"></label><small role="alert"></small><button class="pill solid">${say("继续", "Continue")}</button>`,
    async () => {
      const token = input.value.replace(/\D/g, "");
      if (token) {
        const { error } = await db.auth.verifyOtp({ email, token, type: "email" });
        if (error) {
          input.select();
          throw shownError(say("验证码错误或已过期。", "That code is wrong or has expired."));
        }
      }
      await findAccount();
      if (!account) {
        input.focus();
        throw shownError(say("还没有登录，请先点邮件里的链接。", "Not signed in yet. Open the link in the email first."));
      }
      await signedIn(what);
    },
  );
  const input = form.querySelector("input");
  input.focus();
}
async function signedIn(what) {
  localStorage.removeItem(pendingKey);
  await refreshMine();
  asked = true;
  return create(what);
}
let draftName = "";
async function create(what) {
  if (!mine) await refreshMine();
  if (mine) return confirmShare(what);
  nameBinder(what);
}
function nameBinder(what) {
  const form = shareForm(
    say("分享谱夹", "Share binder"),
    `<label><span>${say("谱夹名称", "Binder name")}</span><input maxlength="40" autocomplete="off" enterkeyhint="next" placeholder="${say("例如：冬季音乐会", "Such as Winter Concert")}" value="${plain(draftName)}"></label><small role="alert"></small><button class="pill solid">${say("下一步", "Next")}</button>`,
    async () => {
      draftName = input.value.trim();
      if (!draftName) {
        input.focus();
        throw shownError(say("请输入谱夹名称。", "Enter a name."));
      }
      setCode(what);
    },
  );
  const input = form.querySelector("input");
  input.addEventListener("input", () => (draftName = input.value));
  input.focus();
}
const codeCells = `<div class="pin"><span></span><span></span><span></span><span></span><input inputmode="numeric" autocomplete="off" aria-label="${say("4 位密码", "4-digit passcode")}"></div><small role="alert"></small>`;
// The four cells are one field. Its caret stays at the end, so tapping any cell
// carries on typing and backspace takes the last digit.
function watchCells(box, changed) {
  const input = box.querySelector(".pin input"),
    cells = [...box.querySelectorAll(".pin span")];
  const paint = () => {
    cells.forEach((cell, i) => {
      cell.textContent = input.value[i] || "";
      cell.classList.toggle("next", i === input.value.length);
      cell.classList.toggle("full", i < input.value.length);
    });
    changed();
  };
  for (const type of ["focus", "click", "pointerup", "keydown"])
    input.addEventListener(type, () => {
      if (type === "keydown" && input.selectionStart !== input.selectionEnd) return;
      input.setSelectionRange(input.value.length, input.value.length);
    });
  // The whole message pasted: take the passcode out of it.
  input.addEventListener("paste", (e) => {
    const code = /(?:密码|passcode)\D{0,3}(\d{4})(?!\d)/i.exec(e.clipboardData?.getData("text") || "")?.[1];
    if (!code || input.readOnly) return;
    e.preventDefault();
    input.value = code;
    input.dispatchEvent(new Event("input"));
  });
  input.addEventListener("input", () => {
    input.value = input.value.replace(/\D/g, "").slice(0, 4);
    box.querySelector(".pin").classList.remove("wrong");
    paint();
  });
  return { input, paint };
}
// With something to share this is the last step before the link; without, it only
// changes the passcode of one link.
function setCode(what, share) {
  // A further link starts with the passcode used last, so one tap is enough.
  const last = what && mine ? mine.passcode : "";
  const text = !what
    ? say("更改后，这个链接的旧密码将失效，请重新分享。其他链接不受影响。", "The old passcode of this link stops working. Share the new one. Other links stay as they are.")
    : last
      ? `${sharedText(what)}<br>${say("已填入上次使用的密码，可以修改。", "This is the passcode you used last. You can change it.")}`
      : say(`团员输入密码后即可打开「${plain(draftName)}」。`, `Singers enter it to open ${plain(draftName)}.`);
  const form = shareForm(
    last ? shareHeading(what) : what ? say("设置密码", "Set a passcode") : say("更改密码", "Change passcode"),
    `<p>${text}</p><div class="row coderow"><span>${what ? say("4 位密码", "4 digits") : say("新密码", "New passcode")}</span><button type="button" class="mode again" hidden></button></div>${codeCells}<button class="pill solid"></button>`,
    async () => {
      if (!input.value) return random();
      // A double tap must not copy before the passcode has been seen.
      if (Date.now() - madeAt < 500) return;
      if (input.value.length < 4) {
        input.focus();
        throw shownError(say("请输入 4 位密码。", "Enter 4 digits."));
      }
      const code = input.value;
      if (what) return publish(what, { title: last ? "" : draftName.trim(), code }, main);
      const change = rpc("set_choir_passcode", { share: share.id, new_passcode: code }).then((binder) => {
        keepMine(binder);
        return shareMessage(mine.shares.find((s) => s.id === share.id));
      });
      await finishCopy(change, () => share.id);
    },
  );
  const main = form.querySelector(".solid"),
    again = form.querySelector(".again");
  let made = "",
    madeAt = 0;
  const { input, paint } = watchCells(form, () => {
    main.textContent = !input.value
      ? say("随机生成", "Generate one")
      : what
        ? say("复制链接和密码", "Copy link and passcode")
        : say("更改并复制", "Change and copy");
    again.textContent = made ? say("重新生成", "Regenerate") : say("随机生成", "Generate one");
    again.hidden = !input.value || input.value !== (made || last);
  });
  const random = () => {
    made = input.value = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, "0");
    madeAt = Date.now();
    paint();
  };
  again.onclick = random;
  input.value = last;
  paint();
  // Nothing has to be typed for a further link, so the keyboard stays away.
  if (!last) input.focus();
}
const shareHeading = (what) => (what.whole ? say("分享谱夹", "Share binder") : say("分享乐谱", "Share score"));
const sharedText = (what) =>
  `${what.whole ? plain(mine.title) + " · " : ""}${countText(what.ids.length)}${what.bar ? " · " + say(`从第 ${what.bar} 小节开始`, `from bar ${what.bar}`) : ""}`;
const sameShare = (what) =>
  mine.shares.find((s) =>
    what.whole ? s.whole : !s.whole && s.scores.length === what.ids.length && s.scores.every((id) => what.ids.includes(id)),
  );
// A link to just this is out already: it keeps its passcode, and one tap uploads
// what is new and copies it.
function confirmShare(what) {
  const share = sameShare(what);
  if (!share) return setCode(what);
  shareSheet(
    shareHeading(what),
    `<div class="row"><b>${say("密码", "Passcode")}</b><b>${codeOf(share)}</b></div><p>${sharedText(what)}</p>${button("go", say("复制链接和密码", "Copy link and passcode"), "solid")}${problem}`,
    { go: () => publish(what, null, part$("[data-do=go]")) },
  );
}
async function publish(what, setup, main) {
  let made;
  const label = main.textContent;
  const work = (async () => {
    if (setup?.title) keepMine(await rpc("save_choir_binder", { new_title: setup.title, new_passcode: setup.code }));
    const entries = (await shelfList()).filter((e) => what.ids.includes(e.id));
    await upload(entries, !!what.whole, (i, n) => {
      main.textContent = say(`正在上传 ${i} / ${n}…`, `Uploading ${i} of ${n}…`);
    });
    made = await rpc("create_choir_share", { score_local_ids: what.whole ? null : what.ids, link_passcode: setup?.code || null });
    await refreshMine();
    return shareMessage(mine.shares.find((s) => s.id === made), what.bar);
  })();
  try {
    await finishCopy(work, () => made, what.bar);
  } finally {
    main.textContent = label;
  }
}
// Safari only copies during a tap, so the clipboard is given the text as a promise
// and waits for it. If that fails the sheet still has a button to copy.
function copyText(promise) {
  try {
    if (window.ClipboardItem && navigator.clipboard?.write)
      return navigator.clipboard
        .write([new ClipboardItem({ "text/plain": promise.then((t) => new Blob([t], { type: "text/plain" })) })])
        .then(() => true, () => false);
  } catch {}
  return promise.then((t) => navigator.clipboard.writeText(t)).then(() => true, () => false);
}
async function finishCopy(work, id, bar) {
  const copying = copyText(work);
  await work;
  const copied = await copying;
  if (folder.classList.contains("over")) part$(".content").replaceChildren();
  else await showFolder();
  showShare(mine.shares.find((s) => s.id === id()), bar);
  if (copied) copiedToast();
}
let toastTimer;
function copiedToast() {
  const toast = part$(".toast");
  toast.innerHTML = folderIcon("tick", 17) + `<span>${uiText("已复制")}</span>`;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 1600);
}
// The link alone opens nothing: the passcode is only in the message around it.
function shareURL(share, bar) {
  const url = new URL(returnAddress());
  url.searchParams.set("s", share.token);
  if (isEnglish) url.searchParams.set("lang", "en");
  if (bar > 1) url.hash = "bar=" + bar;
  return url.href;
}
// One line to paste into a chat. The link goes last so nothing sticks to it.
const shareMessage = (share, bar) =>
  say(
    `【合唱练习】${shareLabel(share)}${bar > 1 ? `，从第 ${bar} 小节开始` : ""}，密码 ${codeOf(share)}，点击链接开始练习：`,
    `[Choir Practice] ${shareLabel(share)}${bar > 1 ? `, from bar ${bar}` : ""}, passcode ${codeOf(share)}. Open to practise: `,
  ) + shareURL(share, bar);
async function copyShare(share, bar) {
  if (await copyText(Promise.resolve(shareMessage(share, bar)))) return copiedToast();
  throw shownError(say("无法复制，请检查浏览器设置。", "Copying was blocked by the browser."));
}
function showShare(share, bar) {
  const n = share.whole ? listedCount() : share.scores.length,
    scope = share.whole
      ? say(`${n} 首 · 之后添加的可单独设置`, `${countText(n)} · you decide for new ones`)
      : n === 1
        ? say("仅这首乐谱", "Only this score")
        : say(`仅所选的 ${n} 首`, `Only these ${n}`);
  shareSheet(
    share.whole ? say("分享谱夹", "Share binder") : say("分享乐谱", "Share score"),
    `<div class="foliohead">${document.querySelector("#folder-cover").innerHTML}<div class="grow"><b>${plain(shareLabel(share))}</b><small>${scope}</small>${bar > 1 ? `<small>${say(`从第 ${bar} 小节开始`, `From bar ${bar}`)}</small>` : ""}</div></div><div class="row"><b>${say("密码", "Passcode")}</b><b>${codeOf(share)}</b></div>${button("copy", say("复制链接和密码", "Copy link and passcode"), "solid")}${button("manage", say("管理分享", "Manage sharing"))}${problem}`,
    { copy: () => copyShare(share, bar), manage: () => manageShare(share) },
  );
}
function manageShare(share) {
  const row = (name, icon, title, note, look = "") =>
    `<button type="button" class="listitem ${look}" data-do="${name}">${folderIcon(icon, 22)}<div class="grow"><b>${title}</b><small>${note}</small></div></button>`;
  shareSheet(
    say("管理分享", "Manage sharing"),
    `<div class="sheetmenu">${row("copy", "link", say("复制链接和密码", "Copy link and passcode"), say("正在分享：", "Sharing: ") + (share.whole ? say("整个谱夹", "the whole binder") : plain(shareLabel(share))))}${row("code", "lock", say("更改密码", "Change passcode"), say("当前密码：", "Current passcode: ") + codeOf(share))}${row("view", "eye", say("预览", "Preview"), say("查看团员看到的页面", "See what singers see"))}${row("out", "out", say("退出登录", "Sign out"), plain(account?.email || ""))}${row("stop", "close", say("关闭分享", "Stop sharing"), say("链接将立即失效", "The link stops working at once"), "trash")}</div>${problem}`,
    {
      copy: () => copyShare(share),
      code: () => setCode(null, share),
      view: () => {
        // Whoever set the passcode does not have to type it.
        try {
          localStorage.setItem(guestKey(share.token), codeOf(share));
        } catch {}
        location.assign(shareURL(share));
      },
      out: async () => {
        await db.auth.signOut({ scope: "local" });
        await findAccount();
        await afterSharing();
      },
      stop: () =>
        shareSheet(
          say("关闭分享？", "Stop sharing?"),
          `<p>${say("链接将立即失效，团员无法再打开。谱夹和乐谱会保留。", "The link stops working at once. The binder and its scores stay.")}</p>${button("sure", say("关闭分享", "Stop sharing"), "solid")}${button("keep", say("取消", "Cancel"))}${problem}`,
          {
            sure: async () => {
              await rpc("stop_choir_share", { share: share.id });
              await refreshMine();
              await afterSharing();
            },
            keep: () => manageShare(share),
          },
        ),
    },
  );
}
const afterSharing = () => (folder.classList.contains("over") ? closeFolderSheet() : showFolder());
// Every link handed out so far. With a single one its own page opens straight away.
function showLinks() {
  const { shares } = mine;
  if (shares.length === 1) return manageShare(shares[0]);
  const sheet = shareSheet(
    say("管理分享", "Manage sharing"),
    `<div class="failedlist" tabindex="0">${shares.map((s, i) => `<button type="button" class="listitem" data-share="${i}"><span class="note">${folderIcon("link", 20)}</span><div class="grow"><b>${plain(shareLabel(s))}</b><small>${s.whole ? say(`整个谱夹 · ${listedCount()} 首`, `Whole binder · ${countText(listedCount())}`) : say("仅包含所选乐谱", "Only the chosen scores")}</small></div>${folderIcon("next", 18)}</button>`).join("")}</div>`,
  );
  for (const row of sheet.querySelectorAll("[data-share]")) row.onclick = () => manageShare(shares[row.dataset.share]);
}

// Who sees a new score ---------------------------------------------------------
// Nothing is uploaded before the owner says so; closing the sheet keeps it private.
function askAccess(entries, done) {
  const finish = async (allowed) => {
    if (allowed.length) {
      await upload(entries.filter((e) => allowed.includes(e.id)), true);
      await refreshMine();
    }
    await done();
  };
  if (entries.length === 1) {
    const [entry] = entries;
    return shareSheet(
      say("允许团员查看？", "Let singers see it?"),
      `${importedCard(entry)}<p>${say("这个谱夹正在分享。允许后，有链接和密码的团员都能看到这首乐谱。", "This binder is shared. Everyone with the link and passcode would see this score.")}</p>${button("yes", say("允许团员查看", "Let singers see it"), "solid")}${button("no", say("仅自己可见", "Only me"))}${problem}`,
      { yes: () => finish([entry.id]), no: () => finish([]) },
    );
  }
  const sheet = shareSheet(
    say("允许团员查看哪些？", "Which can singers see?"),
    `<p>${say("这个谱夹正在分享。请选择团员可以看到的乐谱。", "This binder is shared. Choose what singers can see.")}</p><div class="failedlist" tabindex="0">${entries.map((e) => pickRow(e.id, e.song.title, false)).join("")}</div>${button("yes", "", "solid")}${button("no", say("全部仅自己可见", "Keep all to myself"))}${problem}`,
    { yes: () => finish(picked()), no: () => finish([]) },
  );
  const yes = sheet.querySelector("[data-do=yes]");
  const draw = () => {
    const n = picked().length;
    yes.disabled = !n;
    yes.textContent = n ? say(`允许查看 ${n} 首`, `Share ${countText(n)}`) : say("请选择乐谱", "Choose scores");
  };
  for (const row of sheet.querySelectorAll(".pick")) row.onclick = () => (flipPick(row), draw());
  draw();
}
async function setListed(entry, visible) {
  if (visible) await upload([entry], true);
  else await rpc("list_choir_score", { score_local_id: entry.id, visible: false });
  await refreshMine();
  await showFolder();
}

// Coming back from the sign-in page or the link in the email.
async function finishLogin(code) {
  history.replaceState(null, "", location.pathname);
  let what = null;
  try {
    what = JSON.parse(localStorage.getItem(pendingKey));
  } catch {}
  let failed = !code;
  if (code) {
    const { error } = await db.auth.exchangeCodeForSession(code);
    failed = !!error;
  }
  await findAccount();
  await showFolder();
  if (failed && !account)
    return folderSheet(say("未能登录", "Not signed in"), `<p>${say("登录链接已失效，或打开的浏览器不同。请重新点「分享」。", "The link has expired or opened in another browser. Please tap Share again.")}</p>`);
  if (what?.ids && !folder.hidden)
    try {
      await signedIn(what);
    } catch (error) {
      folderSheet(say("未能继续分享", "Could not continue"), `<p>${friendly(error)}</p>`);
    }
}

// Singers ----------------------------------------------------------------------
const guestKey = (token) => "choir:guest:" + token;
const forgetCode = (token) => localStorage.removeItem(guestKey(token));
function guestPage(html) {
  desk.hidden = true;
  folder.hidden = false;
  closeFolderSheet();
  part$(".device").lang = document.documentElement.lang;
  part$(".content").innerHTML = html;
}
const shareTitle = (d) =>
  d.whole ? d.title : d.count === 1 ? d.first : say(`${d.first} 等 ${d.count} 首`, `${d.first} and ${d.count - 1} more`);
const folderCover = () => document.querySelector("#folder-cover").innerHTML;
function guestMessage(title, text, retry) {
  guestPage(`<div class="unlock">${folderCover()}<h1>${title}</h1><p class="plain">${text}</p>${retry ? `<button type="button" class="pill solid retry">${say("重试", "Try again")}</button>` : ""}</div>`);
  if (retry) part$(".retry").onclick = () => location.reload();
}
const sharePaused = () =>
  guestMessage(say("暂时无法打开", "Paused for now"), say("密码输错次数过多，请 15 分钟后再试。", "Too many wrong passcodes. Try again in 15 minutes."), true);
const shareGone = () => guestMessage(say("链接已失效", "This link has ended"), say("分享已关闭，请联系分享者。", "Sharing was stopped. Ask whoever sent it."));
async function openGuest(token) {
  // Added to the home screen from here, the icon should open this binder.
  document.querySelector("link[rel=manifest]")?.remove();
  watchAddress();
  // Links from before 24 December 2026 carry the passcode: #2468 or #2468.12.
  const [, sent = "", oldBar] = /^#(\d{4})(?:\.(\d{1,5}))?$/.exec(location.hash) || [],
    bar = Number(oldBar || /^#bar=(\d{1,5})$/.exec(location.hash)?.[1] || 0);
  if (sent || bar) history.replaceState(null, "", location.pathname + location.search);
  const song = params.get("song");
  let kept = "";
  try {
    kept = localStorage.getItem(guestKey(token)) || "";
  } catch {}
  guestPage(`<small class="folder-status" role="status">${say("正在打开…", "Opening…")}</small>`);
  try {
    if (kept && !sent) {
      if (song && (await openGuestScore(token, kept, song, {}))) return;
      const data = await rpc("open_choir_share", { link_token: token, code: kept });
      if (data.state === "open") return await guestOpened(token, kept, data, bar);
      if (data.state === "paused") return sharePaused();
      if (data.state === "missing") return shareGone();
      forgetCode(token);
      return askPasscode(token, data, "", bar, say("密码已更改，请输入新密码。", "The passcode has changed."));
    }
    const data = await rpc("open_choir_share", { link_token: token });
    if (data.state === "missing") return shareGone();
    if (data.state === "paused") return sharePaused();
    askPasscode(token, data, sent, bar);
  } catch (error) {
    guestMessage(say("未能打开", "Could not open it"), friendly(error), true);
  }
}
async function guestOpened(token, code, data, bar) {
  try {
    localStorage.setItem(guestKey(token), code);
  } catch {}
  if (!data.whole && data.count === 1) {
    if (!(await openGuestScore(token, code, data.scores[0].id, { single: true, bar }))) shareGone();
    return;
  }
  const facts = (s) => scoreFacts({ song: { parts: Array(s.parts).fill(Array(s.bars)) } });
  guestPage(
    `<div class="foliohead">${folderCover()}<div class="grow"><h1>${plain(shareTitle(data))}</h1><small>${countText(data.count)} · ${say("仅供查看和练习", "To view and practise")}</small></div></div>${data.scores.map((s) => `<button type="button" class="listitem" data-song="${s.id}"><span class="note">${folderIcon("note", 20)}</span><div class="grow"><b>${plain(s.title)}</b><small>${facts(s)}${s.updated ? " · " + say(`${dayText(s.updated)}更新`, `Updated ${dayText(s.updated)}`) : ""}</small></div>${folderIcon("next", 18)}</button>`).join("") || `<p class="plain">${say("谱夹里还没有乐谱。", "There are no scores yet.")}</p>`}`,
  );
  for (const row of folder.querySelectorAll("[data-song]"))
    row.onclick = () => (location.hash = "song=" + row.dataset.song);
}
// A singer keeps the voice, names and speed when the leader replaces a score.
function followVersion(score, song) {
  const key = "choir:guest-score:" + score,
    now = { id: songId(song), names: JSON.stringify(song.names || null) };
  try {
    const before = JSON.parse(localStorage.getItem(key));
    if (before && before.id !== now.id && before.names === now.names) carrySettings(before.id, now.id);
    localStorage.setItem(key, JSON.stringify(now));
  } catch {}
}
async function openGuestScore(token, code, id, options) {
  const data = await rpc("open_choir_score", { link_token: token, score: id, code });
  if (data.state !== "open") return false;
  const bytes = Uint8Array.from(atob(data.content), (c) => c.charCodeAt(0));
  const song = await readScore(new File([bytes], data.filename));
  song.title = data.title;
  followVersion(id, song);
  folder.hidden = true;
  openPlayer(song, options);
  return true;
}
function askPasscode(token, data, sent, bar, note = "") {
  guestPage(
    `<div class="unlock">${folderCover()}<h1>${plain(shareTitle(data))}</h1><p class="plain">${countText(data.count)}${say("乐谱 · 请输入密码", " · Enter the passcode")}</p><form class="binder-form" novalidate>${codeCells}<button class="pill solid">${say("打开", "Open")}</button></form><p class="plain ask">${say("没有密码？请联系分享者。", "No passcode? Ask whoever shared this.")}</p></div>`,
  );
  const page = part$(".unlock"),
    alert = page.querySelector("[role=alert]"),
    main = page.querySelector(".solid");
  alert.textContent = note;
  const { input, paint } = watchCells(page, () => {});
  let opening = false;
  async function open() {
    if (opening) return;
    if (input.value.length < 4) {
      alert.textContent = say("请输入 4 位密码。", "Enter the 4-digit passcode.");
      input.focus();
      return;
    }
    opening = main.disabled = input.readOnly = true;
    try {
      const code = input.value,
        reply = await rpc("open_choir_share", { link_token: token, code });
      if (reply.state === "open") return await guestOpened(token, code, reply, bar);
      if (reply.state === "paused") return sharePaused();
      if (reply.state === "missing") return shareGone();
      input.value = "";
      paint();
      page.querySelector(".pin").classList.add("wrong");
      alert.textContent = say("密码错误，请重试。", "Wrong passcode. Try again.");
    } catch (error) {
      alert.textContent = friendly(error);
    }
    opening = main.disabled = input.readOnly = false;
    input.focus();
  }
  input.addEventListener("input", () => {
    if (input.value) alert.textContent = "";
    if (input.value.length === 4) open();
  });
  page.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    open();
  };
  paint();
  if (!sent) return input.focus();
  // An older link brought the passcode: show it arriving, then open.
  input.readOnly = true;
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const fill = (n) => {
    if (!input.isConnected) return;
    input.value = still ? sent : sent.slice(0, n);
    paint();
    if (input.value.length < 4) setTimeout(fill, 130, n + 1);
    else setTimeout(open, still ? 0 : 350);
  };
  setTimeout(fill, 300, 1);
}
