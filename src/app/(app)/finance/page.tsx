"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { parsePdfLines, parseStatementCsv, type ParsedRow } from "@/lib/parser";
import { currentMonthStart } from "@/lib/format";
import { useToast } from "@/components/toast";
import { IconUpload } from "@/components/icons";
import { AccountsPanel, type AccountRow } from "@/components/accounts-panel";
import { GoalsPanel } from "@/components/goals-panel";
import { BudgetPanel, MonthSummary, MonthSwitcher, RecurringPanel, TxList } from "@/components/finance-parts";

type Tab = "tx" | "budget" | "import";
const TABS: [Tab, string][] = [["tx", "Transaksi"], ["budget", "Anggaran & Target"], ["import", "Rekening & Impor"]];
const valid = (r: ParsedRow) => Boolean(r.date) && (r.amount ?? 0) > 0 && r.type !== null && r.description.length > 0;

export default function FinancePage() {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [accountId, setAccountId] = useState("");
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [tick, setTick] = useState(0);
  const [tab, setTab] = useState<Tab>("tx");
  const [month, setMonth] = useState(currentMonthStart);
  const { push } = useToast();
  const load = useCallback(async () => {
    const a = await sb.from("accounts").select("id,name,kind").order("created_at");
    const list = (a.data as AccountRow[] | null) ?? [];
    setAccounts(list);
    setAccountId((cur) => (list.some((x) => x.id === cur) ? cur : list[0]?.id ?? ""));
  }, [sb]);
  useEffect(() => { void load(); }, [load]);
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const n = f.name.toLowerCase();
    try {
      if (n.endsWith(".csv")) setRows(parseStatementCsv(await f.text()));
      else if (n.endsWith(".pdf")) { const { extractPdfLines } = await import("@/lib/pdf"); setRows(parsePdfLines(await extractPdfLines(f))); }
      else push("Format harus CSV atau PDF.", { tone: "error", ms: 4500 });
    } catch { push("File tidak dapat dibaca. Coba CSV, atau periksa file PDF-nya.", { tone: "error", ms: 4500 }); }
  };
  const edit = (i: number, patch: Partial<ParsedRow>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const dropRow = (i: number) => setRows((rs) => rs.filter((_, j) => j !== i));
  const save = async () => {
    const ok = rows.filter(valid);
    if (!accountId) { push("Buat atau pilih rekening dulu.", { tone: "error" }); return; }
    const res = await fetch("/api/transactions/import", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transactions: ok.map((r) => ({ account_id: accountId, date: r.date, description: r.description, amount: r.amount, type: r.type })) }) });
    const j = (await res.json()) as { saved?: number; skipped?: number; error?: string };
    if (!res.ok) { push(j.error ?? "Gagal menyimpan.", { tone: "error", ms: 4500 }); return; }
    push(`${j.saved} transaksi tersimpan, ${j.skipped} duplikat dilewati.`, { ms: 4500 }); setRows([]); setTick((t) => t + 1);
  };
  const bad = rows.filter((r) => !valid(r)).length;
  return (
    <div className="space-y-6">
      <div className="page-head"><div><h1>Keuangan</h1><p className="page-sub">Impor mutasi, atur anggaran, dan pantau pengeluaranmu.</p></div><MonthSwitcher month={month} onChange={setMonth} /></div>
      <MonthSummary month={month} refreshKey={tick} />
      <div className="seg" role="group" aria-label="Bagian keuangan">
        {TABS.map(([k, l]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}
      </div>

      {tab === "tx" && <TxList accounts={accounts} refreshKey={tick} />}

      {tab === "budget" && (
        <div className="space-y-6">
          <BudgetPanel month={month} refreshKey={tick} />
          <GoalsPanel />
          <RecurringPanel accounts={accounts} onApplied={() => setTick((t) => t + 1)} />
        </div>)}

      {tab === "import" && (
        <div className="space-y-6">
          <AccountsPanel accounts={accounts} activeId={accountId} onActive={setAccountId} onChanged={() => { void load(); setTick((t) => t + 1); }} />
          <section className="card">
            <h2 className="card-title flex items-center gap-2"><IconUpload />Impor mutasi (CSV atau PDF)</h2>
            <p className="card-sub">File dibaca di browser dan tidak diunggah. Nomor rekening disamarkan sebelum dikirim. <a className="link-more" href="/contoh-mutasi.csv" download>Unduh contoh CSV</a></p>
            {accounts.length > 1 && <label className="field mt-3" style={{ maxWidth: 280 }}><span>Masuk ke rekening</span><select value={accountId} onChange={(e) => setAccountId(e.target.value)}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
            <input type="file" accept=".csv,.pdf" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} aria-label="Pilih file mutasi" className="mt-3" />
            {rows.length > 0 && (
              <div className="mt-4 overflow-x-auto">
                <p className="mb-2 text-sm">{rows.length} baris, {bad} perlu diperbaiki (merah, tidak disimpan sampai valid). Hapus baris yang tidak perlu dengan tombol ✕.</p>
                <table className="w-full text-sm"><thead><tr className="text-left"><th>Tanggal</th><th>Keterangan</th><th>Nominal</th><th>Tipe</th><th /></tr></thead>
                  <tbody>{rows.map((r, i) => (
                    <tr key={i} style={!valid(r) ? { background: "rgba(220,38,38,.15)" } : undefined}>
                      <td><input value={r.date ?? ""} onChange={(e) => edit(i, { date: e.target.value || null })} placeholder="YYYY-MM-DD" aria-label="Tanggal" className="w-32" /></td>
                      <td><input value={r.description} onChange={(e) => edit(i, { description: e.target.value })} aria-label="Keterangan" className="w-full" /></td>
                      <td><input type="number" value={r.amount ?? ""} onChange={(e) => edit(i, { amount: e.target.value ? Number(e.target.value) : null })} aria-label="Nominal" className="w-32" /></td>
                      <td><select value={r.type ?? ""} onChange={(e) => edit(i, { type: (e.target.value || null) as ParsedRow["type"] })} aria-label="Tipe"><option value="">?</option><option value="in">Masuk</option><option value="out">Keluar</option></select></td>
                      <td><button className="row-menu-btn" aria-label={`Hapus baris ${i + 1}`} onClick={() => dropRow(i)}>✕</button></td>
                    </tr>))}</tbody></table>
                <div className="mt-3 flex gap-2"><button onClick={() => void save()} disabled={rows.filter(valid).length === 0} className="btn-primary">Simpan {rows.filter(valid).length} transaksi</button><button className="btn-ghost" onClick={() => setRows([])}>Batalkan</button></div>
              </div>)}
          </section>
        </div>)}
    </div>
  );
}
