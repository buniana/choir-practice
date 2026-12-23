// Vercel Web Analytics, for page views only. A shared address holds the binder's
// token, and a sign-in one its code, so only the kind of page is ever sent.
window.va =
  window.va ||
  function () {
    (window.vaq = window.vaq || []).push(arguments);
  };
window.va("beforeSend", (event) => {
  const { origin, searchParams } = new URL(event.url);
  return { ...event, url: origin + (searchParams.has("s") ? "/shared" : "/") };
});
