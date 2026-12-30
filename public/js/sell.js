// বিক্রি দাম: মালের পাতায়, আর এক পাতায় সব মালের জন্য। ইনভয়েস কখনো এই দাম বদলায় না।
import { t, int, amount, lang, nameOf, sizeOf, curName } from "./i18n.js";
import { lastCost, lastBuy, margin, search, cleanPrice } from "./calc.js";
import { call } from "./api.js";
import { esc, icon, title, toast, errText } from "./ui.js";
import { parseNum } from "./add.js";
import { xlsx } from "./xlsx.js";

const show = (v) => (v == null ? "" : String(v));
/** "লাভ 0.50 (৩২%)" বা "কেনা দামের কম" */
function profit(ix, p, sell) {
  const m = margin(lastCost(ix, p.id), sell);
  if (!m) return "";
  return m.gain < 0 ? `<span class="low">${t("sellLow", { a: amount(-m.gain, ix.currency) })}</span>` : `<span class="gain">${t("gain", { a: amount(m.gain, ix.currency), p: int(Math.round(m.rate * 100)) })}</span>`;
}
/** ঘরের লেখা → দাম, খালি হলে null, ভুল হলে undefined */
const read = (s) => (s.trim() ? cleanPrice(parseNum(s)) ?? undefined : null);
async function save(cur, id, price) {
  await call("PUT", "prices", { id, price });
  const p = cur().products.get(id); // পেছনে নতুন হিসাব এসে থাকলেও ঠিক জায়গায় বসে
  if (p) price == null ? delete p.sell : (p.sell = price);
}

/** মালের পাতার অংশ */
export function sellBlock(el, cur, id) {
  const ix = cur(), p = ix.products.get(id), cost = lastCost(ix, id);
  el.innerHTML = `<h2>${t("sellPrice")}</h2><form class="sell" novalidate><div class="join"><input id="sell" inputmode="decimal" dir="ltr" autocomplete="off" aria-label="${t("sellPrice")}" placeholder="0.00" value="${show(p.sell)}"><button class="btn main">${t("saveShort")}</button></div>
    <p class="sell-info">${cost == null ? "" : `<span>${t("lastCost", { a: amount(cost, ix.currency) })}</span>`}<span id="pf">${profit(ix, p, p.sell)}</span></p><p class="err" role="alert"></p></form>`;
  const inp = el.querySelector("#sell"), err = el.querySelector(".err"), btn = el.querySelector(".btn");
  inp.oninput = () => { err.textContent = ""; el.querySelector("#pf").innerHTML = profit(ix, p, read(inp.value)); };
  el.firstElementChild.nextElementSibling.onsubmit = async (e) => {
    e.preventDefault();
    const v = read(inp.value);
    if (v === undefined) return void (err.textContent = t("x_price"));
    btn.disabled = true; err.textContent = "";
    try { await save(cur, id, v); p.sell = v ?? undefined; inp.value = show(v); inp.blur(); toast(t(v == null ? "sellGone" : "sellSaved")); } catch (x) { err.textContent = errText(x); }
    btn.disabled = false;
  };
}

let find = "", mode = "none";
/** সব মালের বিক্রি দাম এক পাতায়: ঘর ছাড়লেই জমা হয় */
export function sellList(root, cur, head) {
  const all = () => [...cur().products.values()].filter((p) => cur().buys.has(p.id));
  const isLow = (p) => margin(lastCost(cur(), p.id), p.sell)?.gain < 0;
  const FILTER = { none: (p) => p.sell == null, all: () => true, low: isLow };
  root.innerHTML = `<div class="page narrow">${head}<div class="searchbar">${icon("search")}<input id="sq" type="search" enterkeyhint="search" autocomplete="off" placeholder="${esc(t("search3"))}" aria-label="${esc(t("search3"))}" value="${esc(find)}"><button class="icon-btn" id="sclr" aria-label="${t("clear")}">${icon("x")}</button></div>
    <div class="chips code-n" role="group"></div><div id="sl"></div>
    <section class="block"><h2>${t("sellFile")}</h2><p>${t("sellFileP")}</p><div class="actions"><button class="btn ghost" id="sx">${t("sellFileB")}</button></div></section></div>`;
  const q = root.querySelector("#sq"), clr = root.querySelector("#sclr"), box = root.querySelector("#sl"), chips = root.querySelector(".chips");
  const paintChips = () => { const l = all(); chips.innerHTML = Object.entries(FILTER).map(([k, f]) => `<button data-f="${k}" aria-pressed="${mode === k && !find.trim()}">${t("sf_" + k)} <span>${int(l.filter(f).length)}</span></button>`).join(""); };
  const row = (p) => {
    const c = lastCost(cur(), p.id), ar = lang !== "ar" && p.name.ar ? `<span class="sub"><bdi lang="ar">${esc(p.name.ar)}</bdi></span>` : "";
    return `<div class="item sell-row" data-id="${p.id}"><a class="item-main" href="#/p/${p.id}"><strong>${title(p)}</strong>${ar}<span class="sub">${c == null ? "" : t("lastCost", { a: amount(c, cur().currency) })}</span></a>
      <span class="sell-in"><input inputmode="decimal" enterkeyhint="next" dir="ltr" autocomplete="off" placeholder="0.00" aria-label="${esc(t("sellPrice"))}, ${esc(nameOf(p))} ${esc(sizeOf(p.size))}" value="${show(p.sell)}"><span class="st" role="status">${profit(cur(), p, p.sell)}</span></span></div>`;
  };
  const paint = () => {
    find = q.value; clr.hidden = !find; paintChips();
    const l = find.trim() ? search(cur(), find).filter((p) => cur().buys.has(p.id)) : all().filter(FILTER[mode]);
    box.innerHTML = l.length ? `<div class="items">${l.map(row).join("")}</div>` : `<div class="empty"><h2>${find.trim() ? t("noHit", { q: esc(find.trim()) }) : t(mode === "low" ? "lowNone" : "sellAll")}</h2></div>`;
  };
  q.oninput = paint; clr.onclick = () => { q.value = ""; paint(); q.focus(); };
  chips.onclick = (e) => { const b = e.target.closest("[data-f]"); if (b) { mode = b.dataset.f; q.value = ""; paint(); } };
  box.oninput = (e) => { const r = e.target.closest(".sell-row"); r.querySelector(".st").innerHTML = profit(cur(), cur().products.get(r.dataset.id), read(e.target.value)); };
  box.onkeydown = (e) => {
    if (e.key !== "Enter" || e.target.tagName !== "INPUT") return;
    e.preventDefault(); const l = [...box.querySelectorAll("input")]; (l[l.indexOf(e.target) + 1] || e.target).focus(); if (l.at(-1) === e.target) e.target.blur();
  };
  box.onchange = async (e) => {
    const inp = e.target, r = inp.closest(".sell-row"), st = r.querySelector(".st"), id = r.dataset.id, v = read(inp.value);
    if (v === undefined) return void (st.innerHTML = `<span class="low">${t("x_price")}</span>`);
    const turn = (inp._turn = (inp._turn || 0) + 1);
    try {
      await (inp._last = Promise.resolve(inp._last).catch(() => {}).then(() => save(cur, id, v))); // একই ঘরের দুটো বদল পরপর যায়
      if (turn !== inp._turn) return;
      if (document.activeElement !== inp) inp.value = show(v);
      st.innerHTML = (v == null ? "" : `<b class="gain" aria-label="${t("sellSaved")}">✓</b> `) + profit(cur(), cur().products.get(id), v); paintChips();
    } catch (x) { st.innerHTML = `<span class="low">${errText(x)}</span>`; }
  };
  root.querySelector("#sx").onclick = () => {
    const list = all(), ok = list.filter((p) => p.codes?.length);
    if (!ok.length) return toast(t("sellFileNone"));
    const cur0 = cur();
    const rows = [["Barcode", "Name", "NameAr", "Size", "SellPrice", "BuyPrice", "BuyDate", "OtherBarcodes", "Currency"], ...ok.map((p) => [p.codes[0], p.name.en || nameOf(p), p.name.ar || "", sizeOf(p.size), p.sell ?? "", lastCost(cur0, p.id) == null ? "" : Math.round(lastCost(cur0, p.id) * 1000) / 1000, lastBuy(cur0, p.id)?.date.split("-").reverse().join("/") ?? "", p.codes.slice(1).join(" "), cur0.currency])];
    const a = document.createElement("a"); a.href = URL.createObjectURL(xlsx(rows)); a.download = `prices-${new Date().toISOString().slice(0, 10).split("-").reverse().join("-")}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast(t("sellFileOk", { a: int(ok.length), b: int(list.length - ok.length) }));
  };
  paint();
}
