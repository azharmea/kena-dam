// নতুন ইনভয়েস লেখা ও বদলানো
import { t, int, amount, money, nameOf, sizeOf, keep, recall, lang, CURRENCIES, curName } from "./i18n.js";
import { search, bestBuy, basePrice, normalize, validDate } from "./calc.js";
import { esc, icon, supName, toast, errText, title, per } from "./ui.js";
import { call } from "./api.js";

const DRAFT = "kd-draft";
const newId = () => "u-" + crypto.randomUUID();
const localToday = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export const parseNum = (s) => {
  const v = String(s ?? "").replace(/[০-৯]/g, (d) => d.charCodeAt(0) - 0x09e6).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x0660).replace(/٫/g, ".").replace(/[,٬\s]/g, "");
  return v === "" ? null : /^\d*\.?\d+$|^\d+\.$/.test(v) ? Number(v) : NaN;
};
const blankLine = () => ({ text: "", product: null, sizeV: "", sizeU: "g", group: "", cartons: "", per: "", loose: "", total: "", free: false });
const blank = (cur) => ({ id: newId(), supplier: "", date: localToday(), number: "", payment: "cash", due: "", currency: cur, total: "", lines: [blankLine()] });

function fromInvoice(ix, inv) {
  return { id: inv.id, editing: true, supplier: supName(ix, inv.supplier), date: inv.date, number: inv.number || "", payment: inv.payment || "cash", due: inv.due || "", currency: inv.currency, total: String(inv.total),
    lines: inv.lines.map((l) => ({ ...blankLine(), text: label(ix.products.get(l.product)), product: l.product, cartons: l.cartons ? String(l.cartons) : "", per: l.cartons ? String(l.perCarton) : "", loose: l.cartons ? "" : String(l.units), total: l.free ? "" : String(l.total), free: !!l.free })) };
}
const label = (p) => `${nameOf(p)} ${sizeOf(p.size)}`.replace(/\u00A0/g, " ").trim();
const units = (l) => { const c = parseNum(l.cartons) ?? 0, p = parseNum(l.per) ?? 0, o = parseNum(l.loose) ?? 0; return c > 0 && !(p > 0) ? NaN : c * p + o; };

export function addView(root, ix, inv, done) {
  let s, restored = false;
  if (inv) s = fromInvoice(ix, inv);
  else {
    try { s = JSON.parse(recall(DRAFT)); restored = !!s; } catch {}
    if (!s?.lines?.length) { s = blank(ix.currency); restored = false; }
  }
  const store = () => { if (!s.editing) keep(DRAFT, JSON.stringify(s)); };
  const field = (id, lab, ctl, cls = "") => `<div class="field ${cls}"><label for="${id}">${lab}</label>${ctl}</div>`;
  const input = (id, k, v, extra = "") => `<input id="${id}" data-k="${k}" value="${esc(v)}" autocomplete="off" ${extra}>`;
  const numeric = 'inputmode="decimal" dir="ltr"';

  function lineHtml(l, i) {
    const id = (k) => `l${i}-${k}`;
    const isNew = !l.product && l.text.trim();
    return `<fieldset class="line" data-i="${i}"><legend>${int(i + 1)}</legend>
      ${s.lines.length > 1 ? `<button type="button" class="icon-btn rm" data-act="rm" aria-label="${t("removeLine")}">${icon("x")}</button>` : ""}
      <div class="field combo"><label for="${id("text")}">${t("item")}</label>${input(id("text"), "text", l.text, `placeholder="${esc(t("itemPh"))}" maxlength="110"`)}<div class="hits" hidden></div></div>
      <div class="new" ${isNew ? "" : "hidden"}><p>${t("newItem")}</p><div class="row3">
        ${field(id("sizeV"), t("size"), `<span class="join">${input(id("sizeV"), "sizeV", l.sizeV, numeric)}<select data-k="sizeU" aria-label="${t("size")}">${["g", "ml", "pc"].map((u) => `<option value="${u}" ${l.sizeU === u ? "selected" : ""}>${{ g: { bn: "গ্রাম", ar: "جم" }[lang] || "g", ml: { bn: "মিলি", ar: "مل" }[lang] || "ml", pc: { bn: "টি", ar: "حبة" }[lang] || "pc" }[u]}</option>`).join("")}</select></span>`)}
        ${field(id("group"), t("kind"), `<select id="${id("group")}" data-k="group"><option value="">${t("noKind")}</option>${[...ix.groups.values()].map((g) => `<option value="${g.id}" ${l.group === g.id ? "selected" : ""}>${esc(nameOf(g))}</option>`).join("")}</select>`, "wide")}</div></div>
      <div class="row3">${field(id("cartons"), t("carton"), input(id("cartons"), "cartons", l.cartons, numeric))}${field(id("per"), t("inCarton"), input(id("per"), "per", l.per, numeric))}${field(id("loose"), t("loose"), input(id("loose"), "loose", l.loose, numeric))}</div>
      <div class="row-end">${field(id("total"), t("lineTotal"), input(id("total"), "total", l.total, numeric + (l.free ? " disabled" : "")))}<label class="check"><input type="checkbox" data-k="free" ${l.free ? "checked" : ""}>${t("isFree")}</label></div>
      <output class="live"></output></fieldset>`;
  }
  function draw() {
    root.innerHTML = `<form class="page form" novalidate><header class="head"><a class="icon-btn" href="${s.editing ? "#/i/" + s.id : "#/invoices"}" aria-label="${t("back")}">${icon("back")}</a><h1>${t(s.editing ? "editInv" : "newInv")}</h1></header>
      ${restored ? `<p class="note">${t("draft")} <button type="button" class="link" data-act="discard">${t("discard")}</button></p>` : ""}
      <div class="grid2">${field("supplier", t("supplier"), input("supplier", "supplier", s.supplier, 'list="sup" maxlength="80"') + `<datalist id="sup">${[...ix.suppliers.values()].map((x) => `<option value="${esc(nameOf(x))}">`).join("")}</datalist>`)}
      ${field("date", t("date"), input("date", "date", s.date, 'type="date"'))}
      ${field("number", t("number"), input("number", "number", s.number, 'dir="ltr" maxlength="60"'))}
      ${field("payment", t("pay"), `<select id="payment" data-k="payment">${["cash", "credit", "bank", "card"].map((p) => `<option value="${p}" ${s.payment === p ? "selected" : ""}>${t(p)}</option>`).join("")}</select>`)}
      <div id="dueBox" ${s.payment === "credit" ? "" : "hidden"}>${field("due", t("due"), input("due", "due", s.due, 'type="date"'))}</div>
      ${field("currency", t("currency"), `<select id="currency" data-k="currency">${[...new Set([s.currency, ...CURRENCIES])].map((c) => `<option ${s.currency === c ? "selected" : ""} value="${c}">${c}</option>`).join("")}</select>`)}</div>
      <div id="lines">${s.lines.map(lineHtml).join("")}</div>
      <button type="button" class="btn ghost" data-act="add">${icon("plus")}${t("addLine")}</button>
      <div class="sum">${field("total", t("invTotal"), input("total", "total", s.total, numeric))}<output id="sum"></output></div>
      <p class="err" role="alert"></p><button class="btn main">${t("save")}</button></form>`;
    live();
  }
  function live() {
    let sum = 0;
    s.lines.forEach((l, i) => {
      const out = root.querySelector(`[data-i="${i}"] .live`), u = units(l), tot = l.free ? 0 : parseNum(l.total);
      if (tot > 0) sum += tot;
      if (!(u > 0) || !(tot > 0)) return void (out.innerHTML = "");
      const p = ix.products.get(l.product), unit = tot / u, size = p ? p.size : parseNum(l.sizeV) > 0 ? { v: parseNum(l.sizeV), u: l.sizeU } : null;
      const b = basePrice(unit, size), was = p && s.currency === ix.currency && !s.editing ? bestBuy(ix, p.id) : null;
      const d = was ? unit / was.unit - 1 : 0;
      out.innerHTML = `<b>${money(unit, s.currency)}</b> ${t("perPiece")}${b != null && size.u !== "pc" ? ` · ${amount(b, s.currency)} ${per(size)}` : ""}` +
        (was && d > 0.005 ? `<span class="bad">${t("dearer", { s: esc(supName(ix, was.supplier)), n: int(Math.round(d * 1000) / 10), p: money(was.unit, s.currency) })}</span>` : was && d < -0.005 ? `<span class="good">${t("cheaperNow", { n: int(Math.round(-d * 1000) / 10) })}</span>` : "");
    });
    const tot = parseNum(s.total), diff = Math.abs(sum - tot), ok = diff <= Math.max(0.05, s.lines.length * 0.01);
    root.querySelector("#sum").innerHTML = `${t("sumNow")} <b>${money(sum, s.currency)}</b>${tot > 0 && sum > 0 ? `<span class="${ok ? "good" : "bad"}">${ok ? t("sumOk") : t("sumBad", { n: money(diff, s.currency) })}</span>` : ""}`;
  }
  function pick(i, p) {
    const l = s.lines[i], last = (ix.buys.get(p.id) || []).find((b) => b.line.cartons);
    Object.assign(l, { product: p.id, text: label(p), per: l.per || (last ? String(last.line.perCarton) : "") });
    store(); draw(); root.querySelector(`#l${i}-cartons`).focus();
  }
  const readField = (e) => {
    const k = e.target.dataset.k; if (!k) return;
    const box = e.target.closest(".line"), obj = box ? s.lines[+box.dataset.i] : s;
    if (e.target.type === "checkbox") { obj[k] = e.target.checked; box.querySelector('[data-k="total"]').disabled = obj[k]; }
    else obj[k] = e.target.value;
    if (k === "text") {
      obj.product = null;
      const found = search(ix, obj.text).slice(0, 6), hits = box.querySelector(".hits");
      hits.innerHTML = found.map((p) => `<button type="button" data-pick="${p.id}">${title(p)}</button>`).join("");
      hits.hidden = !found.length;
      box.querySelector(".new").hidden = !obj.text.trim();
    }
    if (k === "payment") root.querySelector("#dueBox").hidden = obj[k] !== "credit";
    store(); live();
  };
  root.oninput = readField; root.onchange = (e) => { if (e.target.matches("select,[type=checkbox],[type=date]")) readField(e); };
  root.onfocusout = (e) => { const c = e.target.closest?.(".combo"); if (c && !c.contains(e.relatedTarget)) setTimeout(() => { const h = c.querySelector(".hits"); if (h && !c.contains(document.activeElement)) h.hidden = true; }, 200); };
  root.onclick = (e) => {
    const p = e.target.closest("[data-pick]"), a = e.target.closest("[data-act]")?.dataset.act, i = +e.target.closest(".line")?.dataset.i;
    if (p) return pick(i, ix.products.get(p.dataset.pick));
    if (a === "add") { s.lines.push(blankLine()); store(); draw(); root.querySelector(`#l${s.lines.length - 1}-text`).focus(); }
    if (a === "rm") { s.lines.splice(i, 1); store(); draw(); }
    if (a === "discard") { keep(DRAFT, null); s = blank(ix.currency); restored = false; draw(); }
  };
  root.onsubmit = async (e) => {
    e.preventDefault();
    const err = root.querySelector(".err"), btn = root.querySelector(".btn.main");
    const fail = (m, sel) => { err.textContent = m; root.querySelector(sel)?.focus(); };
    err.textContent = "";
    if (!s.supplier.trim()) return fail(t("e_supplier"), "#supplier");
    if (!validDate(s.date)) return fail(t("e_date"), "#date");
    const products = [], lines = [], suppliers = [];
    for (const [i, l] of s.lines.entries()) {
      const u = units(l), tot = l.free ? 0 : parseNum(l.total), bad = (k, id) => fail(t(k, { n: int(i + 1) }), `#l${i}-${id}`);
      if (!l.text.trim()) return bad("e_line", "text");
      if (!(u > 0)) return bad("e_line", "cartons");
      if (!l.free && !(tot > 0)) return bad("e_line", "total");
      let id = l.product;
      if (!id) {
        const v = parseNum(l.sizeV);
        if (!(v > 0)) return bad("e_size", "sizeV");
        id = newId();
        products.push({ id, name: { [lang]: l.text.trim() }, size: { v, u: l.sizeU }, ...(l.group ? { group: l.group } : {}) });
      }
      const c = parseNum(l.cartons), o = parseNum(l.loose) ?? 0;
      lines.push({ product: id, ...(c > 0 && !o ? { cartons: c, perCarton: parseNum(l.per) } : {}), units: Math.round(u * 1000) / 1000, total: tot, ...(l.free ? { free: true } : {}) });
    }
    const total = parseNum(s.total);
    if (total == null || Number.isNaN(total)) return fail(t("e_total"), "#total");
    const want = normalize(s.supplier);
    let sup = [...ix.suppliers.values()].find((x) => Object.values(x.name).some((v) => normalize(v) === want));
    if (!sup) suppliers.push((sup = { id: newId(), name: { [lang]: s.supplier.trim() } }));
    const invoice = { id: s.id, supplier: sup.id, number: s.number.trim() || null, date: s.date, currency: s.currency, payment: s.payment, due: s.payment === "credit" && s.due ? s.due : null, total, lines };
    btn.disabled = true;
    try { await call("PUT", "invoice", { invoice, suppliers, products }); if (!s.editing) keep(DRAFT, null); toast(t("saved")); await done(s.id); }
    catch (x) { err.textContent = errText(x); btn.disabled = false; }
  };
  draw();
}
