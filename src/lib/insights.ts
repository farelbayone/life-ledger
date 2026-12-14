export type BudgetState = "ok" | "warn" | "over";
export function budgetStatus(spent: number, limit: number): BudgetState {
  if (limit <= 0) return "ok";
  const r = spent / limit;
  return r >= 1 ? "over" : r >= 0.8 ? "warn" : "ok";
}
export interface RunCompare { run: number | null; rest: number | null; runDays: number; restDays: number }
export function avgSpendRunVsRest(spendByDay: Record<string, number>, runDays: Set<string>, days: string[]): RunCompare {
  let a = 0, an = 0, b = 0, bn = 0;
  for (const d of days) { const s = spendByDay[d] ?? 0; if (runDays.has(d)) { a += s; an++; } else { b += s; bn++; } }
  return { run: an ? a / an : null, rest: bn ? b / bn : null, runDays: an, restDays: bn };
}
export function insightText(r: RunCompare): string {
  if (r.run === null || r.rest === null || r.rest === 0) return "Belum cukup data lari untuk dibandingkan dengan hari biasa.";
  const diff = Math.round((1 - r.run / r.rest) * 100);
  return diff >= 0 ? `Di hari lari, pengeluaranmu rata-rata ${diff}% lebih rendah dibanding hari tanpa lari.` : `Di hari lari, pengeluaranmu rata-rata ${-diff}% lebih tinggi dibanding hari tanpa lari.`;
}
