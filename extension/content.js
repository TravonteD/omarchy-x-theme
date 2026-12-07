// Applies theme.json (written by omarchy-x-theme) and follows it live.
// The generated CSS is cached in localStorage so the palette is right from the
// first paint; unpacked extensions serve files straight from disk, so polling
// picks up theme switches.
const KEY = "omarchy-x-theme";
const style = document.createElement("style");
let last = "";

function apply(json) {
  if (!json || json === last) return;
  last = json;
  const theme = JSON.parse(json);
  document.documentElement.dataset.theme = theme.scheme; // pin the mode to Omarchy's
  style.textContent = theme.css;
  if (!style.isConnected) (document.head || document.documentElement).append(style);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme.bg);
  try { localStorage.setItem(KEY, json); } catch {}
}

apply(localStorage.getItem(KEY));
(async () => {
  for (;;) {
    try { apply(await (await fetch(chrome.runtime.getURL("theme.json"), { cache: "no-store" })).text()); } catch {}
    await new Promise((r) => setTimeout(r, 2000));
  }
})();
