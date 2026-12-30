// বারকোড: ক্যামেরায় পড়া, হাতে লেখা বা USB স্ক্যানার, তিনটাই এক জানালায়
import { t, int, lang, nameOf } from "./i18n.js";
import { cleanCode, badCheck, findByCode, search } from "./calc.js";
import { call } from "./api.js";
import { posByCode } from "./names.js";
import { esc, icon, title, toast, errText } from "./ui.js";

const WANT = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf"];
async function detector() {
  if (!("BarcodeDetector" in window) || !navigator.mediaDevices?.getUserMedia) return null;
  try {
    const has = await BarcodeDetector.getSupportedFormats(), formats = WANT.filter((f) => has.includes(f));
    return formats.length ? new BarcodeDetector({ formats }) : null;
  } catch { return null; }
}
/** submit(code) ভুলের লেখা ফেরালে জানালা খোলা থাকে, কিছু না ফেরালে বন্ধ হয়। auto হলে পড়ামাত্র চলে। */
export function openScanner({ heading, button, auto, submit }) {
  const d = document.createElement("dialog"); d.className = "scanner";
  d.innerHTML = `<form novalidate><div class="sc-h"><h2>${heading}</h2><button type="button" class="icon-btn" data-x aria-label="${t("close")}">${icon("x")}</button></div>
    <div class="cam" hidden><video muted playsinline></video><i></i></div><p class="hint" id="sc-msg" role="status"></p>
    <div class="field"><label for="sc-code">${t("codeNo")}</label><input id="sc-code" dir="ltr" autocomplete="off" autocapitalize="none" spellcheck="false" inputmode="numeric" maxlength="40"></div><div class="sc-pos" id="sc-pos" hidden></div>
    <p class="err" role="alert"></p><button class="btn main">${button}</button><button type="button" class="btn ghost" id="sc-again" hidden>${icon("camera")}${t("scanAgain")}</button></form>`;
  document.body.append(d);
  const $ = (s) => d.querySelector(s), inp = $("#sc-code"), msg = $("#sc-msg"), err = $(".err"), again = $("#sc-again"), cam = $(".cam"), v = $("video");
  const known = $("#sc-pos");
  const showPos = () => { const x = posByCode(inp.value); known.hidden = !x; known.innerHTML = x ? `<strong dir="auto">${esc(x.name)}</strong>${x.carton ? ` <em class="ctn">${t("carton")}</em>` : ""}` : ""; };
  inp.oninput = () => { err.textContent = ""; showPos(); };
  let stream = null, live = 0, warned = "";
  const stop = () => { live++; stream?.getTracks().forEach((x) => x.stop()); stream = null; v.srcObject = null; cam.hidden = true; };
  const close = () => d.close();
  d.onclose = () => { stop(); live = -1e9; removeEventListener("hashchange", close); d.remove(); };
  addEventListener("hashchange", close);
  const go = async () => {
    const code = cleanCode(inp.value); err.textContent = ""; err.classList.remove("info");
    if (!code) return void (err.textContent = t("x_code"));
    if (badCheck(code) && warned !== code) { warned = code; return void (err.textContent = t("codeOdd")); }
    const b = $(".btn.main"); b.disabled = true;
    try { const bad = await submit(code); if (bad) { err.textContent = bad; err.classList.toggle("info", !!auto && !known.hidden); if (auto && !stream) again.hidden = !canScan; } else close(); } catch (e) { err.textContent = errText(e); }
    b.disabled = false;
  };
  let canScan = false;
  const start = async () => {
    err.textContent = ""; again.hidden = true;
    const my = ++live, det = await detector();
    if (my !== live) return;
    canScan = !!det;
    if (!det) { msg.textContent = t("noCam"); return void inp.focus(); }
    msg.textContent = t("aim");
    let s;
    try { s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } } }); }
    catch { if (my === live) { msg.textContent = t("camDenied"); again.hidden = false; } return; }
    if (my !== live) return s.getTracks().forEach((x) => x.stop());
    stream = s; v.srcObject = s; cam.hidden = false;
    try { await v.play(); } catch {}
    let last = "";
    while (my === live) { // একই কোড পরপর দুবার পড়লে তবেই নেয়
      let code = "";
      try { code = cleanCode((await det.detect(v))[0]?.rawValue || "") || ""; } catch {}
      if (my !== live) return;
      if (code && code === last && !badCheck(code)) {
        stop(); navigator.vibrate?.(60); inp.value = code; showPos(); msg.textContent = t("gotCode"); again.hidden = false;
        return void (auto ? go() : $(".btn.main").focus());
      }
      if (code) last = code;
      await new Promise((r) => setTimeout(r, 120));
    }
  };
  $("form").onsubmit = (e) => { e.preventDefault(); go(); };
  $("[data-x]").onclick = close; again.onclick = start;
  d.showModal(); start();
}

const save = (p, codes) => call("PUT", "barcodes", { id: p.id, codes });
/** এক মালে নতুন বারকোড বসায়, তারপর done() */
export function assign(ix, p, done) {
  openScanner({ heading: title(p), button: t("saveCode"), submit: async (code) => {
    const other = findByCode(ix, code);
    if (other) return other.id === p.id ? t("codeHere") : t("codeTaken", { n: nameOf(other) });
    if ((p.codes || []).length >= 10) return t("x_invalid");
    await save(p, [...(p.codes || []), code]);
    toast(t("codeSaved")); await done();
  } });
}
export function findDialog(ix, found) {
  openScanner({ heading: t("scanFind"), button: t("home"), auto: true, submit: (code) => {
    const p = findByCode(ix, code);
    if (!p || !ix.buys.has(p.id)) return t(posByCode(code) ? "noInvYet" : "codeNone");
    found(p);
  } });
}
/** মালের পাতার বারকোড অংশ */
export function codeBlock(el, ix, p, done) {
  const codes = p.codes || [];
  el.innerHTML = `<h2>${t("barcode")}</h2>${codes.length ? `<ul class="codes">${codes.map((x, i) => `<li>${icon("barcode")}<b dir="ltr">${esc(x)}</b><button class="icon-btn" data-rm="${i}" aria-label="${t("del")} ${esc(x)}">${icon("x")}</button></li>`).join("")}</ul>` : `<p class="hint">${t("noCodeYet")}</p>`}
    <div class="actions"><button class="btn ghost" data-new>${icon("barcode")}${t(codes.length ? "codeMore" : "codeAdd")}</button></div>`;
  el.onclick = async (e) => {
    if (e.target.closest("[data-new]")) return assign(ix, p, done);
    const b = e.target.closest("[data-rm]");
    if (!b || !confirm(t("codeDel", { c: codes[+b.dataset.rm] }))) return;
    b.disabled = true;
    try { await save(p, codes.filter((_, i) => i !== +b.dataset.rm)); toast(t("codeGone")); await done(); } catch (x) { toast(errText(x)); b.disabled = false; }
  };
}
/** যেসব মালে এখনো বারকোড নেই: চাপ দিলেই স্ক্যান। খুঁজলে বারকোড থাকা মালও দেখায়। */
let find = "";
export function codeList(root, ix, head, done) {
  const all = [...ix.products.values()].filter((p) => ix.buys.has(p.id)), left = all.filter((p) => !p.codes?.length);
  const other = (p) => ["bn", "en", "ar"].filter((l) => l !== lang && p.name[l] && p.name[l] !== nameOf(p)).map((l) => `<bdi lang="${l}">${esc(p.name[l])}</bdi>`).join(" · ");
  const row = (p) => {
    const main = `<span class="item-main"><strong>${title(p)}</strong><span class="sub">${other(p)}</span>`;
    return p.codes?.length ? `<a class="item" href="#/p/${p.id}">${main}<span class="sub has-code" dir="ltr">${esc(p.codes[0])}</span></span></a>` : `<button class="item" data-p="${p.id}">${main}</span>${icon("barcode")}</button>`;
  };
  root.innerHTML = `<div class="page narrow">${head}<div class="searchbar">${icon("search")}<input id="cq" type="search" enterkeyhint="search" autocomplete="off" placeholder="${esc(t("search3"))}" aria-label="${esc(t("search3"))}" value="${esc(find)}"><button class="icon-btn" id="cclr" aria-label="${t("clear")}">${icon("x")}</button></div>
    <p class="hint code-n">${t("codeCount", { a: int(all.length - left.length), b: int(all.length) })}</p><div id="cl"></div></div>`;
  const q = root.querySelector("#cq"), clr = root.querySelector("#cclr"), box = root.querySelector("#cl");
  const paint = () => {
    find = q.value; clr.hidden = !find;
    const l = find.trim() ? search(ix, find).filter((p) => ix.buys.has(p.id)) : left;
    box.innerHTML = l.length ? `<div class="items">${l.map(row).join("")}</div>` : find.trim() ? `<div class="empty">${icon("search")}<h2>${t("noHit", { q: esc(find.trim()) })}</h2></div>` : `<div class="empty">${icon("barcode")}<h2>${t("codeAll")}</h2></div>`;
  };
  q.oninput = paint; clr.onclick = () => { q.value = ""; paint(); q.focus(); };
  box.onclick = (e) => { const b = e.target.closest("[data-p]"); if (b) assign(ix, ix.products.get(b.dataset.p), done); };
  paint();
}
