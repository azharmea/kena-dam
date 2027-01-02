import { LANGS, CURRENCIES, lang, setLang, applyLang, t, int, amount, money, date, month, nameOf, sizeOf, keep, recall, curName } from "./i18n.js";
import * as c from "./calc.js";
import { call, loadData, cached, deriveKey, forget } from "./api.js";
import { esc, icon, catIcon, supMark, supColor, shelfTag, prices, priceStack, priceCells, supName, title, qty, historyChart, toast, errText } from "./ui.js";
import { addView, itemView } from "./add.js";
import { codeBlock, codeList, findDialog } from "./barcode.js";
import { syncNames, posSearch, knownBy, clearNames } from "./names.js";
import { sellBlock, sellList } from "./sell.js";
import { gridBar, edge, sideEdge, gridOn, divider, dividerOn } from "./grid.js";
import { setPaper } from "./paper.js";

const VERSION = "2.10";
const app = document.getElementById("app");
let raw = null, ix = null, offline = false, query = "", cat = "", shown = 60, allDuels = false, mon = "", supFilter = "";

const applyTheme = () => { const m = recall("kd-theme"); m ? (document.documentElement.dataset.theme = m) : delete document.documentElement.dataset.theme; };
const catOf = (p) => ix.groups.get(p.group)?.cat || "other";
const pct = (x) => int(Math.round(x * 100));

// ---- খোঁজের পাতা ----
function itemRow(p) {
  const b = c.bestBuy(ix, p.id);
  return `<a class="item" data-id="${p.id}" href="#/p/${p.id}">${catIcon(catOf(p))}<span class="item-main"><strong>${title(p)}</strong><span class="sub">${b ? `${esc(supName(ix, b.supplier))} · ${date(b.date)}` : t(isLump(p.id) ? "lumpShort" : "free")}</span></span>
    ${b ? priceStack(ix, b) : ""}</a>`;
}
const bought = () => [...ix.products.values()].filter((p) => ix.buys.has(p.id));
const more = (n) => (n > 0 ? `<button class="more" data-more>${t("moreN", { n: int(n) })}</button>` : "");
/** POS-এ আছে কিন্তু এখনো কোনো ইনভয়েসে আসেনি */
function posRows(q) {
  const { hits, n } = posSearch(q, knownBy(ix));
  return n ? `<section class="block pos"><h2>${t("noInvItems")} <span class="count">${int(n)}</span></h2><div class="items">${hits.map((x) => `<div class="item"><span class="item-main"><strong dir="auto">${esc(x.name)}</strong><span class="sub"><bdi dir="ltr">${esc(x.raw)}</bdi></span></span>${x.carton ? `<em class="ctn">${t("carton")}</em>` : ""}</div>`).join("")}</div>${n > hits.length ? `<p class="hint">${t("posMore", { n: int(n - hits.length) })}</p>` : ""}</section>` : "";
}
function catalogBody() {
  const all = bought();
  if (query.trim()) {
    const pos = posRows(query), r = c.search(ix, query).filter((p) => ix.buys.has(p.id));
    return (r.length ? `<section class="block"><h2>${t("results", { n: int(r.length) })}</h2><div class="items">${r.slice(0, shown).map(itemRow).join("")}</div>${more(r.length - shown)}</section>`
      : pos ? "" : `<div class="empty">${icon("search")}<h2>${t("noHit", { q: esc(query.trim()) })}</h2><p>${t("noHitHelp")}</p></div>`) + pos;
  }
  if (!all.length) return `<div class="empty">${icon("invoice")}<h2>${t("noInv")}</h2><p>${t("noInvHelp")}</p><a class="btn main" href="#/add">${t("newInv")}</a></div>`;
  const cats = [...new Set(all.map(catOf))];
  const list = all.filter((p) => !cat || catOf(p) === cat).map((p) => ({ p, d: ix.buys.get(p.id)[0].date, paid: c.bestBuy(ix, p.id) ? 1 : 0 }))
    .sort((a, b) => b.paid - a.paid || (a.d < b.d ? 1 : a.d > b.d ? -1 : 0)).map((x) => x.p);
  return `<section class="block"><h2>${t("allItems")} <span class="count">${int(list.length)}</span></h2><label class="pick-sup"><span class="sr">${t("kind")}</span><select data-pick-cat>${["", ...cats].map((k) => `<option value="${k}" ${cat === k ? "selected" : ""}>${k ? t("cat_" + k) : `${t("kind")}: ${t("all")}`}</option>`).join("")}</select></label><div class="chips by-sup" role="group">${["", ...cats].map((k) => `<button data-cat="${k}" aria-pressed="${cat === k}">${k ? icon("c_" + k) + t("cat_" + k) : t("all")}</button>`).join("")}</div>
    <div class="items">${list.slice(0, shown).map(itemRow).join("")}</div>${more(list.length - shown)}</section>`;
}
/** এই মাসের হিসাব ও কোথায় কম দাম */
function overview(el) {
  if (!ix.invoices.length) return void (el.innerHTML = "");
  const months = [...new Set(ix.invoices.map((i) => i.date.slice(0, 7)))].sort();
  if (!months.includes(mon)) mon = months.at(-1);
  const at = months.indexOf(mon), list = ix.invoices.filter((i) => i.date.startsWith(mon) && i.currency === ix.currency);
  const total = list.reduce((s, i) => s + i.total, 0), short = list.reduce((s, i) => s + c.shortValue(i), 0);
  const by = {}; list.forEach((i) => (by[i.supplier] = (by[i.supplier] || 0) + i.total));
  const parts = Object.entries(by).sort((a, b) => b[1] - a[1]);
  const duels = c.crossSupplier(ix), show = allDuels ? duels : duels.slice(0, 3);
  el.innerHTML = `<section class="month"><div class="month-h"><button class="icon-btn" data-mon="${at - 1}" ${at > 0 ? "" : "disabled"} aria-label="${t("prevM")}">${icon("prev")}</button><span>${month(mon)}</span><button class="icon-btn flip" data-mon="${at + 1}" ${at < months.length - 1 ? "" : "disabled"} aria-label="${t("nextM")}">${icon("prev")}</button></div>
    ${list.length ? `<p class="month-t"><small>${t("spent")}</small><b>${amount(total, ix.currency)}</b> <span>${esc(curName(ix.currency))}</span></p>
    <div class="split-bar" aria-hidden="true">${parts.map(([id, v]) => `<i style="flex:${v};--c:${supColor(ix, id)}"></i>`).join("")}</div>
    <ul class="split-key">${parts.map(([id, v]) => `<li><a href="#/s/${id}"><i style="--c:${supColor(ix, id)}"></i>${esc(supName(ix, id))}<b>${amount(v, ix.currency)}</b></a></li>`).join("")}</ul>
    <dl><div><dt>${t("invShort")}</dt><dd>${int(list.length)}</dd></div>${short > 0 ? `<div class="miss"><dt>${t("notGot")}</dt><dd>${amount(short, ix.currency)}</dd></div>` : ""}</dl>` : `<p class="month-t"><small>${t("noMonth")}</small></p>`}</section>
    ${duels.length ? `<section class="block"><h2>${t("cheaper")}</h2><div class="items">${show.map(({ group, first, other, save, same }) => `<a class="duel" href="#/p/${first.product.id}"><span class="duel-h">${catIcon(group.cat)}<strong>${esc(nameOf(group))}${same ? ` <em class="same">${t("sameItem")}</em>` : ""}</strong><em class="save">${t("less", { n: pct(save) })}</em></span>
      ${[first, other].map((b, i) => `<span class="dr ${i ? "" : "win"}"><span class="dr-n">${supMark(ix, b.supplier)}<strong>${esc(supName(ix, b.supplier))}</strong><span class="sub">${esc(b.product.brand || nameOf(b.product))} ${esc(sizeOf(b.product.size))}</span></span>${priceCells(ix, b, "piece")}</span>`).join("")}</a>`).join("")}</div>
      ${duels.length > 3 ? `<button class="more" data-duels>${allDuels ? t("seeLess") : t("seeAll", { n: int(duels.length) })}</button>` : ""}<p class="hint">${t("cheaperNote")}</p></section>` : ""}`;
  el.onclick = (e) => {
    const m = e.target.closest("[data-mon]");
    if (m && !m.disabled) { mon = months[+m.dataset.mon]; overview(el); }
    if (e.target.closest("[data-duels]")) { allDuels = !allDuels; overview(el); }
  };
}
function home(root, wide) {
  root.innerHTML = `<div class="page"><h1 class="shop">${esc(raw.shop)}</h1><div class="searchbar">${icon("search")}<input id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="${esc(t("searchPh"))}" aria-label="${esc(t("searchPh"))}" value="${esc(query)}"><button class="icon-btn" id="clr" aria-label="${t("clear")}" ${query ? "" : "hidden"}>${icon("x")}</button><button class="icon-btn" id="scan" aria-label="${t("scanFind")}" title="${t("scanFind")}">${icon("barcode")}</button></div><nav class="quick"><a href="#/prices">${icon("tag")}${t("sellPrice")}</a><a href="#/barcodes">${icon("barcode")}${t("barcode")}</a></nav>${wide ? "" : `<div id="ov"></div>`}<div id="body">${catalogBody()}</div></div>`;
  const q = root.querySelector("#q"), body = root.querySelector("#body"), clr = root.querySelector("#clr"), ov = root.querySelector("#ov");
  if (ov) { overview(ov); ov.hidden = !!query.trim(); }
  const qk = root.querySelector(".quick"); qk.hidden = !!query.trim();
  const paint = () => { body.innerHTML = catalogBody(); select(); };
  const upd = () => { query = q.value; shown = 60; clr.hidden = !query; qk.hidden = !!query.trim(); if (ov) ov.hidden = !!query.trim(); paint(); };
  root.querySelector("#scan").onclick = () => findDialog(ix, (p) => { location.hash = "#/p/" + p.id; });
  q.oninput = upd; clr.onclick = () => { q.value = ""; upd(); q.focus(); };
  body.onchange = (e) => { if (e.target.matches("[data-pick-cat]")) { cat = e.target.value; shown = 60; paint(); body.querySelector("[data-pick-cat]").focus({ preventScroll: true }); } };
  body.onclick = (e) => {
    const b = e.target.closest("[data-cat]");
    if (b) { const x = b.parentNode.scrollLeft; cat = b.dataset.cat; shown = 60; paint(); body.querySelector(".chips").scrollLeft = x; body.querySelector(`[data-cat="${cat}"]`).focus({ preventScroll: true }); }
    if (e.target.closest("[data-more]")) { shown += 100; paint(); }
  };
}

// ---- মালের পাতা ----
const head = (ttl, sub = "", back = "#/", lead = "") => `<header class="head"><a class="icon-btn" data-back href="${back}" aria-label="${t("back")}">${icon("back")}</a>${lead}<div><h1>${ttl}</h1>${sub ? `<p class="sub">${sub}</p>` : ""}</div></header>`;
function rankRows(rows, lead, name, self) {
  const val = (b) => (lead === "base" ? b.base : b.unit), min = val(rows[0]);
  return `<ol class="rank">${rows.map((b, i) => `<li class="${i ? "" : "win"}"><a href="${name(b).href}"><span class="rank-h">${supMark(ix, b.supplier)}<span class="r-name"><strong>${name(b).main}</strong><span class="sub">${name(b).sub}${self && b.product.id === self ? ` · <em class="same">${t("thisItem")}</em>` : ""}</span></span>
    <em class="r-pct">${i && val(b) > min ? t("more", { n: pct(val(b) / min - 1) }) : i ? "" : t("cheapest")}</em></span>${priceCells(ix, b, "piece")}</a></li>`).join("")}</ol>`;
}
function product(root, id) {
  const p = ix.products.get(id), buys = ix.buys.get(id);
  if (!p || !buys) return missing(root);
  const latest = c.latestBySupplier(ix, id), group = c.compareGroup(ix, p.group), en = p.name.en;
  root.innerHTML = `<div class="page doc">${head(title(p), lang !== "en" && en && en !== nameOf(p) ? `<span dir="ltr">${esc(en)}</span>` : "", "#/", catIcon(catOf(p)))}
    ${latest.length ? shelfTag(ix, latest[0], t(latest.length > 1 ? "best" : "onlyOne")) : `<p class="note">${t(isLump(id) ? "lumpOnly" : "freeOnly")}</p>`}
    <section class="block" id="sellb"></section>
    <div class="actions"><button class="btn ghost" id="share">${icon("share")}${t("share")}</button><button class="btn ghost" id="print">${icon("print")}${t("print")}</button><a class="btn ghost" href="#/item/${p.id}">${t("edit")}</a></div>
    ${latest.length > 1 ? `<section class="block"><h2>${t("bySupplier")}</h2>${rankRows(latest, "piece", (b) => ({ href: "#/i/" + b.inv.id, main: esc(supName(ix, b.supplier)), sub: date(b.date) }))}</section>` : latest.length ? `<p class="hint">${t("oneSource", { s: esc(supName(ix, latest[0].supplier)) })}</p>` : ""}
    ${group.length > 1 ? `<section class="block"><h2>${t("similar")}</h2>${rankRows(group, "base", (b) => ({ href: "#/p/" + b.product.id, main: title(b.product), sub: `${esc(supName(ix, b.supplier))} · ${date(b.date)}` }), id)}<p class="hint">${t("cheaperNote")}</p></section>` : ""}
    <section class="block" id="codes"></section>
    ${historyChart(ix, buys)}
    <section class="block"><h2>${t("log")}</h2><div class="log">${buys.map((b) => `<a href="#/i/${b.inv.id}">${supMark(ix, b.supplier)}<span class="grow"><strong>${date(b.date)}</strong><span class="sub">${esc(supName(ix, b.supplier))} · ${qty(b.line)}</span>${b.unit == null ? "" : `<span class="sub">${t("total")} ${money(b.line.total, b.inv.currency)}</span>`}</span>${b.unit == null ? `<b>${t("free")}</b>` : priceStack(ix, b)}</a>`).join("")}</div></section></div>`;
  sellBlock(root.querySelector("#sellb"), () => ix, id);
  codeBlock(root.querySelector("#codes"), ix, p, async () => { const y = scrollY; await refresh(false); product(root, id); scrollTo(0, y); });
  root.querySelector("#print").onclick = () => print();
  root.querySelector("#share").onclick = async () => {
    const text = [`${nameOf(p)} ${sizeOf(p.size)}`, ...latest.map((b, i) => `${i + 1}. ${supName(ix, b.supplier)}: ${prices(ix, b).map((x) => `${x.u} ${x.v}`).join(", ")} ${curName(ix.currency)} (${date(b.date)})`), t("vatIn")].join("\n");
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast(t("copied")); } } catch {}
  };
}

// ---- ইনভয়েস ----
/** দাম আছে, কিন্তু ছাড় মাল ধরে লেখা নেই বলে আসল কেনা দাম জানা যায় না */
const isLump = (id) => ix.buys.get(id)?.some((b) => b.unit != null && b.inv.flags?.includes("discount-lump"));
const invRow = (i, named = true) => `<a class="item" data-id="${i.id}" href="#/i/${i.id}">${supMark(ix, i.supplier, "lg")}<span class="item-main"><strong>${named ? esc(supName(ix, i.supplier)) : date(i.date)}${i.flags?.length ? ` <em class="flag" role="img" aria-label="${t("verify")}" title="${t("verify")}">!</em>` : ""}</strong><span class="sub">${named ? date(i.date) + " · " : ""}${t("itemsN", { n: int(i.lines.length) })}</span></span><span class="item-price"><b>${amount(i.total, i.currency)}</b><span class="sub">${i.payment ? t(i.payment) : esc(curName(i.currency))}</span></span></a>`;
const sums = (l) => { const m = {}; l.forEach((i) => (m[i.currency] = (m[i.currency] || 0) + i.total)); return Object.entries(m); };
function byMonth(list, named) {
  const m = new Map(); list.forEach((i) => { const k = i.date.slice(0, 7); m.has(k) || m.set(k, []); m.get(k).push(i); });
  return [...m].map(([k, l]) => `<section class="block"><h2 class="mh"><span>${month(k)}</span><span>${sums(l).map(([cur, v]) => money(v, cur)).join(" + ")}</span></h2><div class="items">${l.map((i) => invRow(i, named)).join("")}</div></section>`).join("");
}
function invoices(root) {
  const used = [...ix.suppliers.keys()].filter((id) => ix.invoices.some((i) => i.supplier === id));
  if (!used.includes(supFilter)) supFilter = "";
  root.innerHTML = `<div class="page"><header class="head"><h1>${t("invoices")}</h1><a class="btn main small" href="#/add">${icon("plus")}${t("newInv")}</a></header>${ix.invoices.length ? `<label class="pick-sup"><span class="sr">${t("suppliers")}</span><select>${["", ...used].map((k) => `<option value="${esc(k)}" ${supFilter === k ? "selected" : ""}>${k ? esc(supName(ix, k)) : `${t("suppliers")}: ${t("all")}`}</option>`).join("")}</select></label><div class="chips by-sup" role="group">${["", ...used].map((k) => `<button data-sup="${k}" aria-pressed="${supFilter === k}">${k ? supMark(ix, k) + esc(supName(ix, k)) : t("all")}</button>`).join("")}</div>${byMonth(ix.invoices.filter((i) => !supFilter || i.supplier === supFilter), true)}` : `<div class="empty">${icon("invoice")}<h2>${t("noInv")}</h2><p>${t("noInvHelp")}</p></div>`}</div>`;
  root.onchange = (e) => { if (e.target.matches(".pick-sup select")) { supFilter = e.target.value; invoices(root); select(); root.querySelector(".pick-sup select").focus({ preventScroll: true }); } };
  root.onclick = (e) => { const b = e.target.closest("[data-sup]"); if (b) { const x = b.parentNode.scrollLeft; supFilter = b.dataset.sup; invoices(root); select(); root.querySelector(".chips").scrollLeft = x; root.querySelector(`[data-sup="${supFilter}"]`).focus({ preventScroll: true }); } };
}
function invoice(root, id) {
  const i = ix.invoices.find((x) => x.id === id);
  if (!i) return missing(root);
  const row = (k, v) => (v == null ? "" : `<div><dt>${k}</dt><dd>${v}</dd></div>`), m = (v) => (v == null ? null : amount(v, i.currency));
  const short = c.shortValue(i);
  const flags = [...(i.flags || []).map((f) => t("f_" + f)), ...(c.totalsMatch(i) ? [] : [t("mismatch", { a: money(c.linesTotal(i), i.currency) })])];
  // টাকার ঘর কখনো এত ছোট হয় না যে সংখ্যা কেটে যায়
  const need = (f) => (Math.max(5, ...i.lines.map((l) => f(l).length)) * .6 + 1.15).toFixed(2) + "em";
  const kPrice = (l) => { const p = ix.products.get(l.product), u = c.unitPrice(l), k = p && c.cartonOf(ix, { product: p, line: l, unit: u }); return k ? (k.exact ? "" : "≈") + amount(k.price, i.currency) : ""; };
  const mins = `--m2:${need((l) => amount(c.unitPrice(l) ?? 0, i.currency) + ".")};--m3:${need(kPrice)};--m4:${need((l) => amount(l.total ?? 0, i.currency))}`;
  root.innerHTML = `<div class="page doc inv">${head(esc(supName(ix, i.supplier)), date(i.date), "#/invoices", supMark(ix, i.supplier, "lg"))}
    ${gridBar()}<div class="sheet"><article class="bill" style="${mins}"><dl class="facts">${row(t("invNo"), i.number ? `<span dir="ltr">${esc(i.number)}</span>` : t("noNumber"))}${row(t("date"), date(i.date))}${row(t("pay"), i.payment ? t(i.payment) : null)}${row(t("due"), i.due ? date(i.due) : null)}</dl>
    <div role="grid" aria-label="${t("item")}"><div class="bl bl-h" role="row"><span class="no" role="columnheader">#</span><span class="nm" data-col role="columnheader">${t("item")}${edge(0)}</span><span class="q" data-col role="columnheader">${t("qty")}${edge(1)}</span><span class="u" data-col role="columnheader">${t("u_piece")}${edge(2)}</span><span class="ct" data-col role="columnheader">${t("u_carton")}${edge(3)}</span><span class="tt" data-col role="columnheader">${t("total")}</span></div>
    ${i.lines.map((l, n) => { const p = ix.products.get(l.product), u = c.unitPrice(l), kp = kPrice(l); return `<div class="bl" role="row" data-n="${n}" aria-selected="false" tabindex="-1"><span class="no" role="gridcell">${int(n + 1)}</span><span class="nm" role="gridcell"><a href="#/p/${l.product}" tabindex="-1"><strong>${p ? title(p) : "?"}</strong></a><span class="sub q1">${qty(l)}</span></span><span class="q sub" role="gridcell">${qty(l)}</span><span class="u" role="gridcell"><b>${u == null ? t("free") : amount(u, i.currency)}</b>${u == null ? "" : `<small> ${t("u_piece")}</small>`}</span><span class="ct" role="gridcell">${kp ? `<bdi dir="ltr">${kp}</bdi><small> ${t("u_carton")}</small>` : ""}</span><span class="tt" role="gridcell">${u == null ? "" : `<small>${t("total")} </small>${amount(l.total, i.currency)}`}</span></div>`; }).join("")}</div>
    <dl class="totals">${row(t("subtotal"), m(i.subtotal))}${row(t("discount"), i.discount ? m(i.discount) : null)}${row(t("tax") + (i.taxRate ? ` ${int(i.taxRate)}%` : ""), m(i.tax))}<div class="grand"><dt>${t("grand")}</dt><dd>${money(i.total, i.currency)}</dd></div>${short > 0 ? `<div class="warn"><dt>${t("shortVal")}</dt><dd>${amount(short, i.currency)}</dd></div>` : ""}</dl></article>${sideEdge()}</div>
    ${flags.length ? `<div class="note"><strong>${t("verify")}</strong><ul>${flags.map((f) => `<li>${f}</li>`).join("")}</ul></div>` : ""}
    <div class="actions"><button class="btn ghost" id="print">${icon("print")}${t("print")}</button><a class="btn ghost" href="#/edit/${i.id}">${t("edit")}</a><button class="btn danger" id="del">${t("del")}</button></div></div>`;
  gridOn(root, id);
  setPaper(ix, raw.shop, i, raw.details);
  root.querySelector("#print").onclick = () => print();
  root.querySelector("#del").onclick = async () => {
    if (!confirm(t("delAsk"))) return;
    try { await call("DELETE", "invoice/" + encodeURIComponent(i.id)); toast(t("deleted")); await refresh(false); location.hash === "#/invoices" ? render(true) : (location.hash = "#/invoices"); } catch (e) { toast(errText(e)); }
  };
}

// ---- কোম্পানি ----
const invOf = (id) => ix.invoices.filter((i) => i.supplier === id);
const supList = () => [...ix.suppliers.values()].map((s) => ({ s, l: invOf(s.id) })).filter((x) => x.l.length).sort((a, b) => (a.l[0].date < b.l[0].date ? 1 : -1));
function suppliers(root) {
  root.innerHTML = `<div class="page"><header class="head"><h1>${t("suppliers")}</h1></header><div class="items">${supList().map(({ s, l }) => `<a class="item" data-id="${s.id}" href="#/s/${s.id}">${supMark(ix, s.id, "lg")}<span class="item-main"><strong>${esc(nameOf(s))}</strong><span class="sub">${t("invN", { n: int(l.length) })} · ${t("last", { d: date(l[0].date) })}</span></span><span class="item-price">${sums(l).map(([k, v]) => `<b>${amount(v, k)}</b><span class="sub">${esc(curName(k))}</span>`).join("")}</span></a>`).join("")}</div></div>`;
}
function supplier(root, id) {
  const s = ix.suppliers.get(id); if (!s) return missing(root);
  const l = invOf(id), kinds = new Set(l.flatMap((i) => i.lines.map((x) => x.product))).size;
  root.innerHTML = `<div class="page">${head(esc(nameOf(s)), `${t("invN", { n: int(l.length) })} · ${t("products", { n: int(kinds) })}`, "#/suppliers", supMark(ix, id, "lg"))}<dl class="totals bill-lite">${sums(l).map(([k, v]) => `<div class="grand"><dt>${t("bought")}</dt><dd>${money(v, k)}</dd></div>`).join("")}</dl>${byMonth(l, false)}</div>`;
}

// ---- সেটিংস ----
const field = (id, lab, ctl, help = "") => `<div class="field"><label for="${id}">${lab}</label>${ctl}${help ? `<small>${help}</small>` : ""}</div>`;
const langPick = () => `<div class="seg" role="group" aria-label="${t("language")}">${Object.entries(LANGS).map(([k, v]) => `<button type="button" data-lang="${k}" lang="${k}" aria-pressed="${k === lang}">${v.label}</button>`).join("")}</div>`;
const curSelect = (v) => `<select id="cur">${[...new Set([v, ...CURRENCIES])].map((k) => `<option value="${k}" ${k === v ? "selected" : ""}>${k}</option>`).join("")}</select>`;
function download(name, type, body) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
function csv() {
  const q = (v) => { if (v?.code != null) return v.code ? `"=""${v.code}"""` : ""; let s = String(v ?? ""); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const rows = [[t("date"), t("supplier"), t("invNo"), t("item"), t("barcode"), t("size"), t("qty"), t("total"), t("perPiece"), t("currency"), t("sellPrice")]];
  for (const i of ix.invoices) for (const l of i.lines) {
    const p = ix.products.get(l.product), u = c.unitPrice(l);
    rows.push([i.date.split("-").reverse().join("/"), supName(ix, i.supplier), i.number, nameOf(p), { code: (p?.codes || []).join(" ") }, sizeOf(p?.size), l.units, l.total, u?.toFixed(3), i.currency, p?.sell]);
  }
  return "\ufeff" + rows.map((r) => r.map(q).join(",")).join("\r\n");
}
function settings(root) {
  const th = recall("kd-theme") || "";
  root.innerHTML = `<div class="page narrow"><header class="head"><h1>${t("settings")}</h1></header>
    <section class="block"><h2>${t("language")}</h2>${langPick()}</section>
    <section class="block"><h2>${t("theme")}</h2><div class="seg" role="group">${[["", "auto"], ["light", "light"], ["dark", "dark"]].map(([k, l]) => `<button data-theme-set="${k}" aria-pressed="${th === k}">${t(l)}</button>`).join("")}</div></section>
    <form class="block" id="fs"><h2>${t("shop")}</h2>${field("shop", t("shop"), `<input id="shop" maxlength="80" value="${esc(raw.shop)}" required>`)}${field("cur", t("currency"), curSelect(raw.currency))}<p class="err" role="alert"></p><button class="btn main">${t("saveSet")}</button></form>
    <section class="block"><h2>${t("scanSet")}</h2><p>${raw.scan?.on ? t("scanOn", { a: int(raw.scan.used), b: int(raw.scan.limit) }) : t("scanOff")}</p></section>
    <section class="block"><h2>${t("barcode")}</h2><p>${t("codeHelp2")}</p><div class="actions"><a class="btn ghost" href="#/barcodes">${icon("barcode")}${t("codeTodo")}</a></div></section>
    <section class="block"><h2>${t("backup")}</h2><div class="actions"><button class="btn ghost" id="csv">${t("csv")}</button><button class="btn ghost" id="json">${t("jsonB")}</button></div></section>
    <form class="block" id="fp"><h2>${t("password")}</h2><input type="text" autocomplete="username" value="${esc(raw.user)}" hidden>${field("p1", t("oldPass"), `<input id="p1" type="password" autocomplete="current-password" required>`)}${field("p2", t("newPass"), `<input id="p2" type="password" autocomplete="new-password" minlength="10" required>`, t("passHelp"))}<p class="err" role="alert"></p><button class="btn ghost">${t("password")}</button></form>
    <div class="actions"><button class="btn danger" id="out">${t("logout")}</button><span class="sub">${t("version")} ${VERSION} · ${esc(raw.user)}</span></div></div>`;
  const $ = (s) => root.querySelector(s), stamp = () => new Date().toISOString().slice(0, 10).split("-").reverse().join("-");
  root.onclick = (e) => { const b = e.target.closest("[data-theme-set]"); if (b) { keep("kd-theme", b.dataset.themeSet || null); applyTheme(); settings(root); } };
  const run = (f, fn) => (f.onsubmit = async (e) => { e.preventDefault(); const er = f.querySelector(".err"), b = f.querySelector(".btn"); er.textContent = ""; b.disabled = true; try { await fn(); } catch (x) { er.textContent = errText(x); } b.disabled = false; });
  run($("#fs"), async () => { await call("PUT", "settings", { shop: $("#shop").value, currency: $("#cur").value }); await refresh(); toast(t("setSaved")); });
  run($("#fp"), async () => {
    if ($("#p2").value.length < 10) return void ($("#fp .err").textContent = t("passHelp"));
    await call("POST", "password", { oldKey: await deriveKey(raw.user, $("#p1").value), newKey: await deriveKey(raw.user, $("#p2").value) });
    $("#p1").value = $("#p2").value = ""; toast(t("passChanged"));
  });
  $("#csv").onclick = () => download(`kena-dam-${stamp()}.csv`, "text/csv;charset=utf-8", csv());
  $("#json").onclick = () => download(`kena-dam-${stamp()}.json`, "application/json", JSON.stringify(raw, null, 1));
  $("#out").onclick = async () => { try { await call("POST", "logout"); await forget(); clearNames(); keep("kd-draft", null); keep("kd-scan", null); keep("kd-in", null); raw = ix = null; query = ""; history.replaceState(null, "", "#/"); gate({ ready: true }); } catch (e) { toast(errText(e)); } };
}
const missing = (root) => { root.innerHTML = `<div class="page">${head(t("notFound"))}</div>`; };

// ---- লগইন ও প্রথমবার চালু ----
function gate(st) {
  const first = !st.ready;
  const blocked = first && !st.codeSet;
  app.className = "gate";
  app.innerHTML = `<main class="gate-box"><div class="gate-tag"><div class="tag-top"><span>${t("app")}</span></div><p>${t("tagline")}</p></div>${langPick()}
    ${blocked ? `<div class="note"><p>${t("noCode")}</p></div><button class="btn ghost" id="again">${t("retry")}</button>` : `<form>${first ? `<h1>${t("setupT")}</h1><p class="hint">${t("setupP")}</p>` : `<h1>${t("login")}</h1>`}
    ${first ? field("code", t("code"), `<input id="code" type="password" autocomplete="off" required>`, t("codeHelp")) + field("shop", t("shop"), `<input id="shop" maxlength="80" required>`) + field("cur", t("currency"), curSelect("SAR")) : ""}
    ${field("u", t("username"), `<input id="u" dir="ltr" autocomplete="username" autocapitalize="none" spellcheck="false" pattern="[A-Za-z0-9._\\-]{3,40}" required>`, first ? t("userHelp") : "")}
    ${field("p", t("pass"), `<input id="p" type="password" autocomplete="${first ? "new-password" : "current-password"}" ${first ? 'minlength="10"' : ""} required>`, first ? t("passHelp") : "")}
    <p class="err" role="alert"></p><button class="btn main">${t(first ? "start" : "login")}</button></form>`}</main>`;
  app.onclick = (e) => { const b = e.target.closest("[data-lang]"); if (b) { setLang(b.dataset.lang); gate(st); } };
  const again = app.querySelector("#again"); if (again) again.onclick = () => boot();
  const f = app.querySelector("form");
  if (f) f.onsubmit = async (e) => {
    e.preventDefault();
    const $ = (s) => f.querySelector(s), b = $(".btn"), u = $("#u").value.trim().toLowerCase();
    $(".err").textContent = ""; b.disabled = true;
    try {
      const key = await deriveKey(u, $("#p").value);
      await call("POST", first ? "setup" : "login", first ? { username: u, key, code: $("#code").value.trim(), shop: $("#shop").value.trim(), currency: $("#cur").value } : { username: u, key });
      await refresh();
    } catch (x) { $(".err").textContent = errText(x); b.disabled = false; if (x.code === "already_setup") gate({ ready: true }); }
  };
}

// ---- কাঠামো ও চলাচল ----
const NAV = [["#/", "search", "home"], ["#/invoices", "invoice", "invoices"], ["#/add", "plus", "add"], ["#/suppliers", "truck", "suppliers"], ["#/settings", "gear", "settings"]];
const SECTION = { "": "", p: "", invoices: "invoices", i: "invoices", edit: "invoices", suppliers: "suppliers", s: "suppliers" };
const wideQ = matchMedia("(min-width:1080px)");
let depth = 0, typed = false;
const parse = () => { const [, page = "", id] = (location.hash || "#/").split("/"); return { page, arg: id && decodeURIComponent(id) }; };
/** কম্পিউটারে বাঁ পাশের তালিকায় খোলা জিনিসটা চিহ্নিত রাখে */
function select() {
  const d = app.querySelector(".detail"); if (!d) return;
  app.querySelectorAll(".master [data-id]").forEach((a) => (a.dataset.id === d.dataset.open ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
}
function frame() {
  app.className = "shell";
  app.innerHTML = `<nav class="nav" aria-label="${t("app")}"><span class="brand"><img src="/icons/icon.svg" alt="" width="36" height="36">${t("app")}</span>${NAV.map(([h, i, l]) => `<a href="${h}" class="${l === "add" ? "nav-add" : ""}">${icon(i)}<span>${t(l)}</span></a>`).join("")}</nav>
    <main><div class="topbar">${langPick()}</div><p class="offline" hidden>${t("offline")}</p><div id="view"></div></main>`;
  app.oninput = (e) => { if (e.target.closest("form,.sell") || e.target.matches(".sell-in input")) typed = true; };
  app.onclick = (e) => {
    const b = e.target.closest("[data-lang]"); if (b) {
      // অর্ধেক লেখা ফর্ম ভাষা বদলালে যেন চুপচাপ হারিয়ে না যায় (নতুন ইনভয়েস নিজেই জমা থাকে)
      if (b.dataset.lang === lang || (typed && !["", "add"].includes(parse().page) && !confirm(t("langAsk")))) return;
      const y = scrollY; setLang(b.dataset.lang); render(true); scrollTo(0, y); return;
    }
    const k = e.target.closest("[data-back]"); if (k && depth > 0) { e.preventDefault(); depth -= 2; history.back(); }
  };
}
function render(fresh) {
  if (!ix) return;
  typed = false; setPaper();
  const { page, arg } = parse(), wide = wideQ.matches;
  if (arg && page in SECTION) lastOpen["#/" + SECTION[page]] = arg;
  if (fresh === true || !app.querySelector("#view")) frame();
  const on = "#/" + (SECTION[page] ?? page), view = app.querySelector("#view");
  app.querySelectorAll(".nav a").forEach((a) => (a.getAttribute("href") === on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  app.querySelector(".offline").hidden = !offline;
  const split = wide && page in SECTION && page !== "edit", sec = SECTION[page];
  const d = document.createElement("div"); d.className = "detail";
  if (split) {
    if (view.dataset.sec !== "x" + sec || !view.querySelector(".master")) {
      view.className = "split"; view.dataset.sec = "x" + sec; view.innerHTML = '<div class="master"></div>' + divider(); dividerOn(view);
      const m = view.firstChild;
      sec === "" ? home(m, true) : sec === "invoices" ? invoices(m) : suppliers(m);
    } else view.querySelector(".detail")?.remove();
    view.append(d);
    const id = arg || (sec === "invoices" ? ix.invoices[0]?.id : sec === "suppliers" ? supList()[0]?.s.id : null);
    d.dataset.open = id || "";
    if (sec === "") { if (arg) product(d, arg); else { d.innerHTML = '<div class="page"><div id="ov"></div></div>'; overview(d.querySelector("#ov")); } }
    else if (id) sec === "invoices" ? invoice(d, id) : supplier(d, id);
    return select();
  }
  view.className = ""; delete view.dataset.sec; view.replaceChildren(d);
  if (page === "") home(d);
  else if (page === "p") product(d, arg);
  else if (page === "invoices") invoices(d);
  else if (page === "i") invoice(d, arg);
  else if (page === "suppliers") suppliers(d);
  else if (page === "s") supplier(d, arg);
  else if (page === "settings") settings(d);
  else if (page === "prices") sellList(d, () => ix, head(t("sellPrice"), t("perPiece")));
  else if (page === "barcodes") { const draw = () => codeList(d, ix, head(t("codeTodo"), "", "#/settings"), async () => { await refresh(false); draw(); }); draw(); }
  else if (page === "add" || page === "edit") {
    const inv = page === "edit" ? ix.invoices.find((x) => x.id === arg) : null;
    if (page === "edit" && !inv) return missing(d);
    addView(d, ix, inv, async (nid) => { await refresh(false); delete view.dataset.sec; location.hash = "#/i/" + nid; }, raw.scan);
  } else if (page === "item" && ix.products.get(arg)) itemView(d, ix, ix.products.get(arg), async () => { await refresh(false); delete view.dataset.sec; location.hash = "#/p/" + arg; });
  else missing(d);
  // তালিকায় ফিরলে শেষ খোলা জিনিসটা চেনা যায়
  const seen = lastOpen[on]; if (seen && page in SECTION && !arg) d.querySelector(`[data-id="${CSS.escape(seen)}"]`)?.setAttribute("aria-current", "true");
}
const lastOpen = {};
const scrolls = {};
let current = location.hash;
addEventListener("hashchange", () => { scrolls[current] = scrollY; current = location.hash; depth++; render(); scrollTo(0, scrolls[current] && /^#?\/?(invoices|suppliers)?$/.test(current) ? scrolls[current] : 0); });
wideQ.addEventListener("change", () => { if (!/^#\/(add|edit|item|settings|barcodes|prices)/.test(location.hash)) render(true); });

const use = (r) => { raw = r.data; offline = r.offline; ix = c.buildIndex(raw, raw.currency); names(); };
async function names() { // তালিকা এলে খোলা খোঁজের ফল আবার আঁকে
  if ((await syncNames(raw?.names)) && raw && query.trim()) { const b = app.querySelector("#body"); if (b) { b.innerHTML = catalogBody(); select(); } }
}
async function refresh(draw = true) {
  const r = await loadData();
  const same = raw && JSON.stringify(raw) === JSON.stringify(r.data) && offline === r.offline;
  use(r); keep("kd-in", "1");
  if (draw === true || (draw === "quiet" && !same && !/^#\/(add|edit|item|settings|barcodes|prices)/.test(location.hash))) render(true);
  else if (app.querySelector(".offline")) app.querySelector(".offline").hidden = !offline;
}
const skeleton = () => { app.className = "shell"; app.innerHTML = `<main><div class="page sk" aria-busy="true"><i></i><i class="t"></i><i class="b"></i>${"<i></i>".repeat(6)}</div></main>`; };
async function boot() {
  applyTheme(); applyLang();
  try {
    // আগে জমা রাখা হিসাব সঙ্গে সঙ্গে দেখায়, পেছনে নতুনটা আনে
    const old = recall("kd-in") && (await cached());
    if (old) { use({ data: old, offline: false }); render(true); } else if (recall("kd-in")) skeleton();
    await refresh(old ? "quiet" : true);
  } catch (e) {
    if (e.status === 401) { raw = ix = null; keep("kd-in", null); try { return gate(await call("GET", "state")); } catch (x) { e = x; } }
    app.className = "gate";
    app.innerHTML = `<main class="gate-box"><div class="note"><p>${errText(e)}</p></div><button class="btn main" id="again">${t("retry")}</button></main>`;
    app.querySelector("#again").onclick = boot;
  }
}
addEventListener("online", () => { if (raw && offline) refresh("quiet").catch(() => {}); });
boot();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
