// নতুন ইনভয়েস যোগ: data/invoices/-এ একটি JSON ফাইল দিয়ে এখানে দুই লাইন যোগ করুন, তারপর npm test
import { suppliers, groups, products } from "./catalog.js";
import { barcodes } from "./barcodes.js";
import i1 from "./invoices/2026-12-28-sunbulah.json" with { type: "json" };
import i2 from "./invoices/2026-12-29-family-60414001.json" with { type: "json" };
import i3 from "./invoices/2026-12-30-aljameel-901012048.json" with { type: "json" };
import i4 from "./invoices/2026-12-17-alraed-4732.json" with { type: "json" };
import i5 from "./invoices/2026-12-17-arla-103811005541.json" with { type: "json" };
import i6 from "./invoices/2026-12-17-family-s66781.json" with { type: "json" };
import i7 from "./invoices/2026-12-19-family-s66863.json" with { type: "json" };
import i8 from "./invoices/2026-12-21-family-s67023.json" with { type: "json" };
import i9 from "./invoices/2026-12-24-family-s67248.json" with { type: "json" };
import i10 from "./invoices/2026-12-27-family-s67470.json" with { type: "json" };
import i11 from "./invoices/2026-12-30-ali-toy.json" with { type: "json" };
import i12 from "./invoices/2026-11-29-albatal.json" with { type: "json" };
import i13 from "./invoices/2026-12-30-original.json" with { type: "json" };
import i14 from "./invoices/2026-12-30-othaim-1.json" with { type: "json" };
import i15 from "./invoices/2026-12-30-othaim-2.json" with { type: "json" };
import i16 from "./invoices/2026-12-31-panda.json" with { type: "json" };
import i17 from "./invoices/2026-12-31-othaim-391.json" with { type: "json" };
import i18 from "./invoices/2026-12-31-othaim-395.json" with { type: "json" };
import i19 from "./invoices/2026-12-31-othaim-396.json" with { type: "json" };
import i20 from "./invoices/2026-12-31-almarai.json" with { type: "json" };
import i21 from "./invoices/2026-12-31-ali-toy.json" with { type: "json" };
import i22 from "./invoices/2026-12-31-almarai-608085.json" with { type: "json" };
import i23 from "./invoices/2026-12-19-panda.json" with { type: "json" };
import i24 from "./invoices/2026-12-18-panda.json" with { type: "json" };

export const seed = { suppliers, groups, products, barcodes, invoices: [i1, i2, i3, i4, i5, i6, i7, i8, i9, i10, i11, i12, i13, i14, i15, i16, i17, i18, i19, i20, i21, i22, i23, i24] };
