// নতুন ইনভয়েস লেখা ও বদলানো
import { t, int, amount, money, nameOf, sizeOf, keep, recall, lang, CURRENCIES, curName } from "./i18n.js";
import { search, bestBuy, basePrice, normalize, validDate } from "./calc.js";
import { esc, icon, supName, toast, errText, title, per } from "./ui.js";
import { call } from "./api.js";
import { findDuplicate, PAGES_MAX } from "./scan.js";
import { date as showDate } from "./i18n.js";
import { posSearch, knownBy, fullCode, splitSize } from "./names.js";

const DRAFT = "kd-draft", JOB = "kd-scan";
const newId = () => "u-" + crypto.randomUUID();
const localToday = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export const parseNum = (s) => {
  const v = String(s ?? "").replace(/[০-৯]/g, (d) => d.charCodeAt(0) - 0x09e6).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x0660).replace(/٫/g, ".").replace(/[,٬\s]/g, "");
  return v === "" ? null : /^\d*\.?\d+$|^\d+\.$/.test(v) ? Number(v) : NaN;
};
const blankLine = () => ({ text: "", product: null, sizeV: "", sizeU: "g", group: "", cartons: "", per: "", loose: "", total: "", got: "", free: false });
const blank = (cur) => ({ id: newId(), supplier: "", date: localToday(), number: "", payment: "cash", due: "", currency: cur, total: "", lines: [blankLine()] });

function fromInvoice(ix, inv) {
  return { id: inv.id, editing: true, supplier: supName(ix, inv.supplier), date: inv.date, number: inv.number || "", payment: inv.payment || "cash", due: inv.due || "", currency: inv.currency, total: String(inv.total), flags: inv.flags || [], extra: { subtotal: inv.subtotal, discount: inv.discount, tax: inv.tax, taxRate: inv.taxRate },
    lines: inv.lines.map((l) => ({ ...blankLine(), text: label(ix.products.get(l.product)), product: l.product, cartons: l.cartons ? String(l.cartons) : "", per: l.cartons ? String(l.perCarton) : "", loose: l.cartons ? "" : String(l.units), total: l.free ? "" : String(l.total), got: l.got == null ? "" : String(l.got), guess: l.guess, free: !!l.free })) };
}
const label = (p) => `${nameOf(p)} ${sizeOf(p.size)}`.replace(/\u00A0/g, " ").trim();
const units = (l) => { const c = parseNum(l.cartons) ?? 0, p = parseNum(l.per) ?? 0, o = parseNum(l.loose) ?? 0; return c > 0 && !(p > 0) ? NaN : c * p + o; };

const txt = (v) => (v == null ? "" : String(v));
const named = (o) => o[lang] || o.en || o.bn || Object.values(o)[0] || "";
/** ছবি থেকে পড়া তথ্য ফর্মের ঘরে */
export function fromScan(ix, r) {
  const sup = ix.suppliers.get(r.supplier), dup = findDuplicate(ix, r);
  return { id: newId(), scanned: true, dup: dup?.id || null, supplier: sup ? nameOf(sup) : named(r.supplierNames), supNames: sup ? null : r.supplierNames, date: r.date || "", number: r.number || "", payment: r.payment || "cash", due: r.due || "",
    currency: r.currency || ix.currency, total: txt(r.total), flags: r.handwritten ? ["handwritten"] : [], extra: { subtotal: r.subtotal, discount: r.discount, tax: r.tax, taxRate: r.taxRate },
    unsure: [...new Set([...r.unsure, ...(r.date ? [] : ["date"]), ...(r.total == null ? ["total"] : [])])],
    lines: r.lines.map((l) => {
      const p = ix.products.get(l.product), text = p ? label(p) : named(l.names);
      return { ...blankLine(), text, product: p ? p.id : null, names: p ? null : l.names, brand: l.brand, sizeV: p ? "" : txt(l.size?.v), sizeU: l.size?.u || "g", group: l.group || "", cartons: txt(l.cartons), per: l.cartons ? txt(l.per) : "", loose: txt(l.loose), total: l.free ? "" : txt(l.total), got: txt(l.got), free: l.free, check: l.check };
    }) };
}
async function shrink(file) { // বড় ছবি ফোনেই ছোট হয়, লেখা পড়ার মতো থাকে
  const b = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 2576 / Math.max(b.width, b.height), Math.sqrt(3.7e6 / (b.width * b.height)));
  const c = document.createElement("canvas"); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.drawImage(b, 0, 0, c.width, c.height); b.close();
  return c.toDataURL("image/jpeg", 0.86);
}

export function addView(root, ix, inv, done, scan = { on: false }) {
  let pages = [], job = inv ? null : recall(JOB), scanErr = "";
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
    return `<fieldset class="line ${l.check ? "check-it" : ""}" data-i="${i}"><legend>${int(i + 1)}${l.check ? ` <em>${t("checkIt")}</em>` : ""}</legend>
      ${s.lines.length > 1 ? `<button type="button" class="icon-btn rm" data-act="rm" aria-label="${t("removeLine")}">${icon("x")}</button>` : ""}
      <div class="field combo"><label for="${id("text")}">${t("item")}</label>${input(id("text"), "text", l.text, `placeholder="${esc(t("itemPh"))}" maxlength="110"`)}<div class="hits" hidden></div></div>
      <div class="new" ${isNew ? "" : "hidden"}><p>${t("newItem")}</p><div class="row3">
        ${field(id("sizeV"), t("size"), `<span class="join">${input(id("sizeV"), "sizeV", l.sizeV, numeric)}<select data-k="sizeU" aria-label="${t("size")}">${["g", "ml", "pc"].map((u) => `<option value="${u}" ${l.sizeU === u ? "selected" : ""}>${{ g: { bn: "গ্রাম", ar: "جم" }[lang] || "g", ml: { bn: "মিলি", ar: "مل" }[lang] || "ml", pc: { bn: "টি", ar: "حبة" }[lang] || "pc" }[u]}</option>`).join("")}</select></span>`)}
        ${field(id("group"), t("kind"), `<select id="${id("group")}" data-k="group"><option value="">${t("noKind")}</option>${[...ix.groups.values()].map((g) => `<option value="${g.id}" ${l.group === g.id ? "selected" : ""}>${esc(nameOf(g))}</option>`).join("")}</select>`, "wide")}</div></div>
      <div class="row3">${field(id("cartons"), t("carton"), input(id("cartons"), "cartons", l.cartons, numeric))}${field(id("per"), t("inCarton"), input(id("per"), "per", l.per, numeric))}${field(id("loose"), t("loose"), input(id("loose"), "loose", l.loose, numeric))}</div>
      <div class="row-end">${field(id("total"), t("lineTotal"), input(id("total"), "total", l.total, numeric + (l.free ? " disabled" : "")))}${field(id("got"), t("gotL"), input(id("got"), "got", l.got, numeric + ` placeholder="${t("gotPh")}"`))}<label class="check"><input type="checkbox" data-k="free" ${l.free ? "checked" : ""}>${t("isFree")}</label></div>
      <output class="live"></output></fieldset>`;
  }
  function scanPanel() {
    if (s.editing) return "";
    if (!scan.on) return `<p class="hint scan-off">${t("scanOff")}</p>`;
    if (job) return `<section class="scan busy" aria-live="polite"><span class="spin"></span><div><strong>${t("reading")}</strong><p>${t("readingP")}</p></div></section>`;
    return `<section class="scan"><h2>${t("scanT")}</h2><p>${t("scanP")}</p>${pages.length ? `<div class="thumbs">${pages.map((p, i) => `<figure><img src="${p}" alt="${t("pageN", { n: int(i + 1) })}"><button type="button" class="icon-btn" data-drop="${i}" aria-label="${t("dropPage", { n: int(i + 1) })}">${icon("x")}</button><figcaption>${t("pageN", { n: int(i + 1) })}</figcaption></figure>`).join("")}</div>` : ""}
      ${pages.length < PAGES_MAX ? `<div class="scan-b"><label class="btn ${pages.length ? "ghost" : "yellow"}">${icon("camera")}${t("shoot")}<input type="file" accept="image/*" capture="environment"></label><label class="btn ghost">${icon("photos")}${t("gallery")}<input type="file" accept="image/*" multiple></label></div>` : ""}
      ${pages.length ? `<button type="button" class="btn yellow" data-act="read">${t("readNow")}</button>` : ""}<p class="err" role="alert">${esc(scanErr)}</p></section>`;
  }
  async function poll() {
    try {
      const r = await call("GET", "scan/" + job);
      if (!root.isConnected) return;
      if (r.state === "running") return void setTimeout(() => root.isConnected && poll(), 2500);
      keep(JOB, null); job = null; pages = []; restored = false;
      s = fromScan(ix, r.data); store(); draw(); scrollTo(0, 0);
    } catch (e) {
      if (!root.isConnected) return;
      if (e.code === "offline") return void setTimeout(() => root.isConnected && poll(), 5000);
      keep(JOB, null); job = null; scanErr = e.status === 404 ? "" : errText(e); draw();
    }
  }
  async function read() {
    if (s.lines.some((l) => l.text.trim() || l.total) && !confirm(t("replaceAsk"))) return;
    scanErr = ""; job = "new"; draw();
    try { job = (await call("POST", "scan", { images: pages.map((p) => p.slice(p.indexOf(",") + 1)) })).id; keep(JOB, job); poll(); }
    catch (e) { job = null; scanErr = errText(e); draw(); }
  }
  function draw() {
    const checks = s.lines.filter((l) => l.check).length, dup = s.dup && ix.invoices.find((x) => x.id === s.dup), un = (k) => (s.unsure?.includes(k) ? "check-it" : "");
    root.innerHTML = `<form class="page form" novalidate><header class="head"><a class="icon-btn" href="${s.editing ? "#/i/" + s.id : "#/invoices"}" aria-label="${t("back")}">${icon("back")}</a><h1>${t(s.editing ? "editInv" : "newInv")}</h1></header>
      ${scanPanel()}
      ${s.scanned ? `<p class="note ${checks || s.unsure?.length ? "warnbox" : ""}">${t(checks || s.unsure?.length ? "scanDone" : "scanClean")}${checks ? ` <b>${t("checkN", { n: int(checks) })}</b>` : ""}</p>` : ""}
      ${dup ? `<p class="note warnbox"><b>${t("dup", { d: showDate(dup.date), p: money(dup.total, dup.currency) })}</b> <a class="link" href="#/i/${dup.id}">${t("openIt")}</a></p>` : ""}
      ${restored ? `<p class="note">${t("draft")} <button type="button" class="link" data-act="discard">${t("discard")}</button></p>` : ""}
      <div class="grid2">${field("supplier", t("supplier"), input("supplier", "supplier", s.supplier, 'list="sup" maxlength="80"') + `<datalist id="sup">${[...ix.suppliers.values()].map((x) => `<option value="${esc(nameOf(x))}">`).join("")}</datalist>`, un("supplier"))}
      ${field("date", t("date"), input("date", "date", s.date, 'type="date"') + `<small id="dshow"></small>`, un("date"))}
      ${field("number", t("number"), input("number", "number", s.number, 'dir="ltr" maxlength="60"'), un("number"))}
      ${field("payment", t("pay"), `<select id="payment" data-k="payment">${["cash", "credit", "bank", "card"].map((p) => `<option value="${p}" ${s.payment === p ? "selected" : ""}>${t(p)}</option>`).join("")}</select>`)}
      <div id="dueBox" ${s.payment === "credit" ? "" : "hidden"}>${field("due", t("due"), input("due", "due", s.due, 'type="date"'), un("due"))}</div>
      ${field("currency", t("currency"), `<select id="currency" data-k="currency">${[...new Set([s.currency, ...CURRENCIES])].map((c) => `<option ${s.currency === c ? "selected" : ""} value="${c}">${c}</option>`).join("")}</select>`)}</div>
      <div id="lines">${s.lines.map(lineHtml).join("")}</div>
      <button type="button" class="btn ghost" data-act="add">${icon("plus")}${t("addLine")}</button>
      <div class="sum">${field("total", t("invTotal"), input("total", "total", s.total, numeric), un("total"))}<output id="sum"></output></div>
      ${s.editing && (s.flags?.length || s.lines.some((l) => l.guess)) ? `<label class="check"><input type="checkbox" id="okAll">${t("clearFlags")}</label>` : ""}
      <p class="err" id="err" role="alert"></p><button class="btn main" id="save">${t("save")}</button></form>`;
    live();
  }
  function live() {
    let sum = 0;
    root.querySelector("#dshow").textContent = validDate(s.date) ? showDate(s.date) : "";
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
    Object.assign(l, { product: p.id, names: null, check: false, text: label(p), per: l.per || (last ? String(last.line.perCarton) : p.pack ? String(p.pack) : "") });
    store(); draw(); root.querySelector(`#l${i}-cartons`).focus();
  }
  const known = knownBy(ix); let offered = [];
  /** POS-এর নাম বাছলে নতুন মাল হিসেবে বসে, সাথে তার বারকোড */
  function pickPos(i, x) {
    const { name, size } = splitSize(x.name), l = s.lines[i];
    Object.assign(l, { product: null, text: name, names: { [/[\u0600-\u06FF]/.test(name) ? "ar" : "en"]: name }, code: fullCode(x.raw), sizeV: size ? String(size.v) : l.sizeV, sizeU: size ? size.u : l.sizeU, check: false });
    store(); draw(); root.querySelector(`#l${i}-${size ? "cartons" : "sizeV"}`).focus();
  }
  const readField = (e) => {
    const k = e.target.dataset.k; if (!k) return;
    const box = e.target.closest(".line"), obj = box ? s.lines[+box.dataset.i] : s;
    if (e.target.type === "checkbox") { obj[k] = e.target.checked; box.querySelector('[data-k="total"]').disabled = obj[k]; }
    else obj[k] = e.target.value;
    if (k === "supplier") s.supNames = null;
    if (k === "text") {
      obj.product = null; obj.names = null;
      const found = search(ix, obj.text).slice(0, 6), hits = box.querySelector(".hits");
      obj.code = null;
      offered = posSearch(obj.text, (x) => x.carton || known(x), found.length > 3 ? 3 : 5).hits;
      hits.innerHTML = found.map((p) => `<button type="button" data-pick="${p.id}">${title(p)}</button>`).join("") + offered.map((x, n) => `<button type="button" class="from-pos" data-pos="${n}"><span dir="auto">${esc(x.name)}</span> <small>${t("fromPos")}</small></button>`).join("");
      hits.hidden = !found.length && !offered.length;
      box.querySelector(".new").hidden = !obj.text.trim();
    }
    if (k === "payment") root.querySelector("#dueBox").hidden = obj[k] !== "credit";
    store(); live();
  };
  root.oninput = readField; root.onchange = async (e) => {
    if (e.target.type === "file") {
      const files = [...e.target.files].slice(0, PAGES_MAX - pages.length); scanErr = "";
      for (const x of files) try { pages.push(await shrink(x)); } catch { scanErr = t("x_photo"); }
      return draw();
    }
    if (e.target.matches("select,[type=checkbox],[type=date]")) readField(e);
  };
  root.onfocusout = (e) => { const c = e.target.closest?.(".combo"); if (c && !c.contains(e.relatedTarget)) setTimeout(() => { const h = c.querySelector(".hits"); if (h && !c.contains(document.activeElement)) h.hidden = true; }, 200); };
  root.onclick = (e) => {
    const p = e.target.closest("[data-pick]"), a = e.target.closest("[data-act]")?.dataset.act, i = +e.target.closest(".line")?.dataset.i;
    const drop = e.target.closest("[data-drop]");
    if (drop) { pages.splice(+drop.dataset.drop, 1); return draw(); }
    if (a === "read") return read();
    if (p) return pick(i, ix.products.get(p.dataset.pick));
    const px = e.target.closest("[data-pos]"); if (px) return pickPos(i, offered[+px.dataset.pos]);
    if (a === "add") { s.lines.push(blankLine()); store(); draw(); root.querySelector(`#l${s.lines.length - 1}-text`).focus(); }
    if (a === "rm") { s.lines.splice(i, 1); store(); draw(); }
    if (a === "discard") { keep(DRAFT, null); s = blank(ix.currency); restored = false; draw(); }
  };
  root.onsubmit = async (e) => {
    e.preventDefault();
    const err = root.querySelector("#err"), btn = root.querySelector("#save");
    const fail = (m, sel) => { err.textContent = m; root.querySelector(sel)?.focus(); };
    err.textContent = "";
    if (!s.supplier.trim()) return fail(t("e_supplier"), "#supplier");
    if (!validDate(s.date)) return fail(t("e_date"), "#date");
    const products = [], codes = [], lines = [], suppliers = [], okAll = root.querySelector("#okAll")?.checked;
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
        if (l.code) codes.push({ id, codes: [l.code] });
        products.push({ id, name: l.names && Object.keys(l.names).length ? l.names : { [lang]: l.text.trim() }, ...(l.brand ? { brand: l.brand } : {}), size: { v, u: l.sizeU }, ...(l.group ? { group: l.group } : {}) });
      }
      const c = parseNum(l.cartons), o = parseNum(l.loose) ?? 0, got = parseNum(l.got);
      if (got != null && !(got >= 0 && got <= u + 0.001)) return bad("e_got", "got");
      lines.push({ product: id, ...(c > 0 && !o ? { cartons: c, perCarton: parseNum(l.per) } : {}), units: Math.round(u * 1000) / 1000, total: tot, ...(l.free ? { free: true } : {}), ...(got != null && got < u ? { got } : {}), ...(l.guess && !okAll ? { guess: true } : {}) });
    }
    const total = parseNum(s.total);
    if (total == null || Number.isNaN(total)) return fail(t("e_total"), "#total");
    const want = normalize(s.supplier);
    let sup = [...ix.suppliers.values()].find((x) => Object.values(x.name).some((v) => normalize(v) === want));
    if (!sup) suppliers.push((sup = { id: newId(), name: s.supNames && Object.keys(s.supNames).length ? s.supNames : { [lang]: s.supplier.trim() } }));
    const invoice = { id: s.id, supplier: sup.id, number: s.number.trim() || null, date: s.date, currency: s.currency, payment: s.payment, due: s.payment === "credit" && s.due ? s.due : null, total, lines };
    const x = s.extra, n0 = (v) => v ?? 0;
    if (x && x.subtotal != null && Math.abs(x.subtotal - n0(x.discount) + n0(x.tax) - total) < 0.05) Object.assign(invoice, Object.fromEntries(Object.entries(x).filter(([, v]) => v != null)));
    if (s.flags?.length && !okAll) invoice.flags = s.flags;
    if (!s.editing) {
      if (findDuplicate(ix, invoice) && !confirm(t("dupAsk"))) return;
      if (Math.abs(lines.reduce((a, l) => a + l.total, 0) - total) > Math.max(0.05, lines.length * 0.01) && !confirm(t("sumAsk"))) return;
    }
    btn.disabled = true;
    try { await call("PUT", "invoice", { invoice, suppliers, products }); for (const c of codes) try { await call("PUT", "barcodes", c); } catch {} if (!s.editing) keep(DRAFT, null); toast(t("saved")); await done(s.id); }
    catch (x) { err.textContent = errText(x); btn.disabled = false; }
  };
  draw();
  if (job) poll();
}

/** মালের নাম, মাপ, ধরন ও কার্টনের পিস বদলানো */
export function itemView(root, ix, p, done) {
  const f = (id, lab, ctl) => `<div class="field"><label for="${id}">${lab}</label>${ctl}</div>`;
  root.innerHTML = `<form class="page form narrow" novalidate><header class="head"><a class="icon-btn" data-back href="#/p/${p.id}" aria-label="${t("back")}">${icon("back")}</a><h1>${t("editItem")}</h1></header>
    ${f("nm", t("itemName"), `<input id="nm" maxlength="110" autocomplete="off" value="${esc(nameOf(p))}">`)}
    ${f("sv", t("size"), `<span class="join"><input id="sv" inputmode="decimal" dir="ltr" value="${p.size?.v ?? ""}"><select id="su" aria-label="${t("size")}">${["g", "ml", "pc"].map((u) => `<option value="${u}" ${p.size?.u === u ? "selected" : ""}>${{ g: { bn: "গ্রাম", ar: "جم" }, ml: { bn: "মিলি", ar: "مل" }, pc: { bn: "টি", ar: "حبة" } }[u][lang] || u}</option>`).join("")}</select></span>`)}
    ${f("gr", t("kind"), `<select id="gr"><option value="">${t("noKind")}</option>${[...ix.groups.values()].map((g) => `<option value="${g.id}" ${p.group === g.id ? "selected" : ""}>${esc(nameOf(g))}</option>`).join("")}</select>`)}
    ${f("pk", t("packL"), `<input id="pk" inputmode="numeric" dir="ltr" value="${p.pack ?? ""}">`)}
    <p class="err" role="alert"></p><button class="btn main">${t("saveItem")}</button></form>`;
  const $ = (x) => root.querySelector(x);
  root.firstChild.onsubmit = async (e) => {
    e.preventDefault();
    const name = $("#nm").value.trim(), v = parseNum($("#sv").value), pack = parseNum($("#pk").value), err = $(".err"), btn = $(".btn.main");
    err.textContent = "";
    if (!name || Number.isNaN(v) || v === 0 || Number.isNaN(pack) || pack === 0) return void (err.textContent = t("x_invalid"));
    const d = { ...p, name: name === nameOf(p) ? p.name : { ...p.name, [lang]: name }, size: v ? { v, u: $("#su").value } : null };
    $("#gr").value ? (d.group = $("#gr").value) : delete d.group;
    pack ? (d.pack = pack) : delete d.pack;
    btn.disabled = true;
    try { await call("PUT", "product", { product: d }); toast(t("itemSaved")); await done(); } catch (x) { err.textContent = errText(x); btn.disabled = false; }
  };
}
