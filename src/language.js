import english from "./src/en.json";

// Opened as a local file or inside a preview frame: there is no address to
// update, and storage may be blocked, so keep everything in this page.
const standalone = !/^https?:$/.test(location.protocol);
const requestedLanguage = new URLSearchParams(location.search).get("lang");
let language = document.documentElement.lang === "en" ? "en" : "zh";
try {
  const stored = localStorage.getItem("choir:language");
  if (stored === "zh" || stored === "en") language = stored;
} catch {}
if (["en", "zh"].includes(requestedLanguage)) {
  language = requestedLanguage;
  try {
    localStorage.setItem("choir:language", language);
  } catch {}
}
const isEnglish = language === "en";
function uiText(text) {
  return isEnglish && Object.hasOwn(english, text) ? english[text] : text;
}
function importMessage(error) {
  return uiText(error.message);
}
function switchLanguage() {
  const url = new URL(location.href);
  url.searchParams.set("lang", isEnglish ? "zh" : "en");
  location.assign(url);
}
document.documentElement.lang = isEnglish ? "en" : "zh-CN";
if (isEnglish) {
  document.documentElement.lang = "en";
  document.title = "Choir Practice";
  document.querySelector('meta[name="apple-mobile-web-app-title"]').content =
    document.title;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement.closest("script,style,svg")) continue;
    const key = node.data.trim().replace(/\s+/g, " ");
    if (Object.hasOwn(english, key)) node.data = uiText(key);
  }
  document
    .querySelectorAll("[aria-label]")
    .forEach((node) =>
      node.setAttribute("aria-label", uiText(node.getAttribute("aria-label"))),
    );
}
// Written in the language it leads to, for whoever cannot read this one.
const otherLanguage = isEnglish ? "切换到中文" : "Switch to English";
const langSwitch = document.querySelector("#desk .language");
langSwitch.setAttribute("aria-label", otherLanguage);
langSwitch.onclick = switchLanguage;
