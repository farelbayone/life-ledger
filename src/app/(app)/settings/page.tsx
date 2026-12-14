"use client";
import Link from "next/link";
import { useState } from "react";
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
      <h1 className="text-2xl font-bold">Pengaturan akun</h1>
      {msg && <p role="status" className="rounded border p-3 text-sm" style={box}>{msg}</p>}
      <section className="rounded-xl border p-4" style={box}><h2 className="font-semibold">Ekspor data pribadi</h2>
        <div className="mt-2 flex gap-2"><button onClick={() => void exportJson()} className="rounded border px-3 py-1" style={{ borderColor: "var(--border)" }}>Semua data (JSON)</button><button onClick={() => void exportCsv()} className="rounded border px-3 py-1" style={{ borderColor: "var(--border)" }}>Transaksi (CSV)</button></div></section>
      <section className="rounded-xl border p-4" style={box}><h2 className="font-semibold">Privasi</h2><p className="text-sm"><Link href="/privacy" className="underline">Baca bagaimana datamu ditangani</Link></p><button onClick={() => void signOut()} className="mt-2 rounded border px-3 py-1" style={{ borderColor: "var(--border)" }}>Keluar</button></section>
      <section className="rounded-xl border p-4" style={{ ...box, borderColor: "#dc2626" }}><h2 className="font-semibold">Hapus akun dan semua data</h2><p className="text-sm">Tindakan ini permanen. Ketik HAPUS untuk mengonfirmasi.</p>
        <input value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Konfirmasi" className="mt-2 rounded border bg-transparent px-2 py-1" style={{ borderColor: "var(--border)" }} />
        <button disabled={confirm !== "HAPUS"} onClick={() => void del()} className="ml-2 rounded bg-red-600 px-3 py-1 text-white disabled:opacity-40">Hapus permanen</button></section>
    </div>
  );
}
