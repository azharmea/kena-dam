// নতুন ইনভয়েস যোগ: data/invoices/-এ একটি JSON ফাইল দিয়ে এখানে দুই লাইন যোগ করুন, তারপর npm test
import { suppliers, groups, products } from "./catalog.js";
import i1 from "./invoices/2026-12-28-sunbulah.json" with { type: "json" };
import i2 from "./invoices/2026-12-29-family-60414001.json" with { type: "json" };
import i3 from "./invoices/2026-12-30-aljameel-901012048.json" with { type: "json" };
import i4 from "./invoices/2026-12-17-alraed-4732.json" with { type: "json" };
import i5 from "./invoices/2026-12-17-arla-103811005541.json" with { type: "json" };

export const seed = { suppliers, groups, products, invoices: [i1, i2, i3, i4, i5] };
