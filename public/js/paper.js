// ছাপার ইনভয়েস: অ্যাপের পাতা থেকে পুরো আলাদা কাগজ। পর্দায় লুকানো থাকে, ছাপার সময় শুধু এটাই যায়।
// A4/A5-এ পুরো ছক, আর সরু রসিদের রোলে (৮০ মিমি) নিজেই দুই ঘরের সাজ নেয়।
import * as c from "./calc.js";
import { amount, date, int, lang, money, t } from "./i18n.js";
import { esc, qty, supName, title } from "./ui.js";

/** দোকান বা কোম্পানির আইনি নাম, ঠিকানা ও নম্বর; যা জানা নেই তা ছাপে না */
const legal = (d) => {
  if (!d) return "";
  const own = (x) => (x ? esc(lang === "ar" ? x.ar : x.en) : ""), dir = lang === "ar" ? "rtl" : "ltr";
  const id = (k, v) => (v ? `<span class="id">${t(k)} <bdi dir="ltr">${esc(v)}</bdi></span>` : "");
  return `<div class="pd-id"><b dir="${dir}">${own(d.name)}</b><span dir="${dir}">${own(d.addr)}</span><div>${id("idVat", d.vat)}${id("idCr", d.cr)}${id("idUn", d.un)}${id("idTel", d.tel)}</div></div>`;
};
export function paperHtml(ix, shop, i, details) {
  const cur = i.currency, m = (v) => amount(v, cur), fact = (k, v) => (v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : "");
  const sum = (k, v, cls = "") => (v == null ? "" : `<div class="${cls}"><dt>${k}</dt><dd>${v}</dd></div>`), short = c.shortValue(i);
  const rows = i.lines.map((x, n) => {
    const l = { ...x, guess: undefined }; // "পিস মেলান" অ্যাপের জন্য, কাগজে নয়
    const p = ix.products.get(l.product), u = c.unitPrice(l), k = p && c.cartonOf(ix, { product: p, line: l, unit: u });
    const each = u == null ? t("free") : m(u), kp = k ? `<bdi dir="ltr">${k.exact ? "" : "≈"}${m(k.price)}</bdi>` : "";
    return `<tr><td class="w n">${int(n + 1)}</td><td class="nm"><b>${p ? title(p) : "?"}</b><small class="roll">${qty(l)}${u == null ? "" : ` × ${each}`}</small></td><td class="w">${qty(l)}</td><td class="w r">${each}</td><td class="w r">${kp}</td><td class="r"><b>${u == null ? t("free") : m(l.total)}</b></td></tr>`;
  }).join("");
  return `<table class="pd-page"><thead><tr><td class="gap"></td></tr></thead><tbody><tr><td class="pd-in">
  <header><div><h1>${esc(shop)}</h1>${legal(details?.shop)}</div><h2>${t("pdTitle")}</h2></header>
  <div class="pd-info"><div class="pd-sup"><span class="k">${t("supplier")}</span><strong>${esc(supName(ix, i.supplier))}</strong>${legal(details?.suppliers?.[i.supplier])}</div><dl>${fact(t("invNo"), i.number ? `<bdi dir="ltr">${esc(i.number)}</bdi>` : t("noNumber"))}${fact(t("date"), date(i.date))}${fact(t("pay"), i.payment ? t(i.payment) : "")}${fact(t("due"), i.due ? date(i.due) : "")}</dl></div>
  <table class="pd-t"><thead><tr><th class="w n">#</th><th class="nm">${t("item")}</th><th class="w">${t("qty")}</th><th class="w r">${t("u_piece")}</th><th class="w r">${t("u_carton")}</th><th class="r">${t("total")}</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="pd-end"><p>${t("pdKinds", { n: int(i.lines.length) })}</p><dl>${sum(t(i.discount ? "subtotal" : "exVat"), i.subtotal == null ? null : m(i.subtotal))}${sum(t("discount"), i.discount ? "−" + m(i.discount) : null)}${sum(t("tax") + (i.taxRate ? ` ${int(i.taxRate)}%` : ""), i.tax == null ? null : m(i.tax))}${sum(t("grand"), money(i.total, cur), "sumup")}${short > 0 ? sum(t("shortVal"), m(short)) : ""}</dl></div>
  <div class="pd-sign"><span>${t("pdGot")}</span><span>${t("pdOwner")}</span></div><p class="pd-note">${t("pdNote")}</p>
  </td></tr></tbody><tfoot><tr><td class="gap"></td></tr></tfoot></table>`;
}
let name = null, was = "";
export function setPaper(ix, shop, i, details) {
  let el = document.getElementById("pd");
  if (!i) { el?.remove(); document.body.classList.remove("pd-on"); name = null; return; }
  if (!el) { el = document.createElement("div"); el.id = "pd"; el.setAttribute("aria-hidden", "true"); document.body.append(el); }
  el.innerHTML = paperHtml(ix, shop, i, details); document.body.classList.add("pd-on");
  name = `${supName(ix, i.supplier)} ${i.date.split("-").reverse().join("-")}`;
}
// PDF হিসেবে রাখলে ফাইলের নাম যেন কোম্পানি আর তারিখ হয়
if (typeof addEventListener === "function") {
  addEventListener("beforeprint", () => { if (name) { was = document.title; document.title = name; } });
  addEventListener("afterprint", () => { if (was) { document.title = was; was = ""; } });
}
