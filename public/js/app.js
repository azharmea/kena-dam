import { LANGS, CURRENCIES, lang, setLang, applyLang, t, int, amount, money, date, nameOf, sizeOf, keep, recall, curName } from "./i18n.js";
import * as c from "./calc.js";
import { call, loadData, deriveKey, forget } from "./api.js";
import { esc, icon, shelfTag, supName, title, per, qty, historyChart, toast, errText } from "./ui.js";
import { addView } from "./add.js";

const VERSION = "1.1";
const app = document.getElementById("app");
let raw = null, ix = null, offline = false, query = "", cat = "";

const applyTheme = () => { const m = recall("kd-theme"); m ? (document.documentElement.dataset.theme = m) : delete document.documentElement.dataset.theme; };
const catOf = (p) => ix.groups.get(p.group)?.cat || "other";
const pct = (x) => int(Math.round(x * 100));

// ---- খোঁজের পাতা ----
function itemRow(p) {
  const list = c.latestBySupplier(ix, p.id), b = list[0];
  return `<a class="item" href="#/p/${p.id}"><span class="item-main"><strong>${title(p)}</strong><span class="sub">${b ? `${esc(supName(ix, b.supplier))} · ${date(b.date)}` : ix.buys.has(p.id) ? t("free") : ""}</span></span>
    ${b ? `<span class="item-price"><b>${amount(b.unit, ix.currency)}</b><span class="sub">${b.base != null && p.size.u !== "pc" ? `${amount(b.base, ix.currency)} ${per(p.size)}` : t("perPiece")}</span></span>` : ""}</a>`;
}
function homeBody() {
  const all = [...ix.products.values()].filter((p) => ix.buys.has(p.id));
  if (query.trim()) {
    const r = c.search(ix, query).filter((p) => ix.buys.has(p.id));
    return r.length ? `<section class="block"><h2>${t("results", { n: int(r.length) })}</h2><div class="items">${r.slice(0, 100).map(itemRow).join("")}</div></section>`
      : `<div class="empty"><h2>${t("noHit", { q: esc(query.trim()) })}</h2><p>${t("noHitHelp")}</p></div>`;
  }
  if (!all.length) return `<div class="empty"><h2>${t("noInv")}</h2><p>${t("noInvHelp")}</p><a class="btn main" href="#/add">${t("newInv")}</a></div>`;
  const cross = c.crossSupplier(ix).slice(0, 6), cats = [...new Set(all.map(catOf))];
  const shown = all.filter((p) => !cat || catOf(p) === cat).map((p) => ({ p, d: ix.buys.get(p.id)[0].date, paid: c.bestBuy(ix, p.id) ? 1 : 0 }))
    .sort((a, b) => b.paid - a.paid || (a.d < b.d ? 1 : a.d > b.d ? -1 : 0)).map((x) => x.p);
  return `${cross.length ? `<section class="block"><h2>${t("cheaper")}</h2><div class="duels">${cross.map(({ group, first, other, save }) => `
      <a class="duel" href="#/p/${first.product.id}"><span class="duel-h"><strong>${esc(nameOf(group))}</strong><em>${t("less", { n: pct(save) })}</em></span>
      ${[first, other].map((b, i) => `<span class="duel-r ${i ? "" : "win"}"><span>${esc(supName(ix, b.supplier))}<small>${esc(b.product.brand || nameOf(b.product))} ${esc(sizeOf(b.product.size))}</small></span><i style="--w:${Math.round((b.base / other.base) * 100)}%"></i><b>${amount(b.base, ix.currency)}</b></span>`).join("")}
      <span class="sub">${per(first.product.size)}</span></a>`).join("")}</div><p class="hint">${t("cheaperNote")}</p></section>` : ""}
    <section class="block"><h2>${t("allItems")}</h2><div class="chips" role="group">${["", ...cats].map((k) => `<button data-cat="${k}" aria-pressed="${cat === k}">${k ? t("cat_" + k) : t("all")}</button>`).join("")}</div>
    <div class="items">${shown.slice(0, 200).map(itemRow).join("")}</div></section>`;
}
function home(root) {
  root.innerHTML = `<div class="page"><h1 class="shop">${esc(raw.shop)}</h1><div class="searchbar">${icon("search")}<input id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="${esc(t("searchPh"))}" aria-label="${esc(t("searchPh"))}" value="${esc(query)}"><button class="icon-btn" id="clr" aria-label="${t("clear")}" ${query ? "" : "hidden"}>${icon("x")}</button></div><div id="body">${homeBody()}</div></div>`;
  const q = root.querySelector("#q"), body = root.querySelector("#body"), clr = root.querySelector("#clr");
  const upd = () => { query = q.value; clr.hidden = !query; body.innerHTML = homeBody(); };
  q.oninput = upd; clr.onclick = () => { q.value = ""; upd(); q.focus(); };
  body.onclick = (e) => { const b = e.target.closest("[data-cat]"); if (b) { cat = b.dataset.cat; body.innerHTML = homeBody(); body.querySelector(`[data-cat="${cat}"]`).focus(); } };
}

// ---- মালের পাতা ----
const head = (ttl, sub = "", back = "#/") => `<header class="head"><a class="icon-btn" data-back href="${back}" aria-label="${t("back")}">${icon("back")}</a><div><h1>${ttl}</h1>${sub ? `<p class="sub">${sub}</p>` : ""}</div></header>`;
function rankRows(rows, val, name, self) {
  const min = val(rows[0]), max = val(rows.at(-1));
  return `<ol class="rank">${rows.map((b, i) => `<li class="${i ? "" : "win"}"><a href="${name(b).href}"><span class="r-name"><strong>${name(b).main}</strong><span class="sub">${name(b).sub}${self && b.product.id === self ? ` · ${t("thisItem")}` : ""}</span></span>
    <span class="r-val"><b>${amount(val(b), ix.currency)}</b><em>${i && val(b) > min ? t("more", { n: pct(val(b) / min - 1) }) : i ? "" : t("cheapest")}</em></span><i style="--w:${Math.round((val(b) / max) * 100)}%"></i></a></li>`).join("")}</ol>`;
}
function product(root, id) {
  const p = ix.products.get(id), buys = ix.buys.get(id);
  if (!p || !buys) return missing(root);
  const latest = c.latestBySupplier(ix, id), group = c.compareGroup(ix, p.group), en = p.name.en;
  root.innerHTML = `<div class="page doc">${head(title(p), lang !== "en" && en && en !== nameOf(p) ? `<span dir="ltr">${esc(en)}</span>` : "")}
    ${latest.length ? shelfTag(ix, latest[0], t(latest.length > 1 ? "best" : "onlyOne")) : `<p class="note">${t("freeOnly")}</p>`}
    <div class="actions"><button class="btn ghost" id="share">${icon("share")}${t("share")}</button><button class="btn ghost" id="print">${icon("print")}${t("print")}</button></div>
    ${latest.length > 1 ? `<section class="block"><h2>${t("bySupplier")}</h2>${rankRows(latest, (b) => b.unit, (b) => ({ href: "#/i/" + b.inv.id, main: esc(supName(ix, b.supplier)), sub: date(b.date) }))}</section>` : latest.length ? `<p class="hint">${t("oneSource", { s: esc(supName(ix, latest[0].supplier)) })}</p>` : ""}
    ${group.length > 1 ? `<section class="block"><h2>${t("similar", { u: per(group[0].product.size) })}</h2>${rankRows(group, (b) => b.base, (b) => ({ href: "#/p/" + b.product.id, main: title(b.product), sub: `${esc(supName(ix, b.supplier))} · ${date(b.date)}` }), id)}<p class="hint">${t("cheaperNote")}</p></section>` : ""}
    ${historyChart(ix, buys)}
    <section class="block"><h2>${t("log")}</h2><div class="log">${buys.map((b) => `<a href="#/i/${b.inv.id}"><span><strong>${date(b.date)}</strong><span class="sub">${esc(supName(ix, b.supplier))} · ${qty(b.line)}</span></span><span class="end"><b>${b.unit == null ? t("free") : amount(b.unit, b.inv.currency)}</b>${b.unit == null ? "" : `<span class="sub">${t("total")} ${money(b.line.total, b.inv.currency)}</span>`}</span></a>`).join("")}</div></section></div>`;
  root.querySelector("#print").onclick = () => print();
  root.querySelector("#share").onclick = async () => {
    const text = [`${nameOf(p)} ${sizeOf(p.size)}`, ...latest.map((b, i) => `${i + 1}. ${supName(ix, b.supplier)}: ${money(b.unit, ix.currency)} ${t("perPiece")} (${date(b.date)})`), t("vatIn")].join("\n");
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast(t("copied")); } } catch {}
  };
}

// ---- ইনভয়েস ----
const invRow = (i) => `<a class="item" href="#/i/${i.id}"><span class="item-main"><strong>${esc(supName(ix, i.supplier))}</strong><span class="sub">${date(i.date)} · ${t("itemsN", { n: int(i.lines.length) })}${i.flags?.length ? ` · <em class="warn">${t("verify")}</em>` : ""}</span></span><span class="item-price"><b>${amount(i.total, i.currency)}</b><span class="sub">${i.payment ? t(i.payment) : esc(curName(i.currency))}</span></span></a>`;
function invoices(root) {
  root.innerHTML = `<div class="page"><header class="head"><h1>${t("invoices")}</h1><a class="btn main sm" href="#/add">${icon("plus")}${t("newInv")}</a></header>${ix.invoices.length ? `<div class="items">${ix.invoices.map(invRow).join("")}</div>` : `<div class="empty"><h2>${t("noInv")}</h2><p>${t("noInvHelp")}</p></div>`}</div>`;
}
function invoice(root, id) {
  const i = ix.invoices.find((x) => x.id === id);
  if (!i) return missing(root);
  const own = i.id.startsWith("u-"), row = (k, v) => (v == null ? "" : `<div><dt>${k}</dt><dd>${v}</dd></div>`), m = (v) => (v == null ? null : amount(v, i.currency));
  const short = c.shortValue(i);
  const flags = [...(i.flags || []).map((f) => t("f_" + f)), ...(c.totalsMatch(i) ? [] : [t("mismatch", { a: money(c.linesTotal(i), i.currency) })])];
  root.innerHTML = `<div class="page doc">${head(esc(supName(ix, i.supplier)), date(i.date), "#/invoices")}
    <dl class="facts">${row(t("invNo"), i.number ? `<span dir="ltr">${esc(i.number)}</span>` : t("noNumber"))}${row(t("pay"), i.payment ? t(i.payment) : null)}${row(t("due"), i.due ? date(i.due) : null)}</dl>
    ${flags.length ? `<div class="note"><strong>${t("verify")}</strong><ul>${flags.map((f) => `<li>${f}</li>`).join("")}</ul></div>` : ""}
    <div class="log lines">${i.lines.map((l) => { const p = ix.products.get(l.product), u = c.unitPrice(l); return `<a href="#/p/${l.product}"><span><strong>${p ? title(p) : "?"}</strong><span class="sub">${qty(l)}</span></span><span class="end"><b>${u == null ? t("free") : amount(u, i.currency)}</b>${u == null ? "" : `<span class="sub">${t("total")} ${amount(l.total, i.currency)}</span>`}</span></a>`; }).join("")}</div>
    <dl class="totals">${row(t("subtotal"), m(i.subtotal))}${row(t("discount"), m(i.discount))}${row(t("tax") + (i.taxRate ? ` ${int(i.taxRate)}%` : ""), m(i.tax))}<div class="grand"><dt>${t("grand")}</dt><dd>${money(i.total, i.currency)}</dd></div>${short > 0 ? `<div class="warn"><dt>${t("shortVal")}</dt><dd>${amount(short, i.currency)}</dd></div>` : ""}</dl>
    <div class="actions"><button class="btn ghost" id="print">${icon("print")}${t("print")}</button>${own ? `<a class="btn ghost" href="#/edit/${i.id}">${t("edit")}</a><button class="btn danger" id="del">${t("del")}</button>` : ""}</div></div>`;
  root.querySelector("#print").onclick = () => print();
  if (own) root.querySelector("#del").onclick = async () => {
    if (!confirm(t("delAsk"))) return;
    try { await call("DELETE", "invoice/" + encodeURIComponent(i.id)); toast(t("deleted")); await refresh(); location.hash = "#/invoices"; } catch (e) { toast(errText(e)); }
  };
}

// ---- কোম্পানি ----
function suppliers(root, id) {
  const of = (s) => ix.invoices.filter((i) => i.supplier === s.id);
  const sum = (l) => { const m = {}; l.forEach((i) => (m[i.currency] = (m[i.currency] || 0) + i.total)); return Object.entries(m); };
  if (id) {
    const s = ix.suppliers.get(id); if (!s) return missing(root);
    const l = of(s);
    root.innerHTML = `<div class="page">${head(esc(nameOf(s)), t("invN", { n: int(l.length) }), "#/suppliers")}<dl class="totals">${sum(l).map(([k, v]) => `<div class="grand"><dt>${t("bought")}</dt><dd>${money(v, k)}</dd></div>`).join("")}</dl><div class="items">${l.map(invRow).join("")}</div></div>`;
    return;
  }
  const list = [...ix.suppliers.values()].map((s) => ({ s, l: of(s) })).filter((x) => x.l.length).sort((a, b) => (a.l[0].date < b.l[0].date ? 1 : -1));
  root.innerHTML = `<div class="page"><header class="head"><h1>${t("suppliers")}</h1></header><div class="items">${list.map(({ s, l }) => `<a class="item" href="#/s/${s.id}"><span class="item-main"><strong>${esc(nameOf(s))}</strong><span class="sub">${t("invN", { n: int(l.length) })} · ${t("last", { d: date(l[0].date) })}</span></span><span class="item-price">${sum(l).map(([k, v]) => `<b>${amount(v, k)}</b><span class="sub">${esc(curName(k))}</span>`).join("")}</span></a>`).join("")}</div></div>`;
}

// ---- সেটিংস ----
const field = (id, lab, ctl, help = "") => `<div class="field"><label for="${id}">${lab}</label>${ctl}${help ? `<small>${help}</small>` : ""}</div>`;
const langPick = () => `<div class="seg" role="group" aria-label="${t("language")}">${Object.entries(LANGS).map(([k, v]) => `<button type="button" data-lang="${k}" lang="${k}" aria-pressed="${k === lang}">${v.label}</button>`).join("")}</div>`;
const curSelect = (v) => `<select id="cur">${[...new Set([v, ...CURRENCIES])].map((k) => `<option value="${k}" ${k === v ? "selected" : ""}>${k}</option>`).join("")}</select>`;
function download(name, type, body) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
function csv() {
  const q = (v) => { let s = String(v ?? ""); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const rows = [[t("date"), t("supplier"), t("invNo"), t("item"), t("size"), t("qty"), t("total"), t("perPiece"), t("per_kg") + " / " + t("per_l"), t("currency")]];
  for (const i of ix.invoices) for (const l of i.lines) {
    const p = ix.products.get(l.product), u = c.unitPrice(l), b = c.basePrice(u, p?.size);
    rows.push([i.date.split("-").reverse().join("/"), supName(ix, i.supplier), i.number, nameOf(p), sizeOf(p?.size), l.units, l.total, u?.toFixed(3), b != null && p.size.u !== "pc" ? b.toFixed(3) : "", i.currency]);
  }
  return "\ufeff" + rows.map((r) => r.map(q).join(",")).join("\r\n");
}
function settings(root) {
  const th = recall("kd-theme") || "";
  root.innerHTML = `<div class="page narrow"><header class="head"><h1>${t("settings")}</h1></header>
    <section class="block"><h2>${t("language")}</h2>${langPick()}</section>
    <section class="block"><h2>${t("theme")}</h2><div class="seg" role="group">${[["", "auto"], ["light", "light"], ["dark", "dark"]].map(([k, l]) => `<button data-theme-set="${k}" aria-pressed="${th === k}">${t(l)}</button>`).join("")}</div></section>
    <form class="block" id="fs"><h2>${t("shop")}</h2>${field("shop", t("shop"), `<input id="shop" maxlength="80" value="${esc(raw.shop)}" required>`)}${field("cur", t("currency"), curSelect(raw.currency))}<p class="err" role="alert"></p><button class="btn main">${t("saveSet")}</button></form>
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
  $("#out").onclick = async () => { try { await call("POST", "logout"); await forget(); keep("kd-draft", null); raw = ix = null; query = ""; history.replaceState(null, "", "#/"); gate({ ready: true }); } catch (e) { toast(errText(e)); } };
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
let depth = 0;
function render() {
  if (!ix) return;
  const [, page = "", id] = (location.hash || "#/").split("/"), arg = id && decodeURIComponent(id);
  const on = { p: "", i: "invoices", s: "suppliers", edit: "invoices" }[page] ?? page;
  app.className = "shell";
  app.onclick = (e) => {
    const b = e.target.closest("[data-lang]"); if (b) { setLang(b.dataset.lang); render(); return; }
    const k = e.target.closest("[data-back]"); if (k && depth > 0) { e.preventDefault(); depth -= 2; history.back(); }
  };
  app.innerHTML = `<nav class="nav" aria-label="${t("app")}"><span class="brand"><img src="/icons/icon.svg" alt="" width="36" height="36">${t("app")}</span>${NAV.map(([h, i, l]) => `<a href="${h}" class="${l === "add" ? "nav-add" : ""}" ${h === "#/" + on ? 'aria-current="page"' : ""}>${icon(i)}<span>${t(l)}</span></a>`).join("")}</nav>
    <main>${offline ? `<p class="offline">${t("offline")}</p>` : ""}<div id="view"></div></main>`;
  const root = app.querySelector("#view");
  if (page === "") home(root);
  else if (page === "p") product(root, arg);
  else if (page === "invoices") invoices(root);
  else if (page === "i") invoice(root, arg);
  else if (page === "suppliers" || page === "s") suppliers(root, page === "s" ? arg : null);
  else if (page === "settings") settings(root);
  else if (page === "add" || page === "edit") {
    const inv = page === "edit" ? ix.invoices.find((x) => x.id === arg && x.id.startsWith("u-")) : null;
    if (page === "edit" && !inv) return missing(root);
    addView(root, ix, inv, async (nid) => { await refresh(false); location.hash = "#/i/" + nid; });
  } else missing(root);
}
const scrolls = {};
let current = location.hash;
addEventListener("hashchange", () => { scrolls[current] = scrollY; current = location.hash; depth++; render(); scrollTo(0, scrolls[current] && /^#?\/?(invoices|suppliers)?$/.test(current) ? scrolls[current] : 0); });

async function refresh(draw = true) {
  const r = await loadData();
  raw = r.data; offline = r.offline; ix = c.buildIndex(raw, raw.currency);
  if (draw) render();
}
async function boot() {
  applyTheme(); applyLang();
  try { await refresh(); }
  catch (e) {
    if (e.status === 401) { try { return gate(await call("GET", "state")); } catch (x) { e = x; } }
    app.className = "gate";
    app.innerHTML = `<main class="gate-box"><div class="note"><p>${errText(e)}</p></div><button class="btn main" id="again">${t("retry")}</button></main>`;
    app.querySelector("#again").onclick = boot;
  }
}
addEventListener("online", () => { if (raw && offline) refresh(!/^#\/(add|edit|settings)/.test(location.hash)).catch(() => {}); });
boot();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
