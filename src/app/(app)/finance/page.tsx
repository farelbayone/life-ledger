"use client";
import { useCallback, useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { parsePdfLines, parseStatementCsv, type ParsedRow } from "@/lib/parser";
import { useToast } from "@/components/toast";
import { IconUpload } from "@/components/icons";
import { BudgetPanel, MonthSummary, RecurringPanel, TxList, type Acc } from "@/components/finance-parts";

const KINDS = ["bca", "mandiri", "bri", "bni", "ewallet", "cash"];
const box = { background: "var(--surface)", borderColor: "var(--border)" };
const line = { borderColor: "var(--border)" };
const valid = (r: ParsedRow) => Boolean(r.date) && (r.amount ?? 0) > 0 && r.type !== null && r.description.length > 0;

export default function FinancePage() {
  const sb = createBrowserSupabase();
  const [accounts, setAccounts] = useState<Acc[]>([]);
  const [accountId, setAccountId] = useState("");
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [msg, setMsg] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState("bca");
  const [tick, setTick] = useState(0);
  const { push } = useToast();
  useEffect(() => { if (msg) { push(msg, { tone: /gagal|harus|dulu|tidak dapat/i.test(msg) ? "error" : "success", ms: 4500 }); setMsg(""); } }, [msg, push]);
  const load = useCallback(async () => {
    const a = await sb.from("accounts").select("id,name").order("created_at");
    setAccounts((a.data as Acc[] | null) ?? []);
    setAccountId((cur) => cur || (a.data?.[0]?.id as string | undefined) || "");
  }, [sb]);
  useEffect(() => { void load(); }, [load]);
  const addAccount = async () => {
    if (!name.trim()) return;
    const { data: u } = await sb.auth.getUser();
    if (!u.user) { setMsg("Masuk dulu untuk menyimpan data."); return; }
    const { error } = await sb.from("accounts").insert({ name: name.trim(), kind, user_id: u.user.id });
    setMsg(error ? "Gagal membuat rekening." : "Rekening dibuat."); setName(""); void load();
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const n = f.name.toLowerCase();
    try {
      if (n.endsWith(".csv")) setRows(parseStatementCsv(await f.text()));
      else if (n.endsWith(".pdf")) { const { extractPdfLines } = await import("@/lib/pdf"); setRows(parsePdfLines(await extractPdfLines(f))); }
      else { setMsg("Format harus CSV atau PDF."); return; }
      setMsg("");
    } catch { setMsg("File tidak dapat dibaca. Coba CSV, atau periksa file PDF-nya."); }
  };
  const edit = (i: number, patch: Partial<ParsedRow>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const save = async () => {
    const ok = rows.filter(valid);
    if (!accountId) { setMsg("Buat atau pilih rekening dulu."); return; }
    const res = await fetch("/api/transactions/import", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transactions: ok.map((r) => ({ account_id: accountId, date: r.date, description: r.description, amount: r.amount, type: r.type })) }) });
    const j = (await res.json()) as { saved?: number; skipped?: number; error?: string };
    if (!res.ok) { setMsg(j.error ?? "Gagal menyimpan."); return; }
    setMsg(`${j.saved} transaksi tersimpan, ${j.skipped} duplikat dilewati.`); setRows([]); setTick((t) => t + 1);
  };
  const bad = rows.filter((r) => !valid(r)).length;
  return (
    <div className="space-y-6">
      <div className="page-head"><div><h1>Keuangan</h1><p className="page-sub">Impor mutasi, atur anggaran, dan pantau pengeluaran bulan ini.</p></div></div>
      <MonthSummary refreshKey={tick} />
      <section className="rounded-xl border p-4" style={box}>
        <h2 className="card-title">Rekening / dompet</h2><p className="card-sub">Tambahkan rekening bank, e-wallet, atau tunai.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama rekening" aria-label="Nama rekening" className="rounded border bg-transparent px-2 py-1" style={line} />
          <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Jenis" className="rounded border bg-transparent px-2 py-1" style={line}>{KINDS.map((k) => <option key={k} value={k}>{k.toUpperCase()}</option>)}</select>
          <button onClick={() => void addAccount()} className="rounded px-3 py-1 text-white" style={{ background: "var(--accent)" }}>Tambah</button>
        </div>
        {accounts.length > 0 && <select value={accountId} onChange={(e) => setAccountId(e.target.value)} aria-label="Rekening aktif" className="mt-3 rounded border bg-transparent px-2 py-1" style={line}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>}
      </section>
      <section className="rounded-xl border p-4" style={box}>
        <h2 className="card-title flex items-center gap-2"><IconUpload />Impor mutasi (CSV atau PDF)</h2>
        <p className="card-sub">File dibaca di browser dan tidak diunggah. Nomor rekening disamarkan sebelum dikirim. <a className="link-more" href="/contoh-mutasi.csv" download>Unduh contoh CSV</a></p>
        <input type="file" accept=".csv,.pdf" onChange={(e) => void onFile(e.target.files?.[0])} aria-label="Pilih file mutasi" className="mt-2" />
        {rows.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <p className="mb-2 text-sm">{rows.length} baris, {bad} perlu diperbaiki (merah, tidak disimpan sampai valid).</p>
            <table className="w-full text-sm"><thead><tr className="text-left"><th>Tanggal</th><th>Keterangan</th><th>Nominal</th><th>Tipe</th></tr></thead>
              <tbody>{rows.map((r, i) => (
                <tr key={i} style={!valid(r) ? { background: "rgba(220,38,38,.15)" } : undefined}>
                  <td><input value={r.date ?? ""} onChange={(e) => edit(i, { date: e.target.value || null })} placeholder="YYYY-MM-DD" aria-label="Tanggal" className="w-28 bg-transparent" /></td>
                  <td><input value={r.description} onChange={(e) => edit(i, { description: e.target.value })} aria-label="Keterangan" className="w-full bg-transparent" /></td>
                  <td><input type="number" value={r.amount ?? ""} onChange={(e) => edit(i, { amount: e.target.value ? Number(e.target.value) : null })} aria-label="Nominal" className="w-28 bg-transparent" /></td>
                  <td><select value={r.type ?? ""} onChange={(e) => edit(i, { type: (e.target.value || null) as ParsedRow["type"] })} aria-label="Tipe" className="bg-transparent"><option value="">?</option><option value="in">Masuk</option><option value="out">Keluar</option></select></td>
                </tr>))}</tbody></table>
            <button onClick={() => void save()} className="btn-primary mt-3">Simpan {rows.filter(valid).length} transaksi</button>
          </div>)}
      </section>
      <BudgetPanel refreshKey={tick} />
      <RecurringPanel accounts={accounts} onApplied={() => setTick((t) => t + 1)} />
      <TxList accounts={accounts} refreshKey={tick} />
    </div>
  );
}
