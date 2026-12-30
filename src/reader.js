// ছবি পড়ার কাজ: Claude API-তে পাঠায়, উত্তর জোড়া লাগায়। API key শুধু Cloudflare-এর Secret-এ থাকে।
import { SCHEMA, prompt } from "../public/js/scan.js";

export class ReadError extends Error {}

export async function readInvoice(env, images, cat, currency, today) {
  const headers = { "content-type": "application/json", authorization: `Bearer ${env.ANTHROPIC_API_KEY}`, "anthropic-version": "2026-10-21" };
  if (env.ANTHROPIC_WORKSPACE) headers["anthropic-workspace-id"] = env.ANTHROPIC_WORKSPACE;
  const body = JSON.stringify({
    model: env.SCAN_MODEL || "claude-sonnet-5-6", max_tokens: 32000, stream: true,
    system: prompt(cat, currency, today),
    output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
    messages: [{ role: "user", content: [
      ...images.map((data) => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data } })),
      { type: "text", text: `Read this invoice. It has ${images.length} page photo(s).` },
    ] }],
  });
  let res;
  for (let i = 0; ; i++) {
    res = await fetch((env.ANTHROPIC_BASE || "https://api.anthropic.com") + "/v1/messages", { method: "POST", headers, body });
    if (![429, 500, 529].includes(res.status) || i === 2) break;
    await res.body?.cancel();
    await new Promise((r) => setTimeout(r, 3000 * (i + 1)));
  }
  if (!res.ok) {
    const msg = (await res.text()).slice(0, 500);
    console.error("claude api", res.status, msg);
    if (/credit|billing/i.test(msg) || res.status === 402) throw new ReadError("ai_credit");
    if ([401, 403].includes(res.status)) throw new ReadError("ai_key");
    throw new ReadError([429, 500, 529].includes(res.status) ? "ai_busy" : "ai_failed");
  }
  const dec = new TextDecoder();
  let buf = "", text = "", stop = null;
  const take = (line) => {
    if (!line.startsWith("data:")) return;
    const e = JSON.parse(line.slice(5));
    if (e.type === "content_block_start" && e.content_block?.type === "text") text = "";
    if (e.type === "content_block_delta" && e.delta?.type === "text_delta") text += e.delta.text;
    if (e.type === "message_delta") stop = e.delta?.stop_reason || stop;
    if (e.type === "error") throw new ReadError(e.error?.type === "overloaded_error" ? "ai_busy" : "ai_failed");
  };
  for await (const chunk of res.body) {
    buf += dec.decode(chunk, { stream: true });
    const parts = buf.split("\n"); buf = parts.pop();
    parts.forEach((p) => take(p.trim()));
  }
  if (buf.trim()) take(buf.trim());
  if (stop === "max_tokens") throw new ReadError("ai_long");
  if (stop !== "end_turn") { console.error("claude stop", stop); throw new ReadError("ai_unreadable"); }
  try { return JSON.parse(text); } catch { throw new ReadError("ai_unreadable"); }
}
