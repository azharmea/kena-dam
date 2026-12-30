import { t, int, amount, curName, money, date, nameOf, sizeOf } from "./i18n.js";
import { baseUnit } from "./calc.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const P = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  invoice: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9.5 8h5M9.5 12h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  truck: '<path d="M2.5 6h11v10h-11zM13.5 9.5h4l3.5 3.5v3h-7.5"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', next: '<path d="m9 5 7 7-7 7"/>',
  print: '<path d="M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z"/>', share: '<path d="M12 15V4M8 7.5 12 3.5l4 4M5 12v8h14v-8"/>',
};
export const icon = (n) => `<svg class="ic ic-${n}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

/** বড় দাম: 12.84 → ১২ বড়, .৮৪ ছোট, দোকানের তাকের লেবেলের মতো */
export function bigPrice(n, cur) {
  const [a, b] = amount(n, cur).split(".");
  return `<span class="big" dir="ltr"><b>${a}</b>${b ? `<sup>${b}</sup>` : ""}</span><span class="cur">${esc(curName(cur))}</span>`;
}
export const per = (size) => t("per_" + baseUnit(size));
export const ageDays = (iso) => Math.floor((Date.now() - Date.parse(iso + "T00:00:00Z")) / 86400000);
export const title = (p) => `${esc(nameOf(p))} <span class="size">${esc(sizeOf(p.size))}</span>`;
export const supName = (ix, id) => nameOf(ix.suppliers.get(id));

/** তাকের দামের লেবেল: এই অ্যাপের মূল চিহ্ন */
export function shelfTag(ix, b, label) {
  const c = b.line.cartons;
  const age = ageDays(b.date);
  return `<section class="tag"><div class="tag-top"><span>${esc(label)}</span><span>${date(b.date)}</span></div>
    <div class="tag-body"><div class="tag-price">${bigPrice(b.unit, b.inv.currency)}<small>${t("perPiece")}</small></div>
    <dl><div><dt>${t("supplier")}</dt><dd>${esc(supName(ix, b.supplier))}</dd></div>
    ${b.base != null && b.product.size.u !== "pc" ? `<div><dt>${per(b.product.size)}</dt><dd>${amount(b.base, b.inv.currency)}</dd></div>` : ""}
    ${c ? `<div><dt>${t("perCarton")}</dt><dd>${amount(b.unit * b.line.perCarton, b.inv.currency)} <i>(${t("pieces", { n: int(b.line.perCarton) })})</i></dd></div>` : ""}</dl></div>
    <p class="tag-foot">${t("vatIn")}${age > 60 ? ` · <b>${t("old", { n: int(age) })}</b>` : ""}</p></section>`;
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
  const cls = (s) => "s" + (sup.indexOf(s) % 5);
  const cur = pts[0].b.inv.currency;
  return `<section class="block"><h2>${t("history")}</h2><div class="legend">${sup.map((s) => `<span class="${cls(s)}">${esc(supName(ix, s))}</span>`).join("")}</div>
  <svg class="chart" dir="ltr" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t("history"))}">
  ${[y0, (y0 + y1) / 2, y1].map((v) => `<path class="grid" d="M${L} ${Y(v)}H${W - R}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${amount(v, cur)}</text>`).join("")}
  <text x="${L}" y="${H - 6}">${date(pts[0].b.date)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${date(pts.at(-1).b.date)}</text>
  ${sup.map((s) => { const q = pts.filter((p) => p.b.supplier === s); return `<g class="${cls(s)}"><polyline points="${q.map((p) => `${X(p.x)},${Y(p.y)}`).join(" ")}"/>${q.map((p) => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="5"><title>${date(p.b.date)} · ${money(p.y, cur)}</title></circle>`).join("")}</g>`; }).join("")}</svg></section>`;
}

let timer;
export function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg; el.classList.add("on");
  clearTimeout(timer); timer = setTimeout(() => el.classList.remove("on"), 3500);
}
export const errText = (e) => { const k = "x_" + (e.code || "server"), s = t(k); return s === k ? t("x_invalid") : s; };
