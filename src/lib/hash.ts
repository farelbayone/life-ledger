export interface HashInput { userId: string; accountId: string; date: string; description: string; amount: number; type: "in" | "out" }
export const normalizeDescription = (s: string): string => s.trim().replace(/\s+/g, " ").toUpperCase();
/** SHA-256 hex of user|account|date|description|amount|type. Uses Web Crypto (Node 18+ and browsers). */
export async function transactionHash(i: HashInput): Promise<string> {
  const raw = [i.userId, i.accountId, i.date, normalizeDescription(i.description), i.amount, i.type].join("|");
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
