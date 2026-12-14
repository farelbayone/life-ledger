import type { SupabaseClient } from "@supabase/supabase-js";
const KEY = "ll-queue";
export type QItem = { table: "tasks" | "activities"; row: Record<string, unknown> } | { api: string; body: unknown };
function read(): QItem[] { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as QItem[]; } catch { return []; } }
function write(q: QItem[]) { try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* storage unavailable */ } }
export const queueSize = (): number => read().length;
export function enqueue(item: QItem) { write([...read(), item]); }
/** Sends queued items in order; stops at the first failure and keeps the rest. Returns how many were sent. */
export async function flushQueue(sb: SupabaseClient): Promise<number> {
  const q = read(); let sent = 0;
  for (const item of q) {
    try {
      if ("table" in item) { const { error } = await sb.from(item.table).insert(item.row); if (error) break; }
      else { const res = await fetch(item.api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item.body) }); if (!res.ok) break; }
      sent++;
    } catch { break; }
  }
  write(q.slice(sent));
  return sent;
}
