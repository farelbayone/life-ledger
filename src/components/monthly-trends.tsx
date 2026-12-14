"use client";
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { fetchAll } from "@/lib/fetch-all";
import { currentMonthStart, formatCompact, formatRupiah, toJakartaISODate } from "@/lib/format";
import { buildMonthly, monthKeys, pctChange, type ActLite, type TxLite } from "@/lib/monthly";
import { CATEGORIES } from "@/lib/categories";

const COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#64748b"];
const tip = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--text)" };
const tick = { fill: "currentColor", fontSize: 11 };
const Box = ({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) => (
  <section className="card"><h2 className="card-title">{title}</h2>{sub && <p className="card-sub">{sub}</p>}<div className="mt-3 h-64 w-full">{children}</div></section>
);
const arrow = (p: number | null) => (p === null ? "belum ada pembanding" : p === 0 ? "sama dengan bulan lalu" : `${p > 0 ? "naik" : "turun"} ${Math.abs(p)}% dari bulan lalu`);

export function MonthlyTrends() {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const [count, setCount] = useState(6);
  const [data, setData] = useState<{ tx: TxLite[]; acts: ActLite[]; done: string[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const months = useMemo(() => monthKeys(currentMonthStart(), count), [count]);
  useEffect(() => {
    let alive = true; setData(null); setFailed(false);
    const from = months[0];
    void (async () => {
      const [t, a, d] = await Promise.all([
        fetchAll<TxLite>(async (f, to) => { const r = await sb.from("transactions").select("tx_date,amount,type,category").gte("tx_date", from).order("tx_date").order("id").range(f, to); return { data: r.data as TxLite[] | null, error: r.error }; }),
        fetchAll<ActLite>(async (f, to) => { const r = await sb.from("activities").select("activity_date,kind,distance_km,duration_min").gte("activity_date", from).order("activity_date").order("id").range(f, to); return { data: r.data as ActLite[] | null, error: r.error }; }),
        fetchAll<{ updated_at: string }>(async (f, to) => { const r = await sb.from("tasks").select("updated_at").eq("status", "done").gte("updated_at", `${from}T00:00:00+07:00`).order("updated_at").order("id").range(f, to); return { data: r.data as { updated_at: string }[] | null, error: r.error }; }),
      ]);
      if (!alive) return;
      setFailed(t.failed || a.failed || d.failed);
      setData({ tx: t.rows, acts: a.rows, done: d.rows.map((x) => toJakartaISODate(new Date(x.updated_at))) });
    })();
    return () => { alive = false; };
  }, [sb, months]);

  const pts = useMemo(() => (data ? buildMonthly(months, data.tx, data.acts, data.done) : []), [data, months]);
  const topCats = useMemo(() => { const t: Record<string, number> = {}; pts.forEach((p) => Object.entries(p.cats).forEach(([c, v]) => { t[c] = (t[c] ?? 0) + v; })); return CATEGORIES.filter((c) => t[c]).sort((a, b) => t[b] - t[a]); }, [pts]);
  const stacked = useMemo(() => pts.map((p) => ({ label: p.label, ...p.cats })), [pts]);

  if (!data) return <div className="grid gap-4 lg:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-72" aria-label="Memuat" />)}</div>;
  const cur = pts[pts.length - 1], prev = pts[pts.length - 2];
  const active = pts.filter((p) => p.masuk > 0 || p.keluar > 0);
  const avgOut = active.length ? active.reduce((s, p) => s + p.keluar, 0) / active.length : 0;
  const rates = pts.filter((p) => p.rate !== null);
  const avgRate = rates.length ? Math.round(rates.reduce((s, p) => s + (p.rate ?? 0), 0) / rates.length) : null;
  const empty = active.length === 0 && pts.every((p) => p.km === 0 && p.tugas === 0);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="card-sub">Bulan berjalan dihitung sampai hari ini, jadi angkanya masih bisa naik.</p>
        <div className="seg" role="group" aria-label="Jumlah bulan">{[6, 12].map((n) => <button key={n} aria-pressed={count === n} onClick={() => setCount(n)}>{n} bulan</button>)}</div>
      </div>
      {failed && <p className="empty-card" role="alert">Sebagian data gagal dimuat, jadi grafik bisa kurang lengkap. Muat ulang halaman untuk mencoba lagi.</p>}
      {empty && <p className="empty-card">Belum ada data di rentang ini. Impor mutasi atau catat aktivitas dulu, lalu tren akan muncul.</p>}
      <div className="stat-grid">
        <div className="card"><p className="stat-label">Pengeluaran bulan ini</p><p className="stat-value">{formatRupiah(cur.keluar)}</p><p className="stat-note">{prev ? arrow(pctChange(cur.keluar, prev.keluar || null)) : ""}</p></div>
        <div className="card"><p className="stat-label">Rata-rata pengeluaran per bulan</p><p className="stat-value">{formatRupiah(avgOut)}</p><p className="stat-note">dari {active.length} bulan yang ada datanya</p></div>
        <div className="card"><p className="stat-label">Rata-rata tingkat menabung</p><p className="stat-value">{avgRate === null ? "-" : `${avgRate}%`}</p><p className="stat-note">{avgRate === null ? "Butuh data pemasukan" : "selisih dibagi pemasukan"}</p></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Box title="Pemasukan, pengeluaran, dan selisih" sub="Garis menunjukkan selisih tiap bulan.">
          <ResponsiveContainer><ComposedChart data={pts}><CartesianGrid strokeOpacity={0.15} vertical={false} /><XAxis dataKey="label" tick={tick} /><YAxis tick={tick} tickFormatter={formatCompact} /><Tooltip contentStyle={tip} formatter={(v: number) => formatRupiah(v)} /><Legend /><ReferenceLine y={0} stroke="currentColor" strokeOpacity={0.3} />
            <Bar dataKey="masuk" name="Masuk" fill="#22c55e" radius={[4, 4, 0, 0]} /><Bar dataKey="keluar" name="Keluar" fill="#ef4444" radius={[4, 4, 0, 0]} /><Line type="monotone" dataKey="selisih" name="Selisih" stroke="#3b82f6" strokeWidth={2} dot /></ComposedChart></ResponsiveContainer>
        </Box>
        <Box title="Tingkat menabung" sub="Persen pemasukan yang tersisa. Di bawah 0 berarti defisit.">
          <ResponsiveContainer><LineChart data={pts}><CartesianGrid strokeOpacity={0.15} vertical={false} /><XAxis dataKey="label" tick={tick} /><YAxis tick={tick} unit="%" /><Tooltip contentStyle={tip} formatter={(v: number) => `${v}%`} /><ReferenceLine y={0} stroke="currentColor" strokeOpacity={0.3} /><Line type="monotone" dataKey="rate" name="Tingkat menabung" stroke="#10b981" strokeWidth={2} connectNulls /></LineChart></ResponsiveContainer>
        </Box>
        <Box title="Pengeluaran per kategori" sub="Tiap batang adalah satu bulan.">
          <ResponsiveContainer><BarChart data={stacked}><CartesianGrid strokeOpacity={0.15} vertical={false} /><XAxis dataKey="label" tick={tick} /><YAxis tick={tick} tickFormatter={formatCompact} /><Tooltip contentStyle={tip} formatter={(v: number) => formatRupiah(v)} /><Legend />
            {topCats.map((c, i) => <Bar key={c} dataKey={c} stackId="k" fill={COLORS[i % COLORS.length]} />)}</BarChart></ResponsiveContainer>
        </Box>
        <Box title="Kebiasaan: lari dan tugas" sub="Batang = jarak lari (km), garis = tugas selesai.">
          <ResponsiveContainer><ComposedChart data={pts}><CartesianGrid strokeOpacity={0.15} vertical={false} /><XAxis dataKey="label" tick={tick} /><YAxis yAxisId="l" tick={tick} /><YAxis yAxisId="r" orientation="right" allowDecimals={false} tick={tick} /><Tooltip contentStyle={tip} /><Legend />
            <Bar yAxisId="l" dataKey="km" name="Lari (km)" fill="#10b981" radius={[4, 4, 0, 0]} /><Line yAxisId="r" type="monotone" dataKey="tugas" name="Tugas selesai" stroke="#3b82f6" strokeWidth={2} /></ComposedChart></ResponsiveContainer>
        </Box>
      </div>
      <section className="card">
        <h2 className="card-title">Rincian per bulan</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm"><thead><tr><th>Bulan</th><th>Masuk</th><th>Keluar</th><th>Selisih</th><th>Menabung</th><th>Lari</th><th>Tugas</th></tr></thead>
            <tbody>{[...pts].reverse().map((p) => (
              <tr key={p.month}><td>{p.label}</td><td>{formatRupiah(p.masuk)}</td><td>{formatRupiah(p.keluar)}</td><td className={p.selisih < 0 ? "amt-neg" : "amt-pos"}>{p.selisih < 0 ? "-" : ""}{formatRupiah(Math.abs(p.selisih))}</td><td>{p.rate === null ? "-" : `${p.rate}%`}</td><td>{p.lari}x, {p.km} km</td><td>{p.tugas}</td></tr>))}</tbody></table>
        </div>
      </section>
    </div>
  );
}
