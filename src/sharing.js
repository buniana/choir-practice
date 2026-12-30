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
// The sign-in has to be renewed every hour. When that fails for want of a network,
// as on a computer that has just woken up, Supabase says there is no session but
// keeps it: whoever it belongs to is still signed in. A sign-in that really ended
// is removed from the storage.
function keptAccount() {
  try {
    return JSON.parse(localStorage.getItem(`sb-${new URL(cloudURL).hostname.split(".")[0]}-auth-token`)).user || null;
  } catch {}
  return null;
}
// Scores are on the device with or without an account, so little else tells the two
// apart: signed in, 我的 is in the navigation, and on the import page, which has none,
// the person at the top right is filled.
const accountLabel = () => (account ? say("我的，已登录", "Me, signed in") : say("我的", "Me"));
function paintAccount() {
  document.documentElement.toggleAttribute("data-signed-in", !!account);
  for (const b of document.querySelectorAll(".account")) b.setAttribute("aria-label", accountLabel());
}
async function findAccount() {
  // Without a network Supabase keeps trying for half a minute. Nobody waits for that:
  // the page goes on with who is known, and hears of it if the sign-in has ended.
  const session = await Promise.race([
    db.auth.getSession().then(({ data }) => data.session, () => null),
    new Promise((done) => setTimeout(done, 2500, null)),
  ]);
  account = session?.user || keptAccount();
  paintAccount();
  if (!account) {
    inbox = null;
    return keepMine(null);
  }
  if (mine) return;
  try {
    const kept = JSON.parse(localStorage.getItem(mineKey));
    if (kept.user === account.id) mine = kept.mine;
  } catch {}
}
// Signed in from another tab, or gone back to a page from before: it is drawn again
// with the account. With a sheet open someone is in the middle of something.
const isIdle = () => !folder.hidden && !pageParams.has("s") && part$(".veil").hidden && !part$(".pickhead");
async function noticeAccount() {
  if (account || !keptAccount()) return;
  await findAccount();
  if (account && isIdle()) await showFolder();
}
async function noticeEnd() {
  if (!account || keptAccount()) return;
  account = null;
  paintAccount();
  keepMine(null);
  if (isIdle()) await showFolder();
}
// Not at once: Supabase must not be called from inside its own event.
db.auth.onAuthStateChange((event) => setTimeout(event === "SIGNED_OUT" ? noticeEnd : noticeAccount));
addEventListener("storage", noticeAccount);
addEventListener("pageshow", (e) => e.persisted && noticeAccount());
async function refreshMine() {
  const { data, error } = await db.rpc("my_choir_binders");
  // Before 005_binders.sql has run there is only the first binder to know about.
  if (error?.code === "PGRST202") return keepMine(await rpc("my_choir_binder"));
  if (error) throw error;
  keepMine(data);
  return adoptLooks();
}
// A name or cover changed on another device comes here too. What the server said
// last time is kept, so a change made here that has not reached it yet stays.
const looksKey = "choir:binder-looks";
function adoptLooks() {
  if (!mine || !account || !allBinders()) return false;
  const usual = { title: ["我的乐谱", "My scores"], cover: ["07"] },
    looks = {};
  let kept, changed = false;
  try {
    kept = JSON.parse(localStorage.getItem(looksKey));
  } catch {}
  const seen = (kept?.user === account.id && kept.looks) || {};
  changeBinders((list) => {
    for (const cloud of [{ local_id: mainBinder, title: mine.title, cover: mine.cover }, ...(mine.binders || [])]) {
      looks[cloud.local_id] = { title: cloud.title, cover: cloud.cover };
      const here = list.find((b) => b.id === cloud.local_id),
        before = seen[cloud.local_id];
      if (!here) continue;
      for (const part of ["title", "cover"]) {
        const isNews = before ? cloud[part] !== before[part] : !usual[part].includes(cloud[part]);
        if (!cloud[part] || !isNews || here[part] === cloud[part]) continue;
        here[part] = cloud[part];
        changed = true;
      }
    }
  }, true);
  try {
    localStorage.setItem(looksKey, JSON.stringify({ user: account.id, looks }));
  } catch {}
  return changed;
}
// Once per visit, after the page is already there.
async function refreshOnce() {
  if (asked || !account) return;
  asked = true;
  const before = JSON.stringify(mine);
  let changed;
  try {
    changed = await refreshMine();
  } catch {
    return;
  }
  if ((changed || before !== JSON.stringify(mine)) && part$(".veil").hidden && !folder.hidden && !part$(".pickhead")) await showFolder();
  bringQuietly();
}
const wholeShare = (binder = mainBinder) => mine?.shares.find((s) => s.whole && (s.binder || mainBinder) === binder);
const cloudGroup = (binder) => mine?.binders?.find((b) => b.local_id === binder);
const localBinder = (id) => allBinders()?.find((b) => b.id === id);
// The binders of a score that singers have a link to.
const openHolders = (id) => holders(id).filter((b) => wholeShare(b.id));
// A binder kept from before links had their own still has the one for all.
const codeOf = (share) => share.passcode || mine.passcode;
const cloudScore = (id) => mine?.scores.find((s) => s.local_id === id);
// What the link to a binder shows of it.
const isListed = (id, binder = mainBinder) =>
  binder === mainBinder ? !!cloudScore(id)?.listed : !!cloudGroup(binder)?.scores.includes(id);
const isShared = (id) =>
  !!mine?.shares.some((s) => (s.whole ? isListed(id, s.binder) : s.scores.includes(id)));
const accessText = (id, binder = holders(id).length > 1 ? "" : holders(id)[0]?.id || "") =>
  !binder || !wholeShare(binder)
    ? isShared(id)
      ? ` · <span class="access">${say("已分享", "Shared")}</span>`
      : ""
    : ` · <span class="access">${isListed(id, binder) ? say("团员可见", "Shared") : say("仅自己可见", "Only you")}</span>`;
const titleOf = (id) => cloudScore(id)?.title || "";
const listedCount = (binder = mainBinder) =>
  binder === mainBinder ? mine.scores.filter((s) => s.listed).length : cloudGroup(binder).scores.length;
const cloudTitle = (binder = mainBinder) => (binder === mainBinder ? mine.title : cloudGroup(binder).title);
function shareLabel(share) {
  if (share.whole) return cloudTitle(share.binder);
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

// What singers see of a binder, from now on: the scores go up first if they have to.
async function saveGroup(binder, scores, changes = {}) {
  const { title, cover } = { title: binderTitle(binder), cover: knownCover(binder), ...changes };
  await rpc("save_choir_group", { group_local_id: binder.id, new_title: title, new_cover: cover, score_local_ids: scores });
}
async function setVisible(id, entries, visible) {
  const ids = entries.map((e) => e.id);
  if (id === mainBinder) {
    if (visible) await upload(entries, true);
    else
      for (const one of ids)
        if (isListed(one)) await rpc("list_choir_score", { score_local_id: one, visible: false });
  } else {
    if (visible) await upload(entries, false);
    const others = cloudGroup(id).scores.filter((one) => !ids.includes(one));
    await saveGroup(localBinder(id), visible ? [...others, ...ids] : others);
  }
  await refreshMine();
}

// Sharing --------------------------------------------------------------------
// What is being shared: { ids, whole, binder }.
async function startSharing(list, binder) {
  if (list.length > 1) return pickScores(list, binder);
  // With one score there is nothing to pick, but it is still the binder that is shared.
  return shareBinder(list, binder);
}
function shareBinder(list, binder) {
  const whole = wholeShare(binder);
  return whole ? showShare(whole) : share({ ids: list.map(({ id }) => id), whole: true, binder });
}
// Straight on to the next step: sign in, set a passcode, or copy the link there is.
let starting = false;
async function share(what) {
  if (starting) return;
  starting = true;
  try {
    await signThen(what);
  } catch (error) {
    shareSheet(
      what.whole ? say("分享谱夹", "Share binder") : say("分享乐谱", "Share score"),
      `<p role="alert">${friendly(error)}</p>${button("go", say("重试", "Try again"), "solid")}`,
      { go: () => share(what) },
    );
  } finally {
    starting = false;
  }
}
const shareScore = (id) => share({ ids: [id] });
// Picking happens on the shelf itself, so nobody has to match names to covers.
function pickScores(list, binder) {
  const chosen = new Set(),
    // Scores kept private are only shared when picked one by one.
    open = list.filter(({ id }) => !wholeShare(binder) || isListed(id, binder)).map(({ id }) => id),
    has = (ids) => ids.length > 0 && ids.every((id) => chosen.has(id)),
    isWhole = () => chosen.size === list.length || (chosen.size === open.length && has(open)),
    links = mine?.shares.length;
  const content = part$(".content"),
    top = content.querySelector(".row");
  top.className = "pickhead";
  top.innerHTML = `<button type="button" class="every"></button><div><h1 tabindex="-1">${say("选择乐谱", "Choose scores")}</h1><small role="status"></small></div><button type="button" class="stop">${say("取消", "Cancel")}</button>`;
  part$(".nav").hidden = true;
  content.querySelector(".foliohead")?.remove();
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
      await signThen({ ids: [...chosen], whole: isWhole(), binder });
    } catch (error) {
      alert.textContent = friendly(error);
    }
    go.disabled = !chosen.size;
  };
  if (links) content.querySelector("[data-do=links]").onclick = () => showLinks();
  draw();
  content.querySelector("h1").focus({ preventScroll: true });
}
const pendingKey = "choir:sharing";
const returnAddress = () => location.origin + location.pathname;
// The policy has to be ticked before signing in, once on each device and again
// when it changes. The date comes from src/privacy.js.
const agreedKey = "choir:agreed";
function hasAgreed() {
  try {
    return localStorage.getItem(agreedKey) === policyDate;
  } catch {}
  return false;
}
const policyPage = isEnglish ? "./privacy-en.html" : "./privacy.html";
// Google refuses to sign anyone in inside WeChat's own browser.
const inWeChat = /MicroMessenger/i.test(navigator.userAgent);
const googleButton = () =>
  `<button type="button" class="pill google" data-do="google"><img src="./google.webp" alt="">${say("用 Google 继续", "Continue with Google")}</button>`;
// From a sheet the policy opens beside the page, so that nothing chosen is lost.
const agreeLine = (aside = "") =>
  `<div class="agree"><label><input type="checkbox" aria-label="${say("同意隐私政策", "Agree to the privacy policy")}"${hasAgreed() ? " checked" : ""}><i>${folderIcon("tick", 14)}</i></label><span>${say("我已阅读并同意", "I have read and agree to the ")}<a href="${policyPage}"${aside}>${say("《隐私政策》", "privacy policy")}</a></span></div>`;
function watchAgree(box) {
  const line = box.querySelector(".agree"),
    tick = line.querySelector("input");
  const mark = (missed) => {
    // Off and on again, so that every try shakes and not only the first.
    line.classList.remove("missed");
    void line.offsetWidth;
    line.classList.toggle("missed", missed);
    tick.toggleAttribute("aria-invalid", missed);
  };
  tick.onchange = () => mark(false);
  return () => {
    mark(!tick.checked);
    if (tick.checked)
      try {
        localStorage.setItem(agreedKey, policyDate);
      } catch {}
    else tick.focus({ preventScroll: true });
    return tick.checked;
  };
}
async function signIn(what) {
  // Only Google for now: without an email service of one's own Supabase writes to
  // nobody outside its team. Where Google is not set up, as in a test, email is left.
  let google = true;
  try {
    const reply = await fetch(cloudURL + "/auth/v1/settings", { headers: { apikey: cloudKey } });
    google = !!(await reply.json()).external?.google;
  } catch {}
  if (!google) return askEmail(what);
  localStorage.setItem(pendingKey, JSON.stringify(what));
  const { error } = await db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: returnAddress() } });
  if (error) throw error;
}
// Before sharing. From 我的 there is a whole page for it: showWelcome.
async function signThen(what) {
  if (account) return create(what);
  const title = say("登录后开启分享", "Sign in to share");
  if (inWeChat)
    return folderSheet(
      title,
      `<p>${say("微信内无法使用 Google 登录。请点右上角「⋯」，选择在浏览器中打开，再导入乐谱并分享。", "Google sign-in does not work inside WeChat. Tap ⋯ at the top right, open this page in your browser, then import the score there.")}</p>`,
    );
  const sheet = shareSheet(
    title,
    `<p>${say("登录后可以管理这个谱夹和它的分享链接。团员不用登录，只需要密码。", "Signing in lets you manage this binder and its links. Singers only need the passcode.")}</p>${googleButton()}${agreeLine(' target="_blank" rel="noopener"')}${problem}`,
    { google: () => agreed() && signIn(what) },
  );
  const agreed = watchAgree(sheet);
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
  if (what.me && (await isWaiting()) && (await bringAll())) {
    history.replaceState(null, "", location.pathname + location.search);
    return showFolder();
  }
  bringQuietly();
  if (!what.me) return create(what);
  // Signed in, there is nothing more to do on that page.
  history.replaceState(null, "", location.pathname + location.search);
  await showFolder();
}
let draftName = "";
const sharedTitle = (what) =>
  (what.binder || mainBinder) === mainBinder ? draftName.trim() || mine?.title : binderTitle(localBinder(what.binder));
async function create(what) {
  if (!mine) await refreshMine();
  // A binder that has a name already is not asked for one. The first may have come
  // to the server without one, because another was shared before it.
  const main = localBinder(mainBinder),
    unnamed = !main?.title && (!mine || ["我的乐谱", "My scores"].includes(mine.title));
  if (unnamed && (what.binder || mainBinder) === mainBinder && (what.whole || !mine)) return nameBinder(what);
  if (mine) return confirmShare(what);
  draftName = main?.title || say("我的乐谱", "My scores");
  setCode(what);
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
  const text = !what
    ? say("更改后，这个链接的旧密码将失效，请重新分享。其他链接不受影响。", "The old passcode of this link stops working. Share the new one. Other links stay as they are.")
    : !what.whole
      ? say(`团员输入密码后即可打开这${what.ids.length === 1 ? "" : ` ${what.ids.length} `}首乐谱。`, `Singers enter it to open ${what.ids.length === 1 ? "this score" : `these ${what.ids.length} scores`}.`)
      : say(`团员输入密码后即可打开「${plain(sharedTitle(what))}」。`, `Singers enter it to open ${plain(sharedTitle(what))}.`);
  const form = shareForm(
    what ? say("设置密码", "Set a passcode") : say("更改密码", "Change passcode"),
    `<p>${text}</p><div class="row coderow"><span>${what ? say("4 位密码", "4 digits") : say("新密码", "New passcode")}</span><button type="button" class="mode again" hidden>${say("重新生成", "Regenerate")}</button></div>${codeCells}<button class="pill solid"></button>`,
    async () => {
      if (!input.value) return random();
      // A double tap must not copy before the passcode has been seen.
      if (Date.now() - madeAt < 500) return;
      if (input.value.length < 4) {
        input.focus();
        throw shownError(say("请输入 4 位密码。", "Enter 4 digits."));
      }
      const code = input.value;
      if (what) return publish(what, { title: draftName.trim(), code }, main);
      const change = rpc("set_choir_passcode", { share: share.id, new_passcode: code }).then(async () => {
        await refreshMine();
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
    again.hidden = !made || input.value !== made;
  });
  const random = () => {
    made = input.value = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, "0");
    madeAt = Date.now();
    paint();
  };
  again.onclick = random;
  paint();
  input.focus();
}
const sameShare = (what) =>
  mine.shares.find((s) =>
    what.whole ? s === wholeShare(what.binder) : !s.whole && s.scores.length === what.ids.length && s.scores.every((id) => what.ids.includes(id)),
  );
// A link to just this is out already: it keeps its passcode, and one tap uploads
// what is new and copies it.
function confirmShare(what) {
  const share = sameShare(what);
  if (!share) return setCode(what);
  showShare(share, () => publish(what, null, part$("[data-do=copy]")));
}
async function saveCover(main) {
  // On the very first share nothing is known from the server yet, and its binder
  // starts with the usual cover.
  if (main && (mine?.cover || "07") !== knownCover(main)) await rpc("save_choir_cover", { new_cover: knownCover(main) });
}
async function publish(what, setup, main) {
  let made;
  const label = main.textContent;
  const work = (async () => {
    // An account that is there keeps its passcode: a new one here would change
    // every link.
    if (setup?.title && setup.title !== mine?.title)
      await rpc("save_choir_binder", { new_title: setup.title, new_passcode: mine?.passcode || setup.code });
    draftName = "";
    const binder = (what.whole && what.binder) || mainBinder,
      first = binder === mainBinder,
      isNew = what.whole && !wholeShare(binder);
    const entries = (await shelfList()).filter((e) => what.ids.includes(e.id));
    await upload(entries, !!what.whole && first, (i, n) => {
      main.textContent = say(`正在上传 ${i} / ${n}…`, `Uploading ${i} of ${n}…`);
    });
    if (what.whole && first) {
      // Left over from an earlier link: what has gone from the binder stays out.
      if (isNew && mine)
        for (const { local_id: id } of mine.scores)
          if (isListed(id) && !what.ids.includes(id)) await rpc("list_choir_score", { score_local_id: id, visible: false });
      await saveCover(localBinder(mainBinder));
    } else if (what.whole) {
      const shown = isNew ? [] : cloudGroup(binder).scores.filter((id) => !what.ids.includes(id));
      await saveGroup(localBinder(binder), [...shown, ...what.ids]);
    }
    const code = { link_passcode: setup?.code || null };
    made = await (what.whole && !first
      ? rpc("share_choir_group", { group_local_id: binder, ...code })
      : rpc("create_choir_share", { score_local_ids: what.whole ? null : what.ids, ...code }));
    await refreshMine();
    return shareMessage(mine.shares.find((s) => s.id === made));
  })();
  try {
    await finishCopy(work, () => made);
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
async function finishCopy(work, id) {
  const copying = copyText(work);
  await work;
  const copied = await copying;
  if (folder.classList.contains("over")) part$(".content").replaceChildren();
  else await showFolder();
  showShare(mine.shares.find((s) => s.id === id()));
  if (copied) copiedToast();
}
let toastTimer;
function copiedToast() {
  const toast = part$(".toast");
  toast.innerHTML = folderIcon("tick", 20) + `<span>${uiText("已复制")}</span>`;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 1600);
}
// The link alone opens nothing: the passcode is only in the message around it.
function shareURL(share) {
  const url = new URL(returnAddress());
  url.searchParams.set("s", share.token);
  if (isEnglish) url.searchParams.set("lang", "en");
  return url.href;
}
// One line to paste into a chat. The link goes last so nothing sticks to it.
const shareMessage = (share) =>
  say(
    `【合唱练习】${shareLabel(share)}，密码 ${codeOf(share)}，点击链接开始练习：`,
    `[Choir Practice] ${shareLabel(share)}, passcode ${codeOf(share)}. Open to practise: `,
  ) + shareURL(share);
async function copyShare(share) {
  if (await copyText(Promise.resolve(shareMessage(share)))) return copiedToast();
  throw shownError(say("无法复制，请检查浏览器设置。", "Copying was blocked by the browser."));
}
async function showShare(share, copy = () => copyShare(share)) {
  const n = share.whole ? listedCount(share.binder) : share.scores.length,
    scope = share.whole
      ? say(`${n} 首 · 之后添加的可单独设置`, `${countText(n)} · you decide for new ones`)
      : n === 1
        ? say("仅这首乐谱", "Only this score")
        : say(`仅所选的 ${n} 首`, `Only these ${n}`);
  // One score shows its own first page, as on the shelf.
  const own = !share.whole && n === 1 && (await shelfList()).find((e) => share.scores.includes(e.id)),
    words = `<div class="grow"><b>${plain(shareLabel(share))}</b><small>${scope}</small></div>`;
  shareSheet(
    share.whole ? say("分享谱夹", "Share binder") : say("分享乐谱", "Share score"),
    `${own ? `<div class="imported"><span class="sheetcover" aria-hidden="true">${coverLines(own.song)}</span>${words}</div>` : `<div class="foliohead">${share.whole ? coverOf(localBinder(share.binder || mainBinder)) : folderCover()}${words}</div>`}<div class="row"><b>${say("密码", "Passcode")}</b><b>${codeOf(share)}</b></div>${button("copy", say("复制链接和密码", "Copy link and passcode"), "solid")}${button("manage", say("管理分享", "Manage sharing"))}${problem}`,
    { copy, manage: () => manageShare(share) },
  );
}
function manageShare(share) {
  const row = (name, icon, title, note, look = "") =>
    `<button type="button" class="listitem ${look}" data-do="${name}">${folderIcon(icon, 24)}<div class="grow"><b>${title}</b><small>${note}</small></div></button>`;
  shareSheet(
    say("管理分享", "Manage sharing"),
    `<div class="sheetmenu">${row("copy", "link", say("复制链接和密码", "Copy link and passcode"), say("正在分享：", "Sharing: ") + (plain(shareLabel(share))))}${row("code", "lock", say("更改密码", "Change passcode"), say("当前密码：", "Current passcode: ") + codeOf(share))}${row("view", "eye", say("预览", "Preview"), say("查看团员看到的页面", "See what singers see"))}${row("stop", "close", say("关闭分享", "Stop sharing"), say("链接将立即失效", "The link stops working at once"), "trash")}</div>${problem}`,
    {
      copy: () => copyShare(share),
      code: () => setCode(null, share),
      view: () => {
        // Whoever set the passcode does not have to type it.
        try {
          localStorage.setItem(guestKey(share.token), codeOf(share));
          sessionStorage.setItem(previewKey, JSON.stringify({ token: share.token, from: location.href }));
        } catch {}
        location.assign(shareURL(share));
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
function showLinks(shares = mine.shares) {
  if (shares.length === 1) return manageShare(shares[0]);
  const sheet = shareSheet(
    say("管理分享", "Manage sharing"),
    `<div class="failedlist" tabindex="0">${shares.map((s, i) => `<button type="button" class="listitem" data-share="${i}"><span class="note">${folderIcon("link", 24)}</span><div class="grow"><b>${plain(shareLabel(s))}</b><small>${s.whole ? say(`整个谱夹 · ${listedCount(s.binder)} 首`, `Whole binder · ${countText(listedCount(s.binder))}`) : say("仅包含所选乐谱", "Only the chosen scores")}</small></div>${folderIcon("next", 20)}</button>`).join("")}</div>`,
  );
  for (const row of sheet.querySelectorAll("[data-share]")) row.onclick = () => manageShare(shares[row.dataset.share]);
}

// The account ------------------------------------------------------------------
// What belongs to the account and not to one link: who is signed in, everything
// that is shared, the language and signing out.
async function openMe() {
  if (location.hash !== "#me") history.pushState(null, "", "#me");
  await showFolder();
}
// Not signed in, 我的 is the page to sign in on. A guest just goes back: practising
// needs no account.
function showWelcome() {
  part$(".nav").hidden = true;
  part$(".content").innerHTML = `<div class="welcome"><div class="art"><div class="bar"><button type="button" class="page-tool back" aria-label="${say("返回", "Back")}">${folderIcon("back", 24)}</button><button type="button" class="page-tool lang" aria-label="${otherLanguage}">${folderIcon("language", 26)}</button></div>
${recordArt()}<div class="hello">${say("欢迎来到", "Welcome to")}<h1>${say("合唱练习", "Choir Practice")}</h1></div></div>
<div class="panel"><p>${inWeChat ? say("微信内无法使用 Google 登录<br>请点右上角「⋯」，在浏览器中打开", "Google sign-in does not work inside WeChat. Tap ⋯ at the top right and open this page in your browser") : say("登录后可以分享，并在其他设备下载", "Sign in to share, and to download on other devices")}</p>${inWeChat ? "" : googleButton()}${button("guest", say("以访客身份继续", "Continue as a guest"), inWeChat ? "solid" : "")}${inWeChat ? "" : agreeLine()}${problem}</div></div>`;
  const page = part$(".welcome"),
    leave = () => (location.hash = "");
  page.querySelector(".back").onclick = leave;
  page.querySelector("[data-do=guest]").onclick = leave;
  page.querySelector(".lang").onclick = switchLanguage;
  if (inWeChat) return;
  const agreed = watchAgree(page),
    main = page.querySelector(".google"),
    alert = page.querySelector(".problem");
  main.onclick = async () => {
    alert.textContent = "";
    if (!agreed()) return;
    main.disabled = true;
    try {
      await signIn({ me: true });
    } catch (error) {
      alert.textContent = friendly(error);
    }
    main.disabled = false;
  };
}
function showMe(everything) {
  if (!account) return showWelcome();
  const binders = bindersFor(everything),
    // With nothing imported there are no other pages to go to, only the import page.
    alone = !everything.length && binders.length < 2;
  const line = (name, icon, title, value = "") =>
      `<button type="button" class="line" data-do="${name}">${folderIcon(icon, 24)}<span class="grow">${title}</span>${value ? `<small>${value}</small>` : ""}${folderIcon("next", 20)}</button>`,
    shares = mine?.shares || [],
    picture = (s) =>
      s.whole
        ? coverOf(localBinder(s.binder || mainBinder) || cloudGroup(s.binder) || { cover: mine.cover }, "mini ")
        : `<span class="note">${folderIcon("note", 24)}</span>`,
    note = (s) =>
      s.whole
        ? say("整个谱夹", "Whole binder")
        : s.scores.length === 1
          ? say("仅这首乐谱", "Only this score")
          : say(`仅所选的 ${s.scores.length} 首`, `Only these ${s.scores.length}`);
  const list = shares.length
    ? shares.map((s, i) => `<button type="button" class="listitem" data-share="${i}">${picture(s)}<div class="grow"><b>${plain(shareLabel(s))}</b><small>${note(s)} · ${say("密码", "Passcode")} ${codeOf(s)}</small></div>${folderIcon("next", 20)}</button>`).join("")
    : `<button type="button" class="listitem" data-do="pick"><span class="note">${folderIcon("plus", 24)}</span><div class="grow"><b>${say("选择谱夹", "Choose a binder")}</b><small>${say("暂无分享", "Nothing shared yet")}</small></div>${folderIcon("next", 20)}</button>`;
  part$(".content").innerHTML = `<div class="welcome mine"><div class="art"><div class="bar">${alone ? `<button type="button" class="page-tool back" aria-label="${say("返回", "Back")}">${folderIcon("back", 24)}</button>` : ""}</div>
<button type="button" class="record still" aria-pressed="false" aria-label="${say("转动唱片", "Spin the record")}">${recordPrints}</button><div class="hello"><h1>${say("我的", "Me")}</h1><span>${plain(account.email || "")}</span></div></div>
<div class="panel"><section><h2>${say("正在分享", "Shared")}</h2>${list}</section>
<section class="settings"><h2>${say("设置", "Settings")}</h2>${line("language", "language", say("语言", "Language"), say("中文", "English"))}${line("manage", "account", say("账号管理", "Account"))}</section>
<section class="others"><h2>${say("其他", "More")}</h2>${line("tell", "support", say("问题反馈", "Feedback"))}<a class="line" href="${policyPage}">${folderIcon("lock", 24)}<span class="grow">${say("隐私政策", "Privacy policy")}</span>${folderIcon("next", 20)}</a></section>
<small class="folder-status" role="status"></small></div></div>`;
  const on = (name, run) => {
    const target = part$(`.content [data-do=${name}]`);
    if (target) target.onclick = run;
  };
  // Only for fun: it stands still until it is tapped, needle up as on the download page.
  part$(".mine .record").onclick = (e) => {
    const record = e.currentTarget,
      playing = record.classList.toggle("still") === false;
    record.setAttribute("aria-pressed", String(playing));
  };
  part$(".nav").hidden = alone;
  if (alone) part$(".back").onclick = () => (location.hash = "");
  else {
    drawNav(meTab, say("添加", "Add"));
    part$(".nav .add").onclick = () => addSheet(binders);
    takeFiles(binders);
  }
  // After "later", or when the first try had no network.
  isWaiting().then((waiting) => {
    const rows = part$(".mine .settings");
    if (!waiting || !rows || rows.querySelector("[data-do=bring]")) return;
    rows.querySelector("h2").insertAdjacentHTML("afterend", line("bring", "download", say("下载乐谱", "Download scores"), say(`${mine.scores.length} 首`, String(mine.scores.length))));
    on("bring", async () => {
      if (!(await bringAll())) return;
      location.hash = "";
    });
  });
  for (const b of part$(".content").querySelectorAll("[data-share]")) b.onclick = () => showShare(shares[b.dataset.share]);
  on("pick", chooseBinder);
  on("language", chooseLanguage);
  on("manage", manageAccount);
  on("tell", askFeedback);
  // Only whoever runs the site has this line.
  const addInbox = () => {
    const rows = part$(".mine .others");
    if (!inbox || !rows) return;
    rows.querySelector("[data-do=inbox]")?.remove();
    rows.querySelector("h2").insertAdjacentHTML("afterend", line("inbox", "list", say("收到的反馈", "Feedback received"), say(`${inbox.length} 条`, String(inbox.length))));
    on("inbox", () => (location.hash = "feedback"));
  };
  addInbox();
  loadInbox().then(addInbox);
  refreshOnce();
}
const recordPrints = ["disc", "pivot", "arm"].map((name) => `<img class="${name}" src="./loading/${name}.webp" alt="" draggable="false">`).join("");
const recordArt = () => `<div class="record" aria-hidden="true">${recordPrints}</div>`;
// From 我的 with nothing shared yet: which binder. Always asked, even with a single
// one, or nobody knows what is about to be shared. An empty one leads to its page,
// to add scores first.
async function chooseBinder() {
  const everything = await shelfList(),
    scoresOf = (b) => everything.filter(({ id }) => b.scores.includes(id)),
    binders = bindersFor(everything);
  // Without any score the way on is to import some.
  if (!everything.length && binders.length < 2) return (location.hash = "");
  const sheet = shareSheet(
    say("选择谱夹", "Choose a binder"),
    `<p>${say("选择要分享给团员的谱夹。", "Which one would you like to share with your singers?")}</p><div class="failedlist" tabindex="0">${binders.map((b, i) => `<button type="button" class="listitem" data-at="${i}">${coverOf(b, "mini ")}<div class="grow"><b>${plain(binderTitle(b))}</b><small>${scoresOf(b).length ? countText(scoresOf(b).length) : say("还没有乐谱，请先添加", "No scores yet. Add some first")}</small></div>${folderIcon("next", 20)}</button>`).join("")}</div>`,
  );
  for (const row of sheet.querySelectorAll("[data-at]"))
    row.onclick = () => {
      const one = binders[row.dataset.at],
        list = scoresOf(one);
      if (!list.length) return (location.hash = binderAddress(one));
      shareBinder(list, one.id);
    };
}
function chooseLanguage() {
  const row = (name, on) => `<button type="button" class="pick" aria-pressed="${on}"><span>${name}</span>${folderIcon("tick", 18)}</button>`;
  const sheet = shareSheet(say("语言", "Language"), row("中文", !isEnglish) + row("English", isEnglish));
  for (const one of sheet.querySelectorAll(".pick")) one.onclick = one.getAttribute("aria-pressed") === "true" ? closeFolderSheet : switchLanguage;
}
function manageAccount() {
  const row = (name, icon, title, note) =>
    `<button type="button" class="listitem trash" data-do="${name}">${folderIcon(icon, 24)}<div class="grow"><b>${title}</b><small>${note}</small></div></button>`;
  shareSheet(
    say("账号管理", "Account"),
    `<p class="address">${plain(account.email || "")}${account.app_metadata?.provider === "google" ? "<br>" + say("已使用 Google 登录", "Signed in with Google") : ""}</p><div class="sheetmenu">${row("erase", "trash", say("删除账号", "Delete account"), say("关闭所有分享，并删除已上传的乐谱", "Stops all sharing and deletes uploaded scores"))}${row("out", "out", say("退出登录", "Sign out"), say("乐谱会保留在此设备", "Scores stay on this device"))}</div>`,
    { out: askSignOut, erase: askDeleteAccount },
  );
}
function askSignOut() {
  shareSheet(
    say("退出登录？", "Sign out?"),
    `<p>${say("已分享的链接仍然有效，乐谱会保留在此设备。再次分享或管理链接时需要重新登录。", "Links you have shared keep working, and scores stay on this device. You need to sign in again to share or manage links.")}</p>${button("sure", say("退出登录", "Sign out"), "solid remove")}${button("keep", say("取消", "Cancel"))}${problem}`,
    {
      sure: async () => {
        await db.auth.signOut({ scope: "local" });
        await findAccount();
        await showFolder();
      },
      keep: closeFolderSheet,
    },
  );
}
function askDeleteAccount() {
  const n = mine?.shares.length || 0;
  shareSheet(
    say("删除账号？", "Delete your account?"),
    `<p>${n ? say(`正在分享的 ${n} 个链接将立即失效，团员无法再打开。`, `${n === 1 ? "The link you share stops" : `The ${n} links you share stop`} working at once.`) + "<br>" : ""}${say("邮箱和已上传的乐谱将从服务器删除，无法恢复。此设备上的乐谱会保留。", "Your email address and uploaded scores are deleted from the server for good. Scores on this device stay.")}</p>${button("more", say("继续", "Continue"), "solid")}${button("keep", say("取消", "Cancel"))}`,
    { more: askDeleteAgain, keep: closeFolderSheet },
  );
}
// Nothing brings an account back, so it is asked twice. The only red button there is.
function askDeleteAgain() {
  const links = mine?.shares.length || 0,
    scores = mine?.scores.length || 0,
    lost = (icon, text) => `<li>${folderIcon(icon, 24)}<span>${text}</span></li>`;
  shareSheet(
    say("确定永久删除？", "Delete for good?"),
    `<p>${say("此操作无法撤销，也无法找回。", "This cannot be undone.")}</p><ul class="lost">${links ? lost("link", say(`${links} 个分享链接立即失效`, `${links} shared ${links === 1 ? "link stops" : "links stop"} working`)) : ""}${scores ? lost("note", say(`${scores} 首已上传的乐谱永久删除`, `${scores} uploaded ${scores === 1 ? "score" : "scores"} deleted`)) : ""}${lost("account", say("账号和邮箱永久删除", "Account and email deleted"))}</ul>${button("sure", say("永久删除账号", "Delete account for good"), "solid erase")}${button("keep", say("取消", "Cancel"))}${problem}`,
    {
      sure: async () => {
        try {
          await rpc("delete_choir_account");
        } catch (error) {
          // Before 006_delete_account.sql has run.
          if (error?.code !== "PGRST202") throw error;
          throw shownError(say("暂时无法删除账号，请稍后重试。", "Accounts cannot be deleted right now. Please try again later."));
        }
        await db.auth.signOut({ scope: "local" });
        await findAccount();
        await showFolder();
        folderSheet(say("账号已删除", "Account deleted"), `<p>${say("分享链接已失效，此设备上的乐谱仍然保留。", "Your links no longer work. The scores on this device are still here.")}</p>`);
      },
      keep: closeFolderSheet,
    },
  );
}

// Who sees a new score ---------------------------------------------------------
// Nothing is uploaded before the owner says so; closing the sheet keeps it private.
function askAccess(entries, done, binder = mainBinder) {
  const name = plain(cloudTitle(binder)),
    several = allBinders()?.length > 1,
    where = several ? say(`「${name}」`, name + " ") : say("这个谱夹", "This binder ");
  const finish = async (allowed) => {
    if (allowed.length) {
      await setVisible(binder, entries.filter((e) => allowed.includes(e.id)), true);
    }
    await done();
  };
  if (entries.length === 1) {
    const [entry] = entries;
    return shareSheet(
      say("允许团员查看？", "Let singers see it?"),
      `${importedCard(entry)}<p>${say(where + "正在分享。允许后，有链接和密码的团员都能看到这首乐谱。", where + "is shared. Everyone with the link and passcode would see this score.")}</p>${button("yes", say("允许团员查看", "Let singers see it"), "solid")}${button("no", say("仅自己可见", "Only me"))}${problem}`,
      { yes: () => finish([entry.id]), no: () => finish([]) },
    );
  }
  const sheet = shareSheet(
    say("允许团员查看哪些？", "Which can singers see?"),
    `<p>${say(where + "正在分享。请选择团员可以看到的乐谱。", where + "is shared. Choose what singers can see.")}</p><div class="failedlist" tabindex="0">${entries.map((e) => pickRow(e.id, e.song.title, false)).join("")}</div>${button("yes", "", "solid")}${button("no", say("全部仅自己可见", "Keep all to myself"))}${problem}`,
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
async function setListed(entry, visible, binder) {
  await setVisible(binder, [entry], visible);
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
  // Without scores here there is no binder page to show the outcome on.
  if (failed && !account && what?.me) await openMe();
  else await showFolder();
  if (failed && !account)
    return folderSheet(say("未能登录", "Not signed in"), `<p>${say("登录未完成，请重试。", "Signing in was not finished. Please try again.")}</p>`);
  if (account && (what?.me || (what?.ids && !folder.hidden)))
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
  part$(".content").innerHTML = previewing
    ? `<div class="row"><button type="button" class="page-tool back" aria-label="${say("退出预览", "Leave the preview")}">${folderIcon("back", 24)}</button><span class="grow">${say("预览", "Preview")}</span></div>${html}`
    : `<div class="row"><span class="grow"></span><button type="button" class="page-tool support" aria-label="${say("问题反馈", "Feedback")}">${folderIcon("support", 24)}</button></div>${html}`;
  if (previewing) part$(".back").onclick = leavePreview;
  else part$(".support").onclick = askFeedback;
}
const shareTitle = (d) =>
  d.whole ? d.title : d.count === 1 ? d.first : say(`${d.first} 等 ${d.count} 首`, `${d.first} and ${d.count - 1} more`);
const folderCover = (cover) => (cover ? coverOf({ cover }) : document.querySelector("#folder-cover").innerHTML);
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
    `<div class="foliohead">${folderCover(data.cover)}<div class="grow"><h1>${plain(shareTitle(data))}</h1><small>${countText(data.count)} · ${say("仅供查看和练习", "To view and practise")}</small></div></div>${data.scores.map((s) => `<button type="button" class="listitem" data-song="${s.id}"><span class="note">${folderIcon("note", 24)}</span><div class="grow"><b>${plain(s.title)}</b><small>${facts(s)}${s.updated ? " · " + say(`${dayText(s.updated)}更新`, `Updated ${dayText(s.updated)}`) : ""}</small></div>${folderIcon("next", 20)}</button>`).join("") || `<p class="plain">${say("谱夹里还没有乐谱。", "There are no scores yet.")}</p>`}`,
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
  if (!previewing) followVersion(id, song);
  folder.hidden = true;
  openPlayer(song, options);
  return true;
}
function askPasscode(token, data, sent, bar, note = "") {
  guestPage(
    `<div class="unlock">${folderCover(data.cover)}<h1>${plain(shareTitle(data))}</h1><p class="plain">${countText(data.count)}${say("乐谱 · 请输入密码", " · Enter the passcode")}</p><form class="binder-form" novalidate>${codeCells}<button class="pill solid">${say("打开", "Open")}</button></form><p class="plain ask">${say("没有密码？请联系分享者。", "No passcode? Ask whoever shared this.")}</p></div>`,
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
