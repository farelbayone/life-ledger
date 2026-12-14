"use client";
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { avgSpendRunVsRest, insightText } from "@/lib/insights";
import { formatRupiah, toJakartaISODate } from "@/lib/format";
import { paceMinPerKm } from "@/lib/pace";

interface Tx { tx_date: string; amount: number; type: string; category: string }
interface Act { activity_date: string; kind: string; distance_km: number | null; duration_min: number | null }
const COLORS = ["#0f7a55", "#2563eb", "#f59e0b", "#dc2626", "#7c3aed", "#0891b2", "#64748b"];
const tip = { background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" };
const tick = { fill: "currentColor", fontSize: 11 };
const card = { background: "var(--surface)", borderColor: "var(--border)" };

export default function InsightsPage() {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const [days, setDays] = useState(30);
  const [metric, setMetric] = useState<"km" | "pace">("km");
  const [tx, setTx] = useState<Tx[]>([]);
  const [acts, setActs] = useState<Act[]>([]);
  const [done, setDone] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const from = toJakartaISODate(new Date(Date.now() - days * 864e5));
    void (async () => {
      const [a, b, c] = await Promise.all([
        sb.from("transactions").select("tx_date,amount,type,category").gte("tx_date", from),
        sb.from("activities").select("activity_date,kind,distance_km,duration_min").gte("activity_date", from),
        sb.from("tasks").select("updated_at").eq("status", "done").gte("updated_at", from),
      ]);
      setTx((a.data as Tx[] | null) ?? []); setActs((b.data as Act[] | null) ?? []);
      setDone(((c.data ?? []) as { updated_at: string }[]).map((x) => toJakartaISODate(new Date(x.updated_at))));
    })();
  }, [sb, days]);
  const dayList = useMemo(() => Array.from({ length: days + 1 }, (_, i) => toJakartaISODate(new Date(Date.now() - (days - i) * 864e5))), [days]);
  const daily = useMemo(() => dayList.map((d) => ({
    d: d.slice(5), date: d,
    masuk: tx.filter((t) => t.tx_date === d && t.type === "in").reduce((s, t) => s + Number(t.amount), 0),
    keluar: tx.filter((t) => t.tx_date === d && t.type === "out").reduce((s, t) => s + Number(t.amount), 0),
    km: acts.filter((a) => a.activity_date === d && a.kind === "run").reduce((s, a) => s + Number(a.distance_km ?? 0), 0),
    tugas: done.filter((x) => x === d).length,
  })), [dayList, tx, acts, done]);
  const cats = useMemo(() => { const m: Record<string, number> = {}; tx.filter((t) => t.type === "out").forEach((t) => { m[t.category] = (m[t.category] ?? 0) + Number(t.amount); }); return Object.entries(m).map(([name, value]) => ({ name, value })); }, [tx]);
  const pace = useMemo(() => acts.filter((a) => a.kind === "run" && a.distance_km && a.duration_min).sort((a, b) => a.activity_date.localeCompare(b.activity_date)).map((a) => ({ d: a.activity_date.slice(5), km: Number(a.distance_km), pace: Number((paceMinPerKm(Number(a.distance_km), Number(a.duration_min)) ?? 0).toFixed(2)) })), [acts]);
  const cmp = useMemo(() => {
    const spend: Record<string, number> = {}; daily.forEach((r) => { spend[r.date] = r.keluar; });
    return avgSpendRunVsRest(spend, new Set(daily.filter((r) => r.km > 0).map((r) => r.date)), dayList);
  }, [daily, dayList]);
  const summary = `LifeLedger ${days} hari terakhir: ${cmp.runDays} hari lari, ${done.length} tugas selesai. ${insightText(cmp)}`;
  const share = async () => { try { await navigator.clipboard.writeText(summary); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ } };
  const empty = tx.length === 0 && acts.length === 0;
  const Box = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="rounded-xl border p-4" style={card}><h2 className="mb-2 font-semibold">{title}</h2><div className="h-64 w-full">{children}</div></section>;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-bold">Insight</h1>
        <div className="flex gap-1" role="group" aria-label="Rentang waktu">{[7, 30, 90].map((d) => <button key={d} onClick={() => setDays(d)} aria-pressed={days === d} className="rounded border px-3 py-1 text-sm" style={{ borderColor: "var(--border)", ...(days === d ? { background: "var(--accent)", color: "#fff" } : {}) }}>{d} hari</button>)}</div></div>
      {empty && <p className="rounded border p-3 text-sm" style={card}>Belum ada data pada rentang ini. Catat transaksi dan aktivitas dulu, lalu grafik akan terisi.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border p-4" style={card}><h2 className="font-semibold">Insight otomatis</h2><p className="mt-2 text-sm">{insightText(cmp)}</p>
          {cmp.run !== null && cmp.rest !== null && <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>Rata-rata harian: hari lari {formatRupiah(cmp.run)}, hari lain {formatRupiah(cmp.rest)}.</p>}</section>
        <section className="rounded-xl border p-4" style={card}><h2 className="font-semibold">Kartu ringkasan (aman dibagikan)</h2><p className="mt-2 text-sm">{summary}</p><p className="text-xs" style={{ color: "var(--muted)" }}>Tanpa nominal rupiah.</p>
          <button onClick={() => void share()} className="mt-2 rounded border px-3 py-1 text-sm" style={{ borderColor: "var(--border)" }}>{copied ? "Tersalin" : "Salin teks"}</button></section>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Box title="Pemasukan vs pengeluaran"><ResponsiveContainer><BarChart data={daily}><CartesianGrid strokeOpacity={0.2} /><XAxis dataKey="d" tick={tick} /><YAxis tick={tick} /><Tooltip contentStyle={tip} formatter={(v: number) => formatRupiah(v)} /><Legend /><Bar dataKey="masuk" name="Masuk" fill="#16a34a" /><Bar dataKey="keluar" name="Keluar" fill="#dc2626" /></BarChart></ResponsiveContainer></Box>
        <Box title="Pengeluaran per kategori"><ResponsiveContainer><PieChart><Pie data={cats} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85}>{cats.map((c, i) => <Cell key={c.name} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip contentStyle={tip} formatter={(v: number) => formatRupiah(v)} /><Legend /></PieChart></ResponsiveContainer></Box>
        <Box title="Tugas selesai per hari"><ResponsiveContainer><BarChart data={daily}><CartesianGrid strokeOpacity={0.2} /><XAxis dataKey="d" tick={tick} /><YAxis allowDecimals={false} tick={tick} /><Tooltip contentStyle={tip} /><Bar dataKey="tugas" name="Selesai" fill="#2563eb" /></BarChart></ResponsiveContainer></Box>
        <section className="rounded-xl border p-4" style={card}><div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">Tren lari</h2><select value={metric} onChange={(e) => setMetric(e.target.value as "km" | "pace")} aria-label="Metrik" className="rounded border bg-transparent px-2 py-1 text-sm" style={{ borderColor: "var(--border)" }}><option value="km">Jarak (km)</option><option value="pace">Pace (mnt/km)</option></select></div>
          <div className="h-64"><ResponsiveContainer><LineChart data={pace}><CartesianGrid strokeOpacity={0.2} /><XAxis dataKey="d" tick={tick} /><YAxis tick={tick} reversed={metric === "pace"} /><Tooltip contentStyle={tip} /><Line type="monotone" dataKey={metric} stroke="#0f7a55" strokeWidth={2} /></LineChart></ResponsiveContainer></div></section>
        <div className="lg:col-span-2"><Box title="Korelasi: pengeluaran harian vs jarak lari"><ResponsiveContainer><ComposedChart data={daily}><CartesianGrid strokeOpacity={0.2} /><XAxis dataKey="d" tick={tick} /><YAxis yAxisId="l" tick={tick} /><YAxis yAxisId="r" orientation="right" tick={tick} /><Tooltip contentStyle={tip} /><Legend /><Bar yAxisId="l" dataKey="keluar" name="Pengeluaran (Rp)" fill="#dc2626" opacity={0.7} /><Line yAxisId="r" type="monotone" dataKey="km" name="Lari (km)" stroke="#0f7a55" strokeWidth={2} /></ComposedChart></ResponsiveContainer></Box></div>
      </div>
    </div>
  );
}
