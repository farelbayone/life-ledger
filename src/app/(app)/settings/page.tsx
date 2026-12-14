"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useToast } from "@/components/toast";
import { ConfirmDialog } from "@/components/dialogs";
import { createBrowserSupabase } from "@/lib/supabase-browser";

const TABLES = ["accounts", "transactions", "category_rules", "budgets", "recurring_rules", "tasks", "activities"];
function download(name: string, text: string, type: string) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export default function SettingsPage() {
  const sb = createBrowserSupabase();
  const [msg, setMsg] = useState("");
  const [confirm, setConfirm] = useState("");
  const [asking, setAsking] = useState(false);
  const { push } = useToast();
  useEffect(() => { if (msg) { push(msg, { tone: /gagal/i.test(msg) ? "error" : "success" }); setMsg(""); } }, [msg, push]);
  const exportJson = async () => {
    const out: Record<string, unknown[]> = {};
    for (const t of TABLES) out[t] = (await sb.from(t).select("*")).data ?? [];
    download("lifeledger-data.json", JSON.stringify(out, null, 2), "application/json"); setMsg("Data diekspor (JSON).");
  };
  const exportCsv = async () => {
    const { data } = await sb.from("transactions").select("tx_date,description,amount,type,category").order("tx_date");
    const rows = (data ?? []) as Record<string, unknown>[];
    download("transaksi.csv", ["tanggal,keterangan,nominal,tipe,kategori", ...rows.map((r) => [r.tx_date, r.description, r.amount, r.type, r.category].map(esc).join(","))].join("\n"), "text/csv"); setMsg("Transaksi diekspor (CSV).");
  };
  const signOut = async () => { await sb.auth.signOut(); window.location.href = "/"; };
  const del = async () => {
    const { error } = await sb.rpc("delete_my_account");
    if (error) { setMsg("Gagal menghapus akun. Pastikan migrasi 0002 sudah dijalankan."); return; }
    await sb.auth.signOut(); window.location.href = "/";
  };
  const box = { background: "var(--surface)", borderColor: "var(--border)" };
  return (
    <div className="space-y-6">
      <div className="page-head"><div><h1>Pengaturan</h1><p className="page-sub">Kelola data, privasi, dan akunmu.</p></div></div>
      <section className="rounded-xl border p-4" style={box}><h2 className="card-title">Ekspor data pribadi</h2><p className="card-sub">Unduh salinan datamu kapan saja.</p>
        <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => void exportJson()} className="rounded border px-3 py-1" style={{ borderColor: "var(--border)" }}>Semua data (JSON)</button><button onClick={() => void exportCsv()} className="rounded border px-3 py-1" style={{ borderColor: "var(--border)" }}>Transaksi (CSV)</button></div></section>
      <section className="rounded-xl border p-4" style={box}><h2 className="card-title">Privasi & sesi</h2><p className="card-sub"><Link href="/privacy" className="link-more">Baca bagaimana datamu ditangani</Link></p><button onClick={() => void signOut()} className="mt-3 rounded border px-3 py-1" style={{ borderColor: "var(--border)" }}>Keluar</button></section>
      <section className="rounded-xl border p-4 danger-zone" style={box}><h2 className="card-title" style={{ color: "var(--neg)" }}>Hapus akun dan semua data</h2><p className="card-sub">Tindakan ini permanen. Ketik HAPUS untuk mengonfirmasi.</p>
        <input value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Konfirmasi" className="mt-3" placeholder="HAPUS" />
        <button disabled={confirm !== "HAPUS"} onClick={() => setAsking(true)} className="btn-danger ml-2 disabled:opacity-40">Hapus permanen</button></section>
      {asking && <ConfirmDialog danger title="Yakin hapus akun?" text="Semua transaksi, tugas, dan aktivitasmu akan dihapus permanen dan tidak bisa dikembalikan." confirmLabel="Ya, hapus semuanya" onConfirm={() => { setAsking(false); void del(); }} onCancel={() => setAsking(false)} />}
    </div>
  );
}
