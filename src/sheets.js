// Sheets with buttons, used by the binder with or without sharing.
const say = (zh, en) => (isEnglish ? en : zh);
function friendly(error) {
  const text = String(error?.message || "");
  if (error?.shown) return text;
  if (/fetch|network|load failed/i.test(text))
    return say("网络连接失败，请稍后重试。", "No connection. Please try again.");
  if (/binder full/.test(text))
    return say("谱夹已满，最多 100 首或约 45 MB。", "This binder is full: 100 scores or about 45 MB.");
  if (/jwt|permission denied|sign in/i.test(text))
    return say("登录已过期，请重新登录。", "Please sign in again.");
  if (/version exists/.test(text))
    return say("谱夹中已有另一首乐谱与此版本相同。", "Another score in this binder is the same as this version.");
  return say("操作未完成，请稍后重试。", "That did not work. Please try again.");
}
const shownError = (text) => Object.assign(Error(text), { shown: true });
const button = (name, text, look = "") => `<button type="button" class="pill ${look}" data-do="${name}">${text}</button>`;
const problem = '<small class="problem" role="alert"></small>';
function shareSheet(title, body, actions = {}) {
  const sheet = folderSheet(title, body);
  for (const [name, run] of Object.entries(actions)) {
    const target = sheet.querySelector(`[data-do=${name}]`);
    if (target) target.onclick = () => busy(target, run);
  }
  return sheet;
}
// One tap at a time, and what went wrong stays in the sheet.
async function busy(target, run) {
  const alert = part$(".sheet [role=alert]");
  if (alert) alert.textContent = "";
  target.disabled = true;
  try {
    await run();
  } catch (error) {
    if (alert?.isConnected) alert.textContent = friendly(error);
  } finally {
    target.disabled = false;
  }
}
