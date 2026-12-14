"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { CATEGORIES } from "@/lib/categories";
import { budgetStatus } from "@/lib/insights";
import { formatRupiah, toJakartaISODate } from "@/lib/format";
import { useToast } from "@/components/toast";
import { IconDownLeft, IconScale, IconUpRight } from "@/components/icons";

const line = { borderColor: "var(--border)" };
const panel = { background: "var(--surface)", borderColor: "var(--border)" };
const inp = "rounded border bg-transparent px-2 py-1";
const PAGE = 20;
export interface Acc { id: string; name: string }
interface Tx { id: string; user_id: string; tx_date: string; description: string; amount: number; type: string; category: string }

export function BudgetPanel({ refreshKey }: { refreshKey: number }) {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const month = toJakartaISODate(new Date()).slice(0, 8) + "01";
  const [budgets, setBudgets] = useState<{ category: string; limit_amount: number }[]>([]);
  const [spent, setSpent] = useState<Record<string, number>>({});
  const [cat, setCat] = useState<string>(CATEGORIES[0]);
  const [lim, setLim] = useState("");
  const [msg, setMsg] = useState("");
  const { push } = useToast();
  useEffect(() => { if (msg) { push(msg, { tone: /gagal|dulu|isi/i.test(msg) ? "error" : "success" }); setMsg(""); } }, [msg, push]);
  const load = useCallback(async () => {
    const [b, t] = await Promise.all([sb.from("budgets").select("category,limit_amount").eq("month", month), sb.from("transactions").select("category,amount").eq("type", "out").gte("tx_date", month)]);
    setBudgets((b.data as typeof budgets | null) ?? []);
    const s: Record<string, number> = {};
    for (const x of t.data ?? []) s[x.category as string] = (s[x.category as string] ?? 0) + Number(x.amount);
    setSpent(s);
  }, [sb, month]);
  useEffect(() => { void load(); }, [load, refreshKey]);
  const save = async () => {
    const { data: u } = await sb.auth.getUser();
    if (!u.user || !Number(lim)) { setMsg(u.user ? "Isi batas anggaran." : "Masuk dulu untuk menyimpan."); return; }
    const { error } = await sb.from("budgets").upsert({ user_id: u.user.id, category: cat, month, limit_amount: Number(lim) }, { onConflict: "user_id,category,month" });
    setMsg(error ? "Gagal menyimpan anggaran." : "Anggaran disimpan."); setLim(""); void load();
  };
  const color = { ok: "var(--pos)", warn: "var(--warn)", over: "var(--neg)" };
  return (
    <section className="rounded-xl border p-4" style={panel}>
      <h2 className="card-title">Anggaran bulan ini</h2><p className="card-sub">Bar berubah warna di 80% dan 100% dari batas.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Kategori" className={inp} style={line}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <input type="number" value={lim} onChange={(e) => setLim(e.target.value)} placeholder="Batas (Rp)" aria-label="Batas anggaran" className={`${inp} w-36`} style={line} />
        <button onClick={() => void save()} className="rounded px-3 py-1 text-white" style={{ background: "var(--accent)" }}>Simpan</button>
      </div>
      {budgets.length === 0 ? <p className="mt-3 text-sm" style={{ color: "var(--muted)" }}>Belum ada anggaran. Pilih kategori dan tentukan batas bulanannya.</p> : (
        <ul className="mt-3 space-y-3">{budgets.map((b) => { const s = spent[b.category] ?? 0; const st = budgetStatus(s, Number(b.limit_amount)); const pct = Math.min(100, Math.round((s / Number(b.limit_amount)) * 100));
          return <li key={b.category} className="text-sm"><div className="flex justify-between"><span>{b.category}</span><span>{formatRupiah(s)} / {formatRupiah(Number(b.limit_amount))}</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full" style={{ background: "var(--surface-soft)" }}><div className="h-2 rounded-full" style={{ width: `${pct}%`, background: color[st] }} /></div>
            {st !== "ok" && <p className="mt-1" style={{ color: color[st] }}>{st === "over" ? "Anggaran terlampaui (100%+)." : "Hati-hati, sudah mencapai 80%."}</p>}</li>; })}</ul>)}
    </section>
  );
}

export function RecurringPanel({ accounts, onApplied }: { accounts: Acc[]; onApplied: () => void }) {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const [rules, setRules] = useState<{ id: string; description: string; amount: number; type: string; category: string; day_of_month: number; account_id: string }[]>([]);
  const [f, setF] = useState({ description: "", amount: "", type: "out", day: "1", category: "Tagihan" });
  const [msg, setMsg] = useState("");
  const { push } = useToast();
  useEffect(() => { if (msg) { push(msg, { tone: /gagal|lengkapi|buat rekening/i.test(msg) ? "error" : "success" }); setMsg(""); } }, [msg, push]);
  const load = useCallback(async () => { const { data } = await sb.from("recurring_rules").select("*").order("created_at"); setRules((data as typeof rules | null) ?? []); }, [sb]);
  useEffect(() => { void load(); }, [load]);
  const add = async () => {
    const { data: u } = await sb.auth.getUser();
    if (!u.user || !accounts[0] || !f.description.trim() || !Number(f.amount)) { setMsg(accounts[0] ? "Lengkapi form dan pastikan sudah masuk." : "Buat rekening dulu."); return; }
    const { error } = await sb.from("recurring_rules").insert({ user_id: u.user.id, account_id: accounts[0].id, description: f.description.trim(), amount: Number(f.amount), type: f.type, category: f.category, day_of_month: Number(f.day) });
    setMsg(error ? "Gagal menyimpan (sudah menjalankan migrasi 0002?)." : "Aturan berulang disimpan."); setF({ ...f, description: "", amount: "" }); void load();
  };
  const apply = async () => {
    const ym = toJakartaISODate(new Date()).slice(0, 7);
    const transactions = rules.map((r) => ({ account_id: r.account_id, date: `${ym}-${String(r.day_of_month).padStart(2, "0")}`, description: r.description, amount: Number(r.amount), type: r.type, category: r.category }));
    if (!transactions.length) return;
    const res = await fetch("/api/transactions/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ transactions }) });
    const j = (await res.json()) as { saved?: number; skipped?: number; error?: string };
    setMsg(res.ok ? `${j.saved} transaksi berulang dibuat, ${j.skipped} sudah ada.` : j.error ?? "Gagal."); onApplied();
  };
  return (
    <section className="rounded-xl border p-4" style={panel}>
      <h2 className="card-title">Transaksi berulang</h2><p className="card-sub">Gaji, langganan, atau tagihan yang terjadi tiap bulan.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Mis. Netflix" aria-label="Keterangan" className={inp} style={line} />
        <input type="number" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="Nominal" aria-label="Nominal" className={`${inp} w-28`} style={line} />
        <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} aria-label="Tipe" className={inp} style={line}><option value="out">Keluar</option><option value="in">Masuk</option></select>
        <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} aria-label="Kategori" className={inp} style={line}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <input type="number" min={1} max={28} value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} aria-label="Tanggal tiap bulan" className={`${inp} w-16`} style={line} />
        <button onClick={() => void add()} className="rounded px-3 py-1 text-white" style={{ background: "var(--accent)" }}>Tambah</button>
      </div>
      {rules.length === 0 ? <p className="mt-3 text-sm" style={{ color: "var(--muted)" }}>Belum ada. Tambahkan tagihan atau gaji yang terjadi tiap bulan.</p> : (
        <><div className="mt-3">{rules.map((r) => <div key={r.id} className="list-row"><span className="row-icon" data-tone={r.type === "in" ? "pos" : "neg"}>{r.type === "in" ? <IconDownLeft /> : <IconUpRight />}</span><div className="min-w-0 flex-1"><p className="list-title">{r.description}</p><p className="list-meta">Tiap tanggal {r.day_of_month} · {r.category}</p></div><span className={r.type === "in" ? "amt-pos" : "amt-neg"}>{formatRupiah(Number(r.amount))}</span></div>)}</div>
        <button onClick={() => void apply()} className="mt-3 rounded border px-3 py-1 text-sm" style={line}>Terapkan untuk bulan ini</button></>)}
    </section>
  );
}

export function TxList({ accounts, refreshKey }: { accounts: Acc[]; refreshKey: number }) {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const [rows, setRows] = useState<Tx[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [fl, setFl] = useState({ q: "", cat: "", type: "", acc: "", from: "", to: "" });
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [applyRule, setApplyRule] = useState(true);
  const { push } = useToast();
  const [loading, setLoading] = useState(true);
  const setF = (k: keyof typeof fl, v: string) => { setFl((p) => ({ ...p, [k]: v })); setPage(0); };
  const show = (text: string, undo?: () => void) => push(text, undo ? { action: { label: "Urungkan", run: undo } } : undefined);
  const load = useCallback(async () => {
    setLoading(true);
    let qy = sb.from("transactions").select("*", { count: "exact" }).order("tx_date", { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
    if (fl.q) qy = qy.ilike("description", `%${fl.q}%`);
    if (fl.cat) qy = qy.eq("category", fl.cat);
    if (fl.type) qy = qy.eq("type", fl.type);
    if (fl.acc) qy = qy.eq("account_id", fl.acc);
    if (fl.from) qy = qy.gte("tx_date", fl.from);
    if (fl.to) qy = qy.lte("tx_date", fl.to);
    const { data, count } = await qy;
    setRows((data as Tx[] | null) ?? []); setTotal(count ?? 0); setSel(new Set()); setLoading(false);
  }, [sb, page, fl]);
  useEffect(() => { void load(); }, [load, refreshKey]);
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const changeCat = async (t: Tx, category: string) => {
    await sb.from("transactions").update({ category }).eq("id", t.id);
    if (applyRule) {
      const kw = t.description.toLowerCase().split(/\s+/).find((w) => w.length >= 3 && !/\d/.test(w));
      if (kw) await sb.from("category_rules").upsert({ user_id: t.user_id, keyword: kw, category }, { onConflict: "user_id,keyword" });
      show(kw ? `Aturan baru: "${kw}" → ${category}` : "Kategori diubah.");
    } else show("Kategori diubah.");
    void load();
  };
  const batchCat = async (category: string) => { if (!category || !sel.size) return; await sb.from("transactions").update({ category }).in("id", [...sel]); show(`${sel.size} transaksi diubah.`); void load(); };
  const batchDel = async () => {
    const gone = rows.filter((r) => sel.has(r.id));
    if (!gone.length) return;
    await sb.from("transactions").delete().in("id", gone.map((g) => g.id));
    show(`${gone.length} transaksi dihapus.`, () => void (async () => { await sb.from("transactions").insert(gone); void load(); })());
    void load();
  };
  const pages = Math.max(1, Math.ceil(total / PAGE));
  return (
    <section className="card">
      <h2 className="card-title mb-3">Riwayat transaksi <span className="count-pill" style={{ marginLeft: 6 }}>{total}</span></h2>
      <div className="mb-2 flex flex-wrap gap-2 text-sm">
        <input value={fl.q} onChange={(e) => setF("q", e.target.value)} placeholder="Cari…" aria-label="Cari transaksi" className={inp} style={line} />
        <select value={fl.cat} onChange={(e) => setF("cat", e.target.value)} aria-label="Kategori" className={inp} style={line}><option value="">Semua kategori</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <select value={fl.type} onChange={(e) => setF("type", e.target.value)} aria-label="Tipe" className={inp} style={line}><option value="">Masuk & keluar</option><option value="in">Masuk</option><option value="out">Keluar</option></select>
        <select value={fl.acc} onChange={(e) => setF("acc", e.target.value)} aria-label="Rekening" className={inp} style={line}><option value="">Semua rekening</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <input type="date" value={fl.from} onChange={(e) => setF("from", e.target.value)} aria-label="Dari tanggal" className={inp} style={line} />
        <input type="date" value={fl.to} onChange={(e) => setF("to", e.target.value)} aria-label="Sampai tanggal" className={inp} style={line} />
      </div>
      <label className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={applyRule} onChange={(e) => setApplyRule(e.target.checked)} /> Terapkan aturan ini untuk transaksi serupa di masa depan</label>
      {sel.size > 0 && <div className="mb-2 flex flex-wrap items-center gap-2 text-sm"><b>{sel.size} dipilih</b>
        <select onChange={(e) => void batchCat(e.target.value)} value="" aria-label="Ubah kategori massal" className={inp} style={line}><option value="">Ubah kategori…</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <button onClick={() => void batchDel()} className="rounded border px-3 py-1" style={line}>Hapus</button></div>}
      {loading ? <div className="skeleton h-40" aria-label="Memuat" /> : rows.length === 0 ? <p className="empty-card">Tidak ada transaksi. Impor mutasi di atas atau pakai tombol + untuk mencatat.</p> : (
        <ul className="m-0 list-none overflow-hidden rounded-2xl border p-0" style={panel}>{rows.map((t) => (
          <li key={t.id} className="tx-row">
            <input type="checkbox" checked={sel.has(t.id)} onChange={() => toggle(t.id)} aria-label={`Pilih ${t.description}`} />
            <span className="row-icon" data-tone={t.type === "in" ? "pos" : "neg"}>{t.type === "in" ? <IconDownLeft /> : <IconUpRight />}</span>
            <span className="min-w-0 flex-1"><span className="list-title block">{t.description}</span><span className="list-meta">{new Date(`${t.tx_date}T12:00:00+07:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" })}</span></span>
            <select value={t.category} onChange={(e) => void changeCat(t, e.target.value)} aria-label="Kategori transaksi" className={inp} style={line}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
            <strong className={t.type === "in" ? "amt-pos" : "amt-neg"}>{t.type === "in" ? "+" : "-"}{formatRupiah(Number(t.amount))}</strong></li>))}</ul>)}
      <div className="mt-2 flex items-center gap-2 text-sm"><button disabled={page === 0} onClick={() => setPage(page - 1)} className="rounded border px-2 py-1 disabled:opacity-40" style={line}>Sebelumnya</button><span>{page + 1} / {pages}</span><button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} className="rounded border px-2 py-1 disabled:opacity-40" style={line}>Berikutnya</button></div>
      
    </section>
  );
}

export function MonthSummary({ refreshKey }: { refreshKey: number }) {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const [v, setV] = useState<{ inc: number; out: number; n: number } | null>(null);
  useEffect(() => {
    const start = `${toJakartaISODate(new Date()).slice(0, 8)}01`;
    void (async () => {
      const { data } = await sb.from("transactions").select("amount,type").gte("tx_date", start);
      let inc = 0; let out = 0;
      for (const t of data ?? []) { if (t.type === "in") inc += Number(t.amount) || 0; else out += Number(t.amount) || 0; }
      setV({ inc, out, n: data?.length ?? 0 });
    })();
  }, [sb, refreshKey]);
  if (!v) return <div className="stat-grid">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-32" aria-label="Memuat" />)}</div>;
  const net = v.inc - v.out;
  const items = [
    { label: "Pemasukan", value: formatRupiah(v.inc), tone: "pos", Icon: IconDownLeft, note: `${v.n} transaksi bulan ini` },
    { label: "Pengeluaran", value: formatRupiah(v.out), tone: "neg", Icon: IconUpRight, note: v.inc > 0 ? `${Math.round((v.out / v.inc) * 100)}% dari pemasukan` : "Bulan ini" },
    { label: "Selisih", value: `${net < 0 ? "-" : ""}${formatRupiah(Math.abs(net))}`, tone: net < 0 ? "warn" : "accent", Icon: IconScale, note: net < 0 ? "Defisit bulan ini" : "Surplus bulan ini" },
  ];
  return <div className="stat-grid">{items.map(({ label, value, tone, Icon, note }) => <div key={label} className="card" data-tone={tone}><div className="stat-top"><p className="stat-label">{label}</p><span className="stat-icon"><Icon /></span></div><p className="stat-value">{value}</p><p className="stat-note">{note}</p></div>)}</div>;
}
