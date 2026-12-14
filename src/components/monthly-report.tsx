"use client";
import { useEffect, useMemo, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { fetchAll } from "@/lib/fetch-all";
import { csvRow, downloadText } from "@/lib/csv";
import { currentMonthStart, formatDateJakarta, formatRupiah, shiftMonth, toJakartaISODate } from "@/lib/format";
import { formatPace } from "@/lib/pace";
import { buildReport, type ActLite, type Report, type TxLite } from "@/lib/monthly";
import { MonthSwitcher } from "@/components/finance-parts";
import { useToast } from "@/components/toast";

const sign = (n: number) => `${n < 0 ? "-" : ""}${formatRupiah(Math.abs(n))}`;
const delta = (p: number | null) => (p === null ? "-" : `${p > 0 ? "+" : ""}${p}%`);
const STATE = { ok: "Aman", warn: "Hampir habis", over: "Melebihi" } as const;

function reportCsv(r: Report): string {
  const L: unknown[][] = [
    ["Laporan LifeLedger", r.title], [],
    ["Ringkasan"], ["Pemasukan", r.masuk], ["Pengeluaran", r.keluar], ["Selisih", r.selisih], ["Tingkat menabung (%)", r.rate ?? ""], ["Jumlah transaksi", r.txCount], [],
    ["Pengeluaran per kategori"], ["Kategori", "Nominal", "Porsi (%)", "Bulan lalu", "Perubahan (%)"], ...r.cats.map((c) => [c.category, c.amount, c.share, c.prev, c.delta ?? ""]), [],
    ["Anggaran"], ["Kategori", "Batas", "Terpakai", "Status"], ...r.budgets.map((b) => [b.category, b.limit, b.spent, STATE[b.state]]), [],
    ["Pengeluaran terbesar"], ["Tanggal", "Keterangan", "Kategori", "Nominal"], ...r.top.map((t) => [t.date, t.description, t.category, t.amount]), [],
    ["Kebiasaan"], ["Sesi lari", r.runs], ["Jarak lari (km)", r.km], ["Pace rata-rata", formatPace(r.avgPace)], ["Tugas selesai", r.tasksDone],
  ];
  return L.map(csvRow).join("\n");
}

export function MonthlyReport() {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const { push } = useToast();
  const [month, setMonth] = useState(currentMonthStart);
  const [rep, setRep] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true; setRep(null); setFailed(false);
    const next = shiftMonth(month, 1), prev = shiftMonth(month, -1);
    void (async () => {
      const [t, p, a, d, b] = await Promise.all([
        fetchAll<TxLite>(async (f, to) => { const r = await sb.from("transactions").select("tx_date,description,amount,type,category").gte("tx_date", month).lt("tx_date", next).order("tx_date").order("id").range(f, to); return { data: r.data as TxLite[] | null, error: r.error }; }),
        fetchAll<TxLite>(async (f, to) => { const r = await sb.from("transactions").select("tx_date,amount,type,category").gte("tx_date", prev).lt("tx_date", month).order("tx_date").order("id").range(f, to); return { data: r.data as TxLite[] | null, error: r.error }; }),
        fetchAll<ActLite>(async (f, to) => { const r = await sb.from("activities").select("activity_date,kind,distance_km,duration_min").gte("activity_date", month).lt("activity_date", next).order("activity_date").order("id").range(f, to); return { data: r.data as ActLite[] | null, error: r.error }; }),
        sb.from("tasks").select("id", { count: "exact", head: true }).eq("status", "done").gte("updated_at", `${month}T00:00:00+07:00`).lt("updated_at", `${next}T00:00:00+07:00`),
        sb.from("budgets").select("category,limit_amount").eq("month", month),
      ]);
      if (!alive) return;
      setFailed(t.failed || p.failed || a.failed || Boolean(d.error) || Boolean(b.error));
      setRep(buildReport(month, t.rows, p.rows, (b.data as { category: string; limit_amount: number }[] | null) ?? [], a.rows, d.count ?? 0));
    })();
    return () => { alive = false; };
  }, [sb, month]);

  const csv = () => { if (rep) { downloadText(`laporan-${month.slice(0, 7)}.csv`, reportCsv(rep), "text/csv;charset=utf-8"); push("Laporan diunduh (CSV)."); } };
  const copy = async () => {
    if (!rep) return;
    const txt = `Laporan ${rep.title}: masuk ${formatRupiah(rep.masuk)}, keluar ${formatRupiah(rep.keluar)}, selisih ${sign(rep.selisih)}${rep.rate === null ? "" : ` (menabung ${rep.rate}%)`}. Lari ${rep.runs}x (${rep.km} km), ${rep.tasksDone} tugas selesai.`;
    try { await navigator.clipboard.writeText(txt); push("Ringkasan disalin."); } catch { push("Clipboard diblokir browser.", { tone: "error" }); }
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <MonthSwitcher month={month} onChange={setMonth} />
        <div className="flex flex-wrap gap-2">
          <button className="btn-sm" disabled={!rep} onClick={() => void copy()}>Salin ringkasan</button>
          <button className="btn-sm" disabled={!rep} onClick={csv}>Unduh CSV</button>
          <button className="btn-sm" data-primary="true" disabled={!rep} onClick={() => window.print()}>Cetak / simpan PDF</button>
        </div>
      </div>
      {failed && <p className="empty-card no-print" role="alert">Sebagian data gagal dimuat, jadi laporan bisa kurang lengkap. Coba muat ulang.</p>}
      {!rep ? <div className="skeleton h-96" aria-label="Memuat" /> : (
        <article className="card print-area report space-y-5" aria-label={`Laporan ${rep.title}`}>
          <header><h2 className="card-title" style={{ fontSize: 20 }}>Laporan bulanan: {rep.title}</h2><p className="card-sub">Dibuat {formatDateJakarta(toJakartaISODate(new Date()))} dari data LifeLedger.</p></header>
          {rep.txCount === 0 && rep.runs === 0 && rep.tasksDone === 0 ? <p className="empty-card">Belum ada data di bulan ini.</p> : (<>
            <section className="stat-grid">
              <div className="card"><p className="stat-label">Pemasukan</p><p className="stat-value">{formatRupiah(rep.masuk)}</p><p className="stat-note">{rep.masukDelta === null ? "Belum ada pembanding" : `${delta(rep.masukDelta)} dari bulan lalu`}</p></div>
              <div className="card"><p className="stat-label">Pengeluaran</p><p className="stat-value">{formatRupiah(rep.keluar)}</p><p className="stat-note">{rep.keluarDelta === null ? "Belum ada pembanding" : `${delta(rep.keluarDelta)} dari bulan lalu`}</p></div>
              <div className="card"><p className="stat-label">Selisih</p><p className="stat-value">{sign(rep.selisih)}</p><p className="stat-note">{rep.rate === null ? "Tanpa pemasukan" : `Menabung ${rep.rate}% dari pemasukan`}</p></div>
            </section>
            <section><h3 className="card-title">Pengeluaran per kategori</h3>
              {rep.cats.length === 0 ? <p className="card-sub">Tidak ada pengeluaran.</p> : (
                <div className="mt-2 overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Kategori</th><th>Nominal</th><th style={{ width: "30%" }}>Porsi</th><th>vs bulan lalu</th></tr></thead>
                  <tbody>{rep.cats.map((c) => (<tr key={c.category}><td>{c.category}</td><td>{formatRupiah(c.amount)}</td>
                    <td><div style={{ height: 8, borderRadius: 99, background: "var(--surface-soft)" }}><div style={{ width: `${c.share}%`, height: "100%", borderRadius: 99, background: "var(--accent)" }} /></div><span className="stat-note">{c.share}%</span></td>
                    <td>{delta(c.delta)}</td></tr>))}</tbody></table></div>)}
            </section>
            <section><h3 className="card-title">Anggaran</h3>
              {rep.budgets.length === 0 ? <p className="card-sub">Belum ada anggaran untuk bulan ini.</p> : (
                <div className="mt-2 overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Kategori</th><th>Terpakai</th><th>Batas</th><th>Status</th></tr></thead>
                  <tbody>{rep.budgets.map((b) => (<tr key={b.category}><td>{b.category}</td><td>{formatRupiah(b.spent)}</td><td>{formatRupiah(b.limit)}</td><td className={b.state === "over" ? "amt-neg" : b.state === "warn" ? "" : "amt-pos"}>{STATE[b.state]}</td></tr>))}</tbody></table></div>)}
            </section>
            <section><h3 className="card-title">5 pengeluaran terbesar</h3>
              {rep.top.length === 0 ? <p className="card-sub">Tidak ada pengeluaran.</p> : (
                <ul className="mt-2 list-none p-0">{rep.top.map((t, i) => (<li key={i} className="list-row"><div className="min-w-0 flex-1"><div className="list-title">{t.description || "(tanpa keterangan)"}</div><div className="list-meta">{formatDateJakarta(t.date)} · {t.category}</div></div><span className="amt-neg">{formatRupiah(t.amount)}</span></li>))}</ul>)}
            </section>
            <section><h3 className="card-title">Kebiasaan</h3>
              <p className="mt-1 text-sm">Lari {rep.runs}x, total {rep.km} km{rep.avgPace ? `, pace rata-rata ${formatPace(rep.avgPace)}` : ""}. {rep.tasksDone} tugas selesai.</p>
            </section>
          </>)}
        </article>)}
    </div>
  );
}
