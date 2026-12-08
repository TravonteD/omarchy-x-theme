// Applies theme.json (written by omarchy-x-theme) and follows it live.
// The token CSS is cached in localStorage so the palette is right from the
// first paint; unpacked extensions serve files straight from disk, so polling
// picks up theme switches.
// The logged-in app paints literal colours in four places: CSSOM rules
// (atomic classes, emotion resets, body), inline style attributes React
// renders, SVG fill/stroke attributes, and gradients/shadows. We rewrite all
// of them using theme.json's atomic data: anchors for grays, X brand hues
// mapped to Omarchy hues for colours.
const KEY = "omarchy-x-theme";
const style = document.createElement("style");
const root = document.documentElement;
let theme = null, last = "";
const memo = new Map();
let done = new WeakSet(), tracked = new WeakMap();

// Mark progress on <html> so the state is visible from the page: start -> active|fetch-failed.
root.dataset.omarchyX = "start";

function apply(json) {
  if (!json || json === last) return;
  last = json;
  theme = JSON.parse(json);
  memo.clear();
  done = new WeakSet();
  tracked = new WeakMap();
  root.dataset.theme = theme.scheme; // pin the mode to Omarchy's
  root.dataset.omarchyX = "active";
  style.textContent = theme.css;
  if (!style.isConnected) (document.head || document.documentElement).append(style);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme.bg);
  try { localStorage.setItem(KEY, json); } catch {}
  paintAll();
}

function parseRgb(value) {
  let v = value.trim().toLowerCase();
  if (v === "black") v = "rgb(0, 0, 0)";
  if (v === "white") v = "rgb(255, 255, 255)";
  if (v.startsWith("#")) {
    let h = v.slice(1);
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    if (h.length === 8) { if (h.slice(6) !== "ff") return null; h = h.slice(0, 6); }
    if (h.length !== 6) return null;
    v = "rgb(" + [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(", ") + ")";
  }
  if (v.startsWith("rgba(") || !v.startsWith("rgb(")) return null; // alpha overlays stay stock
  const parts = v.slice(4, -1).split(",").map((x) => parseFloat(x));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return null;
  return parts;
}

function parseHex(h) {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function mix(a, b, t) {
  return a.map((x, i) => Math.round(x + (b[i] - x) * t));
}

function toRgbString(c) {
  return "rgb(" + c.join(", ") + ")";
}

function hsl(rgb) {
  const [r, g, b] = rgb.map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min, s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60) % 360, s * 100, l * 100];
}

function interp(stops, x) {
  let a = stops[0], b = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (x <= stops[i + 1][0]) { a = stops[i]; b = stops[i + 1]; break; }
  }
  return mix(parseHex(a[1]), parseHex(b[1]), b[0] === a[0] ? 0 : (x - a[0]) / (b[0] - a[0]));
}

function mapColor(value) {
  const rgb = parseRgb(value);
  if (!rgb) return null;
  const key = rgb.join(",");
  if (memo.has(key)) return memo.get(key);
  const [h, s, l] = hsl(rgb);
  let out;
  if (s < 15) {
    out = toRgbString(interp(theme.atomic.anchors, l));
  } else {
    let best = theme.atomic.hues[0], dist = 360;
    for (const [xh, oh, os] of theme.atomic.hues) {
      const d = Math.abs(xh - h);
      const wd = Math.min(d, 360 - d);
      if (wd < dist) { dist = wd; best = [oh, os]; }
    }
    out = `hsl(${best[0].toFixed(1)} ${best[1].toFixed(1)}% ${l.toFixed(1)}%)`;
  }
  memo.set(key, out);
  return out;
}

const norm = (s) => s.trim().toLowerCase();
const isColorProp = (p) => p === "color" || p.endsWith("-color") || p === "fill" || p === "stroke";
// Composite values (gradients, shadows) carry colours inside a longer string.
const isCompositeProp = (p) => p === "background-image" || p === "box-shadow" || p === "background";
const COMPOSITE = /(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|\bblack\b|\bwhite\b)/g;

function mapComposite(value) {
  return value.replace(COMPOSITE, (m) => mapColor(m) ?? m);
}

// CSSOM: mutate X's rules in place so cascade, layers and media keep working.
function paintRules() {
  const visit = (rules) => {
    for (const rule of rules) {
      if (rule.cssRules && rule.cssRules.length && !rule.selectorText) { visit(rule.cssRules); continue; }
      if (!rule.style || done.has(rule)) continue;
      for (const prop of rule.style) {
        if (!isColorProp(prop) && !isCompositeProp(prop)) continue;
        const value = rule.style.getPropertyValue(prop);
        if (value.includes("var(")) continue;
        const mapped = isCompositeProp(prop) ? mapComposite(value) : mapColor(value);
        if (mapped && norm(mapped) !== norm(value)) rule.style.setProperty(prop, mapped, rule.style.getPropertyPriority(prop));
      }
      done.add(rule);
    }
  };
  for (const sheet of document.styleSheets) {
    if (sheet.ownerNode === style) continue;
    try { visit(sheet.cssRules); } catch {} // cross-origin sheets can't be mutated
  }
}

// Inline: React renders colour literals into style attributes and SVG
// fill/stroke; track what we mapped so re-renders never double-map.
function paintElement(el) {
  const prior = tracked.get(el) || {};
  const next = {};
  let changed = false;
  if (el.hasAttribute && el.hasAttribute("style")) {
    for (const prop of el.style) {
      if (!isColorProp(prop) && !isCompositeProp(prop)) continue;
      const raw = el.style.getPropertyValue(prop);
      if (raw.includes("var(")) continue;
      const rec = prior[prop];
      const value = rec && norm(raw) === norm(rec[1]) ? rec[0] : raw;
      const mapped = isCompositeProp(prop) ? mapComposite(value) : mapColor(value);
      if (!mapped) continue;
      next[prop] = [value, mapped];
      if (norm(mapped) !== norm(raw)) { el.style.setProperty(prop, mapped, el.style.getPropertyPriority(prop)); changed = true; }
    }
  }
  for (const attr of ["fill", "stroke"]) {
    if (!el.getAttribute) continue;
    const raw = el.getAttribute(attr);
    if (!raw || raw.startsWith("url(")) continue;
    const rec = prior["attr:" + attr];
    const value = rec && norm(raw) === norm(rec[1]) ? rec[0] : raw;
    const mapped = mapColor(value);
    if (!mapped) continue;
    next["attr:" + attr] = [value, mapped];
    if (norm(mapped) !== norm(raw)) { el.setAttribute(attr, mapped); changed = true; }
  }
  if (changed || Object.keys(next).length) tracked.set(el, next);
  else if (prior) tracked.delete(el);
  return changed;
}

function paintInline(scope) {
  for (const el of (scope || document).querySelectorAll("[style],[fill],[stroke]")) paintElement(el);
}

function paintAll() {
  if (!theme) return;
  paintRules();
  paintInline();
}

// New nodes and React re-renders land constantly; repaint the changed parts.
let pending = false;
const queue = new Set();
new MutationObserver((muts) => {
  if (!theme) return;
  for (const m of muts) {
    if (m.type === "attributes") queue.add(m.target);
    else for (const n of m.addedNodes) if (n.querySelectorAll) queue.add(n);
  }
  if (!pending) {
    pending = true;
    setTimeout(flush, 100);
  }
}).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "fill", "stroke"] });

function flush() {
  pending = false;
  for (const n of queue) {
    if (!n.isConnected) continue;
    if (n.querySelectorAll) paintInline(n);
    if (n.nodeType === 1) paintElement(n);
  }
  queue.clear();
}

try { apply(localStorage.getItem(KEY)); } catch {}
(async () => {
  for (;;) {
    try {
      const json = await (await fetch(chrome.runtime.getURL("theme.json"), { cache: "no-store" })).text();
      if (json !== last) apply(json);
      else paintRules(); // new stylesheets appear as routes load
    } catch {
      root.dataset.omarchyX = "fetch-failed:" + Date.now();
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
})();
