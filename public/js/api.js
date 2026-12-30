const DATA = "kd-data";
export class ApiError extends Error { constructor(code, status) { super(code); this.code = code; this.status = status; } }

export async function call(method, path, body) {
  let r;
  try {
    r = await fetch("/api/" + path, { method, credentials: "same-origin", headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new ApiError("offline", 0); }
  const j = await r.json().catch(() => ({ error: "server" }));
  if (!r.ok) throw new ApiError(j.error || "server", r.status);
  return j;
}
const store = () => ("caches" in window ? caches.open(DATA) : null);
export async function loadData() {
  try {
    const d = await call("GET", "data");
    try { await (await store())?.put("/offline-data", new Response(JSON.stringify(d))); } catch {}
    return { data: d, offline: false };
  } catch (e) {
    if (e.status === 401) { await forget(); throw e; }
    const c = await cached();
    if (c) return { data: c, offline: true };
    throw e;
  }
}
export async function cached() { try { return await (await (await store())?.match("/offline-data"))?.json(); } catch { return null; } }
export async function forget() { try { await caches.delete(DATA); } catch {} }

/** POS-এর নামের তালিকা: ফোনে জমা থাকলে সেটাই, নাহলে সার্ভার থেকে */
export async function loadNames(v) {
  let s = null; try { s = await store(); } catch {}
  const key = "/offline-names";
  try { const had = await (await s?.match(key))?.json(); if (had?.v === v) return had; } catch {}
  const d = await call("GET", "names");
  try { await s?.put(key, new Response(JSON.stringify(d))); } catch {}
  return d;
}

/** পাসওয়ার্ড ফোনেই শক্ত হ্যাশ হয়; সার্ভার আসল পাসওয়ার্ড কখনো দেখে না। */
export async function deriveKey(username, password) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("kena-dam:" + username), iterations: 310000 }, k, 256);
  return [...new Uint8Array(bits)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
