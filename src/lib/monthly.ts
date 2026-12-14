import { monthLabel, monthShort, shiftMonth } from "./format";
import { budgetStatus, type BudgetState } from "./insights";
import { paceMinPerKm } from "./pace";

export interface TxLite { tx_date: string; amount: number | string; type: string; category: string; description?: string }
export interface ActLite { activity_date: string; kind: string; distance_km: number | string | null; duration_min: number | string | null }
export interface MonthPoint { month: string; label: string; masuk: number; keluar: number; selisih: number; rate: number | null; km: number; lari: number; tugas: number; cats: Record<string, number> }

const key = (d: string) => `${d.slice(0, 7)}-01`;
const num = (v: unknown) => Number(v) || 0;

/** Daftar `count` bulan (YYYY-MM-01) yang berakhir di `end`, urut lama → baru. */
export const monthKeys = (end: string, count: number): string[] => Array.from({ length: count }, (_, i) => shiftMonth(end, i - (count - 1)));

/** Persentase perubahan; null jika pembanding 0/tidak ada. */
export const pctChange = (cur: number, prev: number | null): number | null => (prev === null || prev === 0 ? null : Math.round(((cur - prev) / prev) * 100));

/** Kumpulkan transaksi, aktivitas, dan tanggal tugas selesai (YYYY-MM-DD) ke dalam deret bulanan. */
export function buildMonthly(months: string[], tx: TxLite[], acts: ActLite[], doneDates: string[]): MonthPoint[] {
  const by = new Map<string, MonthPoint>(months.map((m) => [m, { month: m, label: monthShort(m), masuk: 0, keluar: 0, selisih: 0, rate: null, km: 0, lari: 0, tugas: 0, cats: {} }]));
  for (const t of tx) {
    const p = by.get(key(t.tx_date)); if (!p) continue;
    if (t.type === "in") p.masuk += num(t.amount);
    else { p.keluar += num(t.amount); p.cats[t.category] = (p.cats[t.category] ?? 0) + num(t.amount); }
  }
  for (const a of acts) {
    if (a.kind !== "run") continue;
    const p = by.get(key(a.activity_date)); if (!p) continue;
    p.lari += 1; p.km += num(a.distance_km);
  }
  for (const d of doneDates) { const p = by.get(key(d)); if (p) p.tugas += 1; }
  for (const p of by.values()) { p.selisih = p.masuk - p.keluar; p.rate = p.masuk > 0 ? Math.round((p.selisih / p.masuk) * 100) : null; p.km = Math.round(p.km * 10) / 10; }
  return months.map((m) => by.get(m)!);
}

export interface ReportCat { category: string; amount: number; share: number; prev: number; delta: number | null }
export interface ReportBudget { category: string; limit: number; spent: number; state: BudgetState }
export interface Report {
  month: string; title: string; masuk: number; keluar: number; selisih: number; rate: number | null; txCount: number;
  keluarDelta: number | null; masukDelta: number | null;
  cats: ReportCat[]; budgets: ReportBudget[]; top: { date: string; description: string; category: string; amount: number }[];
  runs: number; km: number; avgPace: number | null; tasksDone: number;
}

export function buildReport(month: string, tx: TxLite[], prevTx: TxLite[], budgets: { category: string; limit_amount: number | string }[], acts: ActLite[], tasksDone: number): Report {
  const sum = (rows: TxLite[], type: string) => rows.filter((t) => t.type === type).reduce((s, t) => s + num(t.amount), 0);
  const masuk = sum(tx, "in"), keluar = sum(tx, "out");
  const prevOut: Record<string, number> = {}; prevTx.filter((t) => t.type === "out").forEach((t) => { prevOut[t.category] = (prevOut[t.category] ?? 0) + num(t.amount); });
  const out: Record<string, number> = {}; tx.filter((t) => t.type === "out").forEach((t) => { out[t.category] = (out[t.category] ?? 0) + num(t.amount); });
  const cats = Object.entries(out).sort((a, b) => b[1] - a[1]).map(([category, amount]) => ({ category, amount, share: keluar ? Math.round((amount / keluar) * 100) : 0, prev: prevOut[category] ?? 0, delta: pctChange(amount, prevOut[category] ?? null) }));
  const runs = acts.filter((a) => a.kind === "run");
  const km = runs.reduce((s, a) => s + num(a.distance_km), 0);
  const kmTimed = runs.reduce((s, a) => s + (num(a.distance_km) > 0 && num(a.duration_min) > 0 ? num(a.distance_km) : 0), 0);
  const minTimed = runs.reduce((s, a) => s + (num(a.distance_km) > 0 && num(a.duration_min) > 0 ? num(a.duration_min) : 0), 0);
  return {
    month, title: monthLabel(month), masuk, keluar, selisih: masuk - keluar, rate: masuk > 0 ? Math.round(((masuk - keluar) / masuk) * 100) : null, txCount: tx.length,
    keluarDelta: pctChange(keluar, prevTx.length ? sum(prevTx, "out") : null), masukDelta: pctChange(masuk, prevTx.length ? sum(prevTx, "in") : null),
    cats,
    budgets: budgets.map((b) => ({ category: b.category, limit: num(b.limit_amount), spent: out[b.category] ?? 0, state: budgetStatus(out[b.category] ?? 0, num(b.limit_amount)) })),
    top: tx.filter((t) => t.type === "out").sort((a, b) => num(b.amount) - num(a.amount)).slice(0, 5).map((t) => ({ date: t.tx_date, description: t.description ?? "", category: t.category, amount: num(t.amount) })),
    runs: runs.length, km: Math.round(km * 10) / 10, avgPace: paceMinPerKm(kmTimed, minTimed), tasksDone,
  };
}
