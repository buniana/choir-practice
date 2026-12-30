// Feedback: a form for anyone, and for whoever runs the site a page to read it.
// Goes through supabase/migrations/008_feedback.sql.
let draft = { text: "", contact: "", shots: [] },
  inbox = null;
// Enough to look for the cause, and no more: never the link, passcode or scores.
function deviceText() {
  const ua = navigator.userAgent,
    find = (list) => list.find(([, test]) => test.test(ua))?.[0],
    touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1,
    device = touchMac ? "iPad" : find([["iPhone", /iPhone/], ["iPad", /iPad/], ["Android", /Android/], ["Mac", /Macintosh/], ["Windows", /Windows/]]),
    browser = find([["微信", /MicroMessenger/i], ["Edge", /Edg/], ["Firefox", /Firefox|FxiOS/], ["Chrome", /Chrome|CriOS/], ["Safari", /Safari/]]);
  return [device, browser, `${innerWidth} × ${innerHeight}`].filter(Boolean).join(" · ");
}
// Phones take pictures of several megabytes; a readable one is far smaller.
async function smallPicture(file) {
  const url = URL.createObjectURL(file);
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    for (const [side, quality] of [[1600, 0.8], [1200, 0.7], [900, 0.6]]) {
      const scale = Math.min(1, side / Math.max(picture.naturalWidth, picture.naturalHeight)),
        canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale));
      const paper = canvas.getContext("2d");
      paper.fillStyle = "#fff";
      paper.fillRect(0, 0, canvas.width, canvas.height);
      paper.drawImage(picture, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", quality).split(",")[1];
      if (data.length <= 800000) return data;
    }
  } catch {
  } finally {
    URL.revokeObjectURL(url);
  }
  throw shownError(say("这张图片无法添加，请换一张。", "That picture could not be added. Please try another."));
}
const shotSource = (data) => "data:image/jpeg;base64," + data;
function askFeedback() {
  if (folder.hidden) {
    // The import page has no sheet of its own.
    desk.inert = true;
    folder.classList.add("over");
    folder.hidden = false;
  }
  const mail = account?.email || "";
  const form = shareForm(
    say("问题反馈", "Feedback"),
    `<textarea maxlength="2000" aria-label="${say("问题或建议", "Problem or idea")}" placeholder="${say("请描述遇到的问题或建议", "What went wrong, or what would you like?")}">${plain(draft.text)}</textarea>
<span class="label">${say("截图（选填，最多 3 张）", "Screenshots (optional, up to 3)")}</span><div class="shots"></div><input type="file" class="pictures" accept="image/*" multiple hidden>
${mail ? "" : `<label><span>${say("联系方式（选填）", "How to reach you (optional)")}</span><input class="contact" maxlength="200" autocomplete="email" placeholder="${say("邮箱或微信号，方便回复", "Email, in case we have a question")}" value="${plain(draft.contact)}"></label>`}
<small class="about">${mail ? say(`需要时会通过 ${plain(mail)} 联系你<br>`, `We may write to you at ${plain(mail)}<br>`) : ""}${say("会附上设备类型、浏览器和窗口大小", "The type of device, browser and window size are included")}</small><small role="alert"></small><button class="pill solid">${say("发送", "Send")}</button>`,
    async () => {
      if (!draft.text.trim()) return;
      main.textContent = say("正在发送…", "Sending…");
      try {
        await rpc("send_choir_feedback", { message: draft.text, contact: mail || draft.contact, device: deviceText(), screenshots: draft.shots });
      } catch (error) {
        const text = String(error?.message || "");
        if (/feedback (busy|full)/.test(text) || error?.code === "PGRST202")
          throw shownError(say("暂时无法接收反馈，请稍后重试。", "Feedback cannot be taken right now. Please try later."));
        throw error;
      } finally {
        main.textContent = say("发送", "Send");
      }
      draft = { text: "", contact: draft.contact, shots: [] };
      shareSheet(say("已收到反馈", "Thank you"), `<p>${say("谢谢，我们会尽快查看。", "Your feedback has arrived. We will read it soon.")}</p>${button("done", say("完成", "Done"), "solid")}`, {
        done: closeFolderSheet,
      });
    },
  );
  const main = form.querySelector(".solid"),
    text = form.querySelector("textarea"),
    alert = form.querySelector("[role=alert]"),
    pictures = form.querySelector(".pictures"),
    shots = form.querySelector(".shots");
  const ready = () => (main.disabled = !draft.text.trim());
  text.addEventListener("input", () => {
    draft.text = text.value;
    ready();
  });
  form.querySelector(".contact")?.addEventListener("input", (e) => (draft.contact = e.target.value));
  const show = () => {
    shots.innerHTML =
      draft.shots.map((data, i) => `<span class="shot"><img src="${shotSource(data)}" alt="${say(`截图 ${i + 1}`, `Screenshot ${i + 1}`)}"><button type="button" data-off="${i}" aria-label="${say(`移除截图 ${i + 1}`, `Remove screenshot ${i + 1}`)}">${folderIcon("close", 14)}</button></span>`).join("") +
      (draft.shots.length < 3 ? `<button type="button" class="add-shot" aria-label="${say("添加截图", "Add screenshots")}">${folderIcon("plus", 24)}</button>` : "");
    for (const b of shots.querySelectorAll("[data-off]"))
      b.onclick = () => {
        draft.shots.splice(b.dataset.off, 1);
        show();
      };
    const add = shots.querySelector(".add-shot");
    if (add) add.onclick = () => pictures.click();
  };
  pictures.onchange = async () => {
    const files = [...pictures.files].slice(0, 3 - draft.shots.length);
    pictures.value = "";
    alert.textContent = "";
    for (const file of files)
      try {
        draft.shots.push(await smallPicture(file));
      } catch (error) {
        alert.textContent = friendly(error);
      }
    if (shots.isConnected) show();
  };
  show();
  ready();
}
// null unless this account runs the site, and before 008_feedback.sql has run.
async function loadInbox() {
  try {
    inbox = await rpc("my_choir_feedback");
  } catch {}
  return inbox;
}
const sentText = (one) => `${dayText(Date.parse(one.sent))} ${new Date(one.sent).toLocaleTimeString(isEnglish ? "en" : "zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false })}`;
async function showInbox() {
  part$(".nav").hidden = true;
  const list = await loadInbox();
  if (location.hash !== "#feedback") return;
  part$(".content").innerHTML = `<div class="row"><button type="button" class="page-tool back" aria-label="${say("返回", "Back")}">${folderIcon("back", 24)}</button></div>
<div class="inbox"><h1>${say("收到的反馈", "Feedback")}</h1>${
    list?.length
      ? list.map((one, i) => `<button type="button" class="listitem" data-at="${i}"><span class="note">${folderIcon("support", 24)}</span><div class="grow"><b>${plain(one.message)}</b><small>${[sentText(one), plain(one.device.split(" · ").filter((part) => !part.includes("×")).join(" ")), one.shots ? say(`${one.shots} 张截图`, one.shots === 1 ? "1 screenshot" : `${one.shots} screenshots`) : ""].filter(Boolean).join(" · ")}</small></div>${folderIcon("next", 20)}</button>`).join("")
      : `<small class="library-empty">${list ? say("还没有反馈", "Nothing yet") : say("暂时无法读取，请稍后重试", "This cannot be read right now. Please try later")}</small>`
  }</div>`;
  part$(".back").onclick = () => (location.hash = "me");
  for (const row of part$(".content").querySelectorAll("[data-at]")) row.onclick = () => showFeedback(list[row.dataset.at]);
}
async function showFeedback(one) {
  const sheet = shareSheet(
    say("反馈", "Feedback"),
    `<div class="message" tabindex="0"><p>${plain(one.message)}</p><div class="shots"></div><small>${[one.contact && say("联系方式：", "Contact: ") + plain(one.contact), plain(one.device), sentText(one)].filter(Boolean).join("<br>")}</small></div>${button("remove", say("删除", "Delete"), "remove")}${problem}`,
    {
      remove: () =>
        shareSheet(
          say("删除这条反馈？", "Delete this feedback?"),
          `<p>${say("描述和截图将从服务器删除，无法恢复。", "The text and screenshots are deleted from the server for good.")}</p>${button("sure", say("删除", "Delete"), "solid remove")}${button("keep", say("取消", "Cancel"))}${problem}`,
          {
            sure: async () => {
              await rpc("delete_choir_feedback", { feedback: one.id });
              closeFolderSheet();
              await showInbox();
            },
            keep: () => showFeedback(one),
          },
        ),
    },
  );
  if (!one.shots) return;
  const shots = sheet.querySelector(".shots");
  try {
    const list = await rpc("choir_feedback_screenshots", { feedback: one.id });
    // Checked again here: only a picture may become an address.
    for (const data of list.filter((d) => /^[A-Za-z0-9+/]+=*$/.test(d))) {
      const link = document.createElement("a"),
        picture = document.createElement("img");
      picture.src = shotSource(data);
      picture.alt = say("截图，点开看大图", "Screenshot, opens larger");
      link.target = "_blank";
      link.href = URL.createObjectURL(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: "image/jpeg" }));
      link.append(picture);
      shots.append(link);
    }
  } catch (error) {
    if (shots.isConnected) sheet.querySelector("[role=alert]").textContent = friendly(error);
  }
}
