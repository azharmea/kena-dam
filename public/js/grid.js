// ইনভয়েসের ঘর মাউস বা আঙুলে টেনে ছোট-বড় করা, লেখার মাপ, আর বাছা লাইন চেনানো।
// মাপগুলো শুধু এই যন্ত্রেই জমা থাকে, সার্ভারে যায় না।
import { keep, recall, t } from "./i18n.js";

export const COLS = [42, 20, 11, 13, 14]; // নাম, পরিমাণ, পিস, কার্টন, মোট
export const SCALE = { min: 80, max: 170, step: 5, def: 100 };
const within = (v, a, b) => Math.min(b, Math.max(a, v));
export const cleanCols = (v) => (Array.isArray(v) && v.length === COLS.length && v.every((x) => Number.isFinite(x) && x > 0 && x < 1e5) ? v : COLS);
export const cleanScale = (v) => (v != null && v !== "" && Number.isFinite(+v) ? within(+v, SCALE.min, SCALE.max) : SCALE.def);
/** i আর i+1 ঘরের মাঝের দাগ d পিক্সেল সরালে নতুন মাপ; মোট চওড়া একই থাকে।
 *  পাশের ঘর সবচেয়ে ছোট হয়ে গেলে তার পরের ঘর থেকে জায়গা নেয় */
export function moveEdge(px, i, d, min) {
  const out = [...px], grow = d > 0 ? i : i + 1, step = d > 0 ? 1 : -1;
  let left = Math.abs(d);
  for (let k = grow + step; k >= 0 && k < out.length && left > 0; k += step) {
    const take = Math.min(left, Math.max(0, out[k] - min[k]));
    out[k] -= take; out[grow] += take; left -= take;
  }
  return out;
}
const read = (k) => { try { return JSON.parse(recall(k)); } catch { return null; } };
const rtl = () => (document.documentElement.dir === "rtl" ? -1 : 1);

/** একটা দাগ ধরে টানা: শুরুতে start(), চলার সময় move(d), শেষে end(); কীবোর্ডের তিরেও চলে, ডবল ক্লিকে আগের মাপ */
function drag(el, { start, move, end, reset }) {
  el.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    e.preventDefault(); e.stopPropagation(); el.focus({ preventScroll: true });
    const x = e.clientX, id = e.pointerId; start(); el.setPointerCapture(id); el.classList.add("on"); document.documentElement.classList.add("dragging");
    const mv = (v) => v.pointerId === id && move((v.clientX - x) * rtl());
    const up = (v) => { if (v.pointerId !== id) return; el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); el.classList.remove("on"); document.documentElement.classList.remove("dragging"); end(); };
    el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  });
  el.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); });
  el.addEventListener("dblclick", (e) => { e.preventDefault(); reset(); });
  el.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: -16, ArrowRight: 16 }[e.key]; if (!d) return;
    e.preventDefault(); e.stopPropagation(); start(); move(d * rtl()); end();
  });
}

const picked = new Map(); // ইনভয়েস → বাছা লাইন; অন্য পাতা ঘুরে এলেও থাকে
const colLabel = (n) => ["item", "qty", "u_piece", "u_carton", "total"].map((k) => t(k))[n];
export const gridBar = () => `<div class="look"><label class="look-s"><span aria-hidden="true">${t("letterA")}</span><input type="range" min="${SCALE.min}" max="${SCALE.max}" step="${SCALE.step}" aria-label="${t("textSize")}"><span aria-hidden="true">${t("letterA")}</span></label><button type="button" class="link" data-look-reset>${t("lookReset")}</button><p class="sub"><span class="on-wide">${t("lookDrag")} </span>${t("lookHelp")}</p></div>`;
export const edge = (n) => `<i class="edge" role="separator" aria-orientation="vertical" tabindex="0" data-edge="${n}" aria-label="${t("dragCol", { c: colLabel(n) })}" title="${t("dragCol", { c: colLabel(n) })}"></i>`;
export const sideEdge = () => `<i class="side" role="separator" aria-orientation="vertical" tabindex="0" aria-label="${t("dragBox")}" title="${t("dragBox")}"></i>`;

export function gridOn(root, id) {
  const sheet = root.querySelector(".sheet"), bill = sheet.querySelector(".bill"), range = root.querySelector(".look input");
  const heads = [...bill.querySelectorAll(".bl-h>[data-col]")], rows = [...bill.querySelectorAll(".bl[data-n]")];
  let cols = cleanCols(read("kd-cols")), px, min, w0, max, w = read("kd-width");
  const setCols = () => cols.forEach((v, i) => bill.style.setProperty("--c" + i, v + "fr"));
  const setScale = (v) => { range.value = v; sheet.style.setProperty("--fs", v / 100); range.setAttribute("aria-valuetext", v + "%"); };
  const setWidth = () => (w > 0 && w <= 100 ? sheet.style.setProperty("--bw", w + "%") : sheet.style.removeProperty("--bw"));
  setCols(); setScale(cleanScale(recall("kd-text"))); setWidth();
  range.oninput = () => { setScale(+range.value); keep("kd-text", range.value === String(SCALE.def) ? null : range.value); };
  const resetCols = () => { cols = COLS; keep("kd-cols", null); setCols(); }, resetWidth = () => { w = null; keep("kd-width", null); setWidth(); };
  root.querySelector("[data-look-reset]").onclick = () => { resetCols(); resetWidth(); keep("kd-text", null); setScale(SCALE.def); };
  bill.querySelectorAll(".edge").forEach((el) => {
    const i = +el.dataset.edge;
    drag(el, {
      start() {
        px = heads.map((h) => h.getBoundingClientRect().width);
        const em = parseFloat(getComputedStyle(bill).fontSize), m = (k) => (parseFloat(bill.style.getPropertyValue("--m" + k)) || 6) * em;
        min = [6 * em, 4 * em, m(2), m(3), m(4)];
      },
      move(d) { cols = moveEdge(px, i, d, min).map((v) => Math.round(v * 10) / 10); setCols(); },
      end() { keep("kd-cols", JSON.stringify(cols)); }, reset: resetCols,
    });
  });
  drag(sheet.querySelector(".side"), {
    start() { w0 = sheet.getBoundingClientRect().width; max = sheet.parentNode.clientWidth - parseFloat(getComputedStyle(sheet.parentNode).paddingLeft) - parseFloat(getComputedStyle(sheet.parentNode).paddingRight); },
    move(d) { w = Math.round((within(w0 + d, Math.min(320, max), max) / max) * 1000) / 10; setWidth(); },
    end() { keep("kd-width", w == null ? null : JSON.stringify(w)); }, reset: resetWidth,
  });
  // বাছা লাইন
  const pick = (n, focus) => {
    n = within(n, 0, rows.length - 1); picked.set(id, n);
    rows.forEach((r, k) => { r.setAttribute("aria-selected", k === n); r.tabIndex = k === n ? 0 : -1; });
    if (focus) { rows[n].focus({ preventScroll: true }); rows[n].scrollIntoView({ block: "nearest" }); }
  };
  if (picked.has(id)) pick(picked.get(id)); else if (rows[0]) rows[0].tabIndex = 0;
  bill.addEventListener("click", (e) => { const r = e.target.closest(".bl[data-n]"); if (r) pick(+r.dataset.n); });
  bill.addEventListener("keydown", (e) => {
    const r = e.target.closest(".bl[data-n]"); if (!r) return;
    const n = +r.dataset.n, to = { ArrowDown: n + 1, ArrowUp: n - 1, Home: 0, End: rows.length - 1 }[e.key];
    if (to != null) { e.preventDefault(); pick(to, true); }
    else if (e.target === r && e.key === "Enter") r.querySelector("a")?.click();
    else if (e.target === r && e.key === " ") { e.preventDefault(); pick(n); }
  });
}

/** কম্পিউটারে তালিকা আর খোলা পাতার মাঝের দাগ */
export const divider = () => `<i class="divide" role="separator" aria-orientation="vertical" tabindex="0" aria-label="${t("dragBox")}" title="${t("dragBox")}"></i>`;
export function dividerOn(view) {
  let w = read("kd-list"), w0;
  const set = () => (w > 0 ? view.style.setProperty("--mw", w + "px") : view.style.removeProperty("--mw"));
  set();
  drag(view.querySelector(".divide"), {
    start() { w0 = view.querySelector(".master").getBoundingClientRect().width; },
    move(d) { w = Math.round(within(w0 + d, 300, view.clientWidth * .55)); set(); },
    end() { keep("kd-list", w == null ? null : JSON.stringify(w)); }, reset() { w = null; keep("kd-list", null); set(); },
  });
}
