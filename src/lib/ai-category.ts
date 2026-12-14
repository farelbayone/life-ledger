import { CATEGORIES } from "./categories";
const hits = new Map<string, number[]>();
function allowed(uid: string): boolean {
  const now = Date.now();
  const arr = (hits.get(uid) ?? []).filter((t) => now - t < 60_000);
  if (arr.length >= 15) { hits.set(uid, arr); return false; }
  arr.push(now); hits.set(uid, arr); return true;
}
/** Server-only. Returns null on any failure/rate limit so callers fall back to rules or "Lainnya". */
export async function aiCategory(uid: string, description: string): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key || !allowed(uid)) return null;
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL ?? "gemini-2.0-flash"}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, signal: AbortSignal.timeout(4000),
      body: JSON.stringify({ contents: [{ parts: [{ text: `Pilih satu kategori untuk transaksi bank: "${description}"` }] }],
        generationConfig: { responseMimeType: "application/json", responseSchema: { type: "OBJECT", properties: { category: { type: "STRING", enum: [...CATEGORIES] } }, required: ["category"] } } }),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const c = (JSON.parse(j.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}") as { category?: string }).category;
    return c && (CATEGORIES as readonly string[]).includes(c) ? c : null;
  } catch { return null; }
}
