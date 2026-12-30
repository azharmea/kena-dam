// ছোট .xlsx লেখক (এক শিট, চাপা নয়)। লেখা লেখাই থাকে, তাই বারকোডের শুরুর শূন্য বা শেষের অঙ্ক হারায় না।
const enc = new TextEncoder();
const TAB = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = TAB[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const x = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = "http://schemas.openxmlformats.org/", W = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
export function xlsxBytes(rows) {
  const cell = (v, r, c) => { const ref = String.fromCharCode(65 + c) + (r + 1); return v === "" || v == null ? "" : typeof v === "number" ? `<c r="${ref}"><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`; };
  const files = {
    "[Content_Types].xml": `${H}<Types xmlns="${M}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${W}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${W}worksheet+xml"/></Types>`,
    "_rels/.rels": `${H}<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${M}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${H}<workbook xmlns="${M}spreadsheetml/2006/main" xmlns:r="${M}officeDocument/2006/relationships"><sheets><sheet name="SellPrices" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${H}<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${M}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": `${H}<worksheet xmlns="${M}spreadsheetml/2006/main"><cols><col min="1" max="1" width="18" customWidth="1"/><col min="2" max="3" width="36" customWidth="1"/><col min="4" max="8" width="14" customWidth="1"/></cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, i, c)).join("")}</row>`).join("")}</sheetData></worksheet>`,
  };
  const out = [], dir = []; let at = 0;
  const head = (sig, n, d, extra) => { const v = new DataView(new ArrayBuffer(extra ? 46 : 30)); let o = 0; const p2 = (a) => { v.setUint16(o, a, true); o += 2; }, p4 = (a) => { v.setUint32(o, a, true); o += 4; }; p4(sig); if (extra) p2(20); p2(20); p2(0x800); p2(0); p2(0); p2(0x21); p4(crc(d)); p4(d.length); p4(d.length); p2(n.length); p2(0); if (extra) { p2(0); p2(0); p2(0); p4(0); p4(at); } return new Uint8Array(v.buffer); };
  for (const [name, body] of Object.entries(files)) {
    const n = enc.encode(name), d = enc.encode(body);
    dir.push(head(0x02014b50, n, d, true), n); out.push(head(0x04034b50, n, d), n, d); at += 30 + n.length + d.length;
  }
  const size = dir.reduce((s, b) => s + b.length, 0), end = new DataView(new ArrayBuffer(22)), k = Object.keys(files).length;
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, k, true); end.setUint16(10, k, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  const all = [...out, ...dir, new Uint8Array(end.buffer)], buf = new Uint8Array(all.reduce((s, b) => s + b.length, 0)); let o = 0;
  for (const b of all) { buf.set(b, o); o += b.length; }
  return buf;
}
export const xlsx = (rows) => new Blob([xlsxBytes(rows)], { type: W + "sheet" });
