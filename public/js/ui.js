import { t, int, amount, curName, money, date, nameOf, sizeOf } from "./i18n.js";
import { baseUnit, cartonOf } from "./calc.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const P = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  invoice: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9.5 8h5M9.5 12h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  truck: '<path d="M2.5 6h11v10h-11zM13.5 9.5h4l3.5 3.5v3h-7.5"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', next: '<path d="m9 5 7 7-7 7"/>',
  print: '<path d="M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.6"/>', photos: '<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4"/><circle cx="15.5" cy="9" r="1.4"/>',
  barcode: '<path d="M4 6v12M7.5 6v12M10 6v12M13.5 6v12M16.5 6v12M20 6v12"/>',
  tag: '<path d="M4 4h8l8.5 8.5-8 8L4 12z"/><circle cx="8.5" cy="8.5" r="1.4"/>',
  prev: '<path d="M15 5l-7 7 7 7"/>',
  c_frozen: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
  c_honey: '<path d="M7 4h10v3H7zM6 7h12l1 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-8zM5 12.5h14"/>',
  c_drinks: '<path d="M8 3h8l1.5 3v12L16 21H8l-1.5-3V6zM6.5 6h11M6.5 18h11M12 9.5v5"/>',
  c_snacks: '<path d="M6 3h12l-1 3 1.5 12-1 3h-11l-1-3L7 6zM7 6h10"/><circle cx="12" cy="13" r="2.8"/>',
  c_dairy: '<path d="M8 3h8v3l2 4v11H6V10l2-4zM8 6h8M6 13h12"/>',
  c_cleaning: '<path d="M9 9h6l2 4v8H7v-8zM10 9V5h6l2 2M10 5H8M7 15h10"/>',
  c_pantry: '<path d="M4 11h16a8 8 0 0 1-5 7.4V20H9v-1.6A8 8 0 0 1 4 11zM8 8c0-2 1.5-2 1.5-4M13 8c0-2 1.5-2 1.5-4"/>',
  c_care: '<path d="M12 20s-7.5-4.5-7.5-10A4 4 0 0 1 12 7.5 4 4 0 0 1 19.5 10c0 5.5-7.5 10-7.5 10z"/>',
  c_toys: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
  c_fresh: '<path d="M12 8c-5-2.500-8 1-8 5 0 4.500 3.500 7.500 8 7.500s8-3 8-7.500c0-4-3-7.500-8-5zM12 8c0-2.500 1-4 3-5M12 8L8.500 6M12 8l3.500-1.500"/>',
  c_other: '<path d="M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9"/>',
  share: '<path d="M12 15V4M8 7.5 12 3.5l4 4M5 12v8h14v-8"/>',
};
export const icon = (n) => `<svg class="ic ic-${n}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

export const catIcon = (cat) => `<span class="ci cat-${cat}">${icon("c_" + cat)}</span>`;
const COLORS = ["#2F7D5B", "#C0562B", "#3C64B1", "#8A4FA3", "#96731C", "#23808A", "#B23F5F", "#5C6B2F"];
export const supColor = (ix, id) => COLORS[Math.max(0, [...ix.suppliers.keys()].indexOf(id)) % COLORS.length];
/** কোম্পানির চিহ্ন: নামের আদ্যক্ষর, প্রত্যেকের নিজের রং */
export function supMark(ix, id, cls = "") {
  const words = (ix.suppliers.get(id)?.name.en || supName(ix, id)).replace(/^(al|saudi al)[ -]/i, "").split(/\s+/);
  const a = [...new Intl.Segmenter().segment(words[0])][0]?.segment || "?";
  return `<span class="sm ${cls}" style="--c:${supColor(ix, id)}" aria-hidden="true">${esc(a.toUpperCase())}</span>`;
}

/** বড় দাম: 12.84 → ১২ বড়, .৮৪ ছোট, দোকানের তাকের লেবেলের মতো */
export function bigPrice(n, cur) {
  const [a, b] = amount(n, cur).split(".");
  return `<span class="big" dir="ltr"><b>${a}</b>${b ? `<sup>${b}</sup>` : ""}</span><span class="cur">${esc(curName(cur))}</span>`;
}
export const per = (size) => t("per_" + baseUnit(size));
export const ageDays = (iso) => Math.floor((Date.now() - Date.parse(iso + "T00:00:00Z")) / 86400000);
export const title = (p) => `${esc(nameOf(p))} <span class="size">${esc(sizeOf(p.size))}</span>`;
export const supName = (ix, id) => nameOf(ix.suppliers.get(id));

const hasBase = (b) => b.base != null && b.product.size.u !== "pc";
/** পিস, কার্টন, কেজি/লিটার: তিন দাম সবসময় একই ক্রমে। lead = যেটা দিয়ে তুলনা হচ্ছে */
export function prices(ix, b) {
  const cur = b.inv.currency, c = cartonOf(ix, b), out = [{ k: "piece", v: amount(b.unit, cur), u: t("u_piece") }];
  if (c) out.push({ k: "carton", v: (c.exact ? "" : "≈") + amount(c.price, cur), u: t("u_carton"), n: c.n });
  if (hasBase(b)) out.push({ k: "base", v: amount(b.base, cur), u: t("u_" + baseUnit(b.product.size)) });
  return out;
}
/** তালিকার ডান পাশে তিন লাইনে */
export const priceStack = (ix, b) => `<span class="ps">${prices(ix, b).map((x) => `<span class="ps-${x.k}"><b dir="ltr">${x.v}</b><i>${x.u}${x.n ? ` <small>${int(x.n)}</small>` : ""}</i></span>`).join("")}</span>`;
/** তুলনার নিচে পাশাপাশি তিন ঘরে */
export const priceCells = (ix, b, lead) => `<span class="pc">${prices(ix, b).map((x) => `<span class="${x.k === lead ? "lead" : ""}"><i>${x.u}${x.n ? ` (${int(x.n)})` : ""}</i><b dir="ltr">${x.v}</b></span>`).join("")}</span>`;

/** তাকের দামের লেবেল: এই অ্যাপের মূল চিহ্ন */
export function shelfTag(ix, b, label) {
  const c = cartonOf(ix, b);
  const age = ageDays(b.date);
  return `<section class="tag"><div class="tag-top"><span>${esc(label)}</span><span>${date(b.date)}</span></div>
    <div class="tag-body"><div class="tag-price">${bigPrice(b.unit, b.inv.currency)}<small>${t("perPiece")}</small></div>
    <dl><div><dt>${t("supplier")}</dt><dd class="with-mark">${supMark(ix, b.supplier)}${esc(supName(ix, b.supplier))}</dd></div>
    ${b.base != null && b.product.size.u !== "pc" ? `<div><dt>${per(b.product.size)}</dt><dd>${amount(b.base, b.inv.currency)}</dd></div>` : ""}
    ${c ? `<div><dt>${t("perCarton")}</dt><dd>${c.exact ? "" : "≈ "}${amount(c.price, b.inv.currency)} <i>(${t("pieces", { n: int(c.n) })})</i></dd></div>` : ""}</dl></div>
    <p class="tag-foot">${t("vatIn")}${c && !c.exact ? `<br>${t("approx")}` : ""}${age > 60 ? ` · <b>${t("old", { n: int(age) })}</b>` : ""}</p></section>`;
}

export function qty(l) {
  const u = t("pieces", { n: int(l.units) });
  const got = l.got == null || l.got >= l.units ? "" : ` · <em class="warn">${l.got ? t("came", { n: int(l.got) }) : t("notCame")}</em>`;
  return (l.cartons ? `${t("cartons", { n: int(l.cartons) })} · ${u}` : u) + got + (l.guess ? ` · <em class="warn">${t("checkCount")}</em>` : "");
}

export function historyChart(ix, buys) {
  const pts = buys.filter((b) => b.comparable).map((b) => ({ x: Date.parse(b.date), y: b.unit, b })).sort((a, b) => a.x - b.x);
  if (new Set(pts.map((p) => p.x)).size < 2) return "";
  const W = 380, H = 190, L = 54, R = 12, T = 14, B = 30;
  const x0 = pts[0].x, x1 = pts.at(-1).x;
  let y0 = Math.min(...pts.map((p) => p.y)), y1 = Math.max(...pts.map((p) => p.y));
  const pad = (y1 - y0) * 0.15 || y1 * 0.1; y0 = Math.max(0, y0 - pad); y1 += pad;
  const X = (v) => L + ((v - x0) / (x1 - x0)) * (W - L - R), Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const sup = [...new Set(pts.map((p) => p.b.supplier))];
  const col = (s) => `style="--c:${supColor(ix, s)}"`;
  const cur = pts[0].b.inv.currency;
  return `<section class="block"><h2>${t("history")}</h2><div class="legend">${sup.map((s) => `<span ${col(s)}>${esc(supName(ix, s))}</span>`).join("")}</div>
  <svg class="chart" dir="ltr" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t("history"))}">
  ${[y0, (y0 + y1) / 2, y1].map((v) => `<path class="grid" d="M${L} ${Y(v)}H${W - R}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${amount(v, cur)}</text>`).join("")}
  <text x="${L}" y="${H - 6}">${date(pts[0].b.date)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${date(pts.at(-1).b.date)}</text>
  ${sup.map((s) => { const q = pts.filter((p) => p.b.supplier === s); return `<g ${col(s)}><polyline points="${q.map((p) => `${X(p.x)},${Y(p.y)}`).join(" ")}"/>${q.map((p) => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="5"><title>${date(p.b.date)} · ${money(p.y, cur)}</title></circle>`).join("")}</g>`; }).join("")}</svg></section>`;
}

let timer;
export function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg; el.classList.add("on");
  clearTimeout(timer); timer = setTimeout(() => el.classList.remove("on"), 3500);
}
export const errText = (e) => { const k = "x_" + (e.code || "server"), s = t(k); return s === k ? t("x_invalid") : s; };
