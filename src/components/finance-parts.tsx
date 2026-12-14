"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { CATEGORIES } from "@/lib/categories";
import { budgetStatus } from "@/lib/insights";
import { currentMonthStart, formatRupiah, monthLabel, shiftMonth, toJakartaISODate } from "@/lib/format";
import { redactSensitive } from "@/lib/parser";
import { useToast } from "@/components/toast";
import { useDataRefresh } from "@/components/use-data-refresh";
import { Field, Modal } from "@/components/dialogs";
import { RowMenu } from "@/components/row-menu";
import { IconChevron, IconDownLeft, IconEdit, IconPlay, IconScale, IconTrash, IconUpRight } from "@/components/icons";

const panel = { background: "var(--surface)", borderColor: "var(--border)" };
const PAGE = 20;
export interface Acc { id: string; name: string }
interface Tx { id: string; user_id: string; account_id: string; tx_date: string; description: string; amount: number; type: string; category: string }

/* ───────── Pemilih bulan ───────── */
export function MonthSwitcher({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return (
    <div className="month-nav" role="group" aria-label="Pilih bulan">
      <button type="button" aria-label="Bulan sebelumnya" onClick={() => onChange(shiftMonth(month, -1))}><IconChevron /></button>
      <span>{monthLabel(month)}</span>
      <button type="button" aria-label="Bulan berikutnya" disabled={month >= currentMonthStart()} onClick={() => onChange(shiftMonth(month, 1))}><IconChevron flip /></button>
    </div>
  );
}

/* ───────── Anggaran ───────── */
interface BudgetRow { category: string; limit_amount: number }
export function BudgetPanel({ month, refreshKey }: { month: string; refreshKey: number }) {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const [budgets, setBudgets] = useState<BudgetRow[]>([]);
  const [spent, setSpent] = useState<Record<string, number>>({});
  const [form, setForm] = useState<{ category: string; limit: string; isEdit: boolean } | null>(null);
  const { push } = useToast();
  const load = useCallback(async () => {
    const [b, t] = await Promise.all([
      sb.from("budgets").select("category,limit_amount").eq("month", month),
      sb.from("transactions").select("category,amount").eq("type", "out").gte("tx_date", month).lt("tx_date", shiftMonth(month, 1)),
    ]);
    setBudgets((b.data as BudgetRow[] | null) ?? []);
    const s: Record<string, number> = {};
    for (const x of t.data ?? []) s[x.category as string] = (s[x.category as string] ?? 0) + Number(x.amount);
    setSpent(s);
  }, [sb, month]);
  useEffect(() => { void load(); }, [load, refreshKey]);
  const reload = useCallback(() => void load(), [load]);
  useDataRefresh(reload);

  const upsert = async (category: string, limit: number) => {
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return "Masuk dulu untuk menyimpan.";
    const { error } = await sb.from("budgets").upsert({ user_id: u.user.id, category, month, limit_amount: limit }, { onConflict: "user_id,category,month" });
    return error ? "Gagal menyimpan anggaran." : null;
  };
  const openAdd = () => setForm({ category: CATEGORIES.find((c) => !budgets.some((b) => b.category === c)) ?? CATEGORIES[0], limit: "", isEdit: false });
  const save = async () => {
    if (!form) return;
    const n = Number(form.limit);
    if (!n || n <= 0) { push("Isi batas anggaran.", { tone: "error" }); return; }
    const err = await upsert(form.category, n);
    if (err) { push(err, { tone: "error" }); return; }
    push(form.isEdit ? "Anggaran diperbarui." : "Anggaran disimpan."); setForm(null); void load();
  };
  const del = async (category: string, limit: number) => {
    const { error } = await sb.from("budgets").delete().eq("category", category).eq("month", month);
    if (error) { push("Gagal menghapus anggaran.", { tone: "error" }); return; }
    push(`Anggaran ${category} dihapus.`, { action: { label: "Urungkan", run: () => void (async () => { await upsert(category, limit); void load(); })() } });
    void load();
  };
  const copyPrev = async () => {
    const { data: prev } = await sb.from("budgets").select("category,limit_amount").eq("month", shiftMonth(month, -1));
    if (!prev?.length) { push("Bulan lalu belum punya anggaran.", { tone: "error" }); return; }
    const { data: u } = await sb.auth.getUser();
    if (!u.user) { push("Masuk dulu untuk menyimpan.", { tone: "error" }); return; }
    const { error } = await sb.from("budgets").upsert(prev.map((p) => ({ user_id: u.user.id, category: p.category as string, month, limit_amount: Number(p.limit_amount) })), { onConflict: "user_id,category,month" });
    push(error ? "Gagal menyalin anggaran." : `${prev.length} anggaran disalin dari bulan lalu.`, error ? { tone: "error" } : undefined); void load();
  };
  const color = { ok: "var(--pos)", warn: "var(--warn)", over: "var(--neg)" };
  return (
    <section className="card">
      <div className="panel-head">
        <div><h2 className="card-title">Anggaran</h2><p className="card-sub">Batas pengeluaran per kategori untuk {monthLabel(month)}.</p></div>
        <button className="btn-sm" onClick={openAdd}>+ Tambah</button>
      </div>
      {budgets.length === 0 ? (
        <div className="empty-card mt-3">Belum ada anggaran bulan ini.<div className="mt-2"><button className="btn-sm" onClick={() => void copyPrev()}>Salin dari bulan lalu</button></div></div>
      ) : (
        <ul className="mt-3 grid list-none gap-4 p-0">{budgets.map((b) => {
          const lim = Number(b.limit_amount); const s = spent[b.category] ?? 0; const st = budgetStatus(s, lim); const pct = Math.min(100, Math.round((s / lim) * 100));
          return (
            <li key={b.category} className="text-sm">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 font-semibold">{b.category}</span>
                <span className="text-xs" style={{ color: "var(--muted)" }}>{formatRupiah(s)} / {formatRupiah(lim)}</span>
                <RowMenu label={`Aksi anggaran ${b.category}`} items={[
                  { label: "Ubah batas", icon: <IconEdit />, onClick: () => setForm({ category: b.category, limit: String(lim), isEdit: true }) },
                  { label: "Hapus", icon: <IconTrash />, danger: true, separatorBefore: true, onClick: () => void del(b.category, lim) },
                ]} />
              </div>
              <div className="progress mt-1"><div style={{ width: `${pct}%`, background: color[st] }} /></div>
              {st !== "ok" && <p className="mt-1 text-xs" style={{ color: color[st] }}>{st === "over" ? "Anggaran terlampaui (100%+)." : "Hati-hati, sudah mencapai 80%."}</p>}
            </li>);
        })}</ul>)}
      {form && (
        <Modal title={form.isEdit ? "Ubah anggaran" : "Tambah anggaran"} onClose={() => setForm(null)}>
          <div className="form-stack grid gap-3">
            <Field label="Kategori"><select value={form.category} disabled={form.isEdit} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Batas bulanan (Rp)"><input type="number" min={1} value={form.limit} onChange={(e) => setForm({ ...form, limit: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") void save(); }} placeholder="Mis. 1500000" /></Field>
          </div>
          <div className="modal-actions"><button className="btn-ghost" onClick={() => setForm(null)}>Batal</button><button className="btn-primary" onClick={() => void save()}>Simpan</button></div>
        </Modal>)}
    </section>
  );
}

/* ───────── Transaksi berulang ───────── */
interface RuleRow { id: string; user_id: string; description: string; amount: number; type: string; category: string; day_of_month: number; account_id: string }
interface RuleForm { id?: string; description: string; amount: string; type: string; day: string; category: string; account_id: string }
export function RecurringPanel({ accounts, onApplied }: { accounts: Acc[]; onApplied: () => void }) {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const [rules, setRules] = useState<RuleRow[]>([]);
  const [form, setForm] = useState<RuleForm | null>(null);
  const { push } = useToast();
  const load = useCallback(async () => { const { data } = await sb.from("recurring_rules").select("*").order("created_at"); setRules((data as RuleRow[] | null) ?? []); }, [sb]);
  useEffect(() => { void load(); }, [load]);
  const accName = (id: string) => accounts.find((a) => a.id === id)?.name;
  const openAdd = () => {
    if (!accounts[0]) { push("Buat rekening dulu di tab Rekening & Impor.", { tone: "error" }); return; }
    setForm({ description: "", amount: "", type: "out", day: "1", category: "Tagihan", account_id: accounts[0].id });
  };
  const save = async () => {
    if (!form) return;
    const amount = Number(form.amount); const day = Math.round(Number(form.day));
    if (!form.description.trim() || !amount || amount <= 0 || day < 1 || day > 28) { push("Lengkapi form (tanggal 1-28).", { tone: "error" }); return; }
    const { data: u } = await sb.auth.getUser();
    if (!u.user) { push("Masuk dulu untuk menyimpan.", { tone: "error" }); return; }
    const row = { description: form.description.trim(), amount, type: form.type, category: form.category, day_of_month: day, account_id: form.account_id };
    const { error } = form.id ? await sb.from("recurring_rules").update(row).eq("id", form.id) : await sb.from("recurring_rules").insert({ ...row, user_id: u.user.id });
    if (error) { push("Gagal menyimpan (sudah menjalankan migrasi 0002?).", { tone: "error" }); return; }
    push(form.id ? "Aturan diperbarui." : "Aturan berulang disimpan."); setForm(null); void load();
  };
  const del = async (r: RuleRow) => {
    const { error } = await sb.from("recurring_rules").delete().eq("id", r.id);
    if (error) { push("Gagal menghapus.", { tone: "error" }); return; }
    push("Aturan dihapus.", { action: { label: "Urungkan", run: () => void (async () => { await sb.from("recurring_rules").insert(r); void load(); })() } });
    void load();
  };
  const apply = async () => {
    const ym = toJakartaISODate(new Date()).slice(0, 7);
    const transactions = rules.map((r) => ({ account_id: r.account_id, date: `${ym}-${String(r.day_of_month).padStart(2, "0")}`, description: r.description, amount: Number(r.amount), type: r.type, category: r.category }));
    if (!transactions.length) return;
    const res = await fetch("/api/transactions/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ transactions }) });
    const j = (await res.json()) as { saved?: number; skipped?: number; error?: string };
    if (res.ok) push(`${j.saved} transaksi berulang dibuat, ${j.skipped} sudah ada.`); else push(j.error ?? "Gagal.", { tone: "error" });
    onApplied();
  };
  const set = (k: keyof RuleForm, v: string) => setForm((p) => (p ? { ...p, [k]: v } : p));
  return (
    <section className="card">
      <div className="panel-head">
        <div><h2 className="card-title">Transaksi berulang</h2><p className="card-sub">Gaji, langganan, atau tagihan yang terjadi tiap bulan.</p></div>
        <div className="flex gap-2">
          {rules.length > 0 && <button className="btn-sm" onClick={() => void apply()}><IconPlay />Terapkan bulan ini</button>}
          <button className="btn-sm" onClick={openAdd}>+ Tambah</button>
        </div>
      </div>
      {rules.length === 0 ? <p className="empty-card mt-3">Belum ada. Tambahkan tagihan atau gaji yang terjadi tiap bulan.</p> : (
        <div className="mt-2">{rules.map((r) => (
          <div key={r.id} className="list-row">
            <span className="row-icon" data-tone={r.type === "in" ? "pos" : "neg"}>{r.type === "in" ? <IconDownLeft /> : <IconUpRight />}</span>
            <div className="min-w-0 flex-1"><p className="list-title">{r.description}</p><p className="list-meta">Tiap tanggal {r.day_of_month} · {r.category}{accounts.length > 1 && accName(r.account_id) ? ` · ${accName(r.account_id)}` : ""}</p></div>
            <span className={r.type === "in" ? "amt-pos" : "amt-neg"}>{formatRupiah(Number(r.amount))}</span>
            <RowMenu label={`Aksi ${r.description}`} items={[
              { label: "Ubah", icon: <IconEdit />, onClick: () => setForm({ id: r.id, description: r.description, amount: String(r.amount), type: r.type, day: String(r.day_of_month), category: r.category, account_id: r.account_id }) },
              { label: "Hapus", icon: <IconTrash />, danger: true, separatorBefore: true, onClick: () => void del(r) },
            ]} />
          </div>))}</div>)}
      {form && (
        <Modal title={form.id ? "Ubah transaksi berulang" : "Tambah transaksi berulang"} onClose={() => setForm(null)}>
          <div className="field-grid">
            <Field label="Keterangan" wide><input value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Mis. Netflix" /></Field>
            <Field label="Nominal (Rp)"><input type="number" min={1} value={form.amount} onChange={(e) => set("amount", e.target.value)} /></Field>
            <Field label="Tanggal tiap bulan"><input type="number" min={1} max={28} value={form.day} onChange={(e) => set("day", e.target.value)} /></Field>
            <Field label="Tipe"><select value={form.type} onChange={(e) => set("type", e.target.value)}><option value="out">Keluar</option><option value="in">Masuk</option></select></Field>
            <Field label="Kategori"><select value={form.category} onChange={(e) => set("category", e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            {accounts.length > 1 && <Field label="Rekening" wide><select value={form.account_id} onChange={(e) => set("account_id", e.target.value)}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>}
          </div>
          <div className="modal-actions"><button className="btn-ghost" onClick={() => setForm(null)}>Batal</button><button className="btn-primary" onClick={() => void save()}>Simpan</button></div>
        </Modal>)}
    </section>
  );
}

/* ───────── Riwayat transaksi ───────── */
interface TxForm { date: string; description: string; amount: string; type: string; category: string; account_id: string; rule: boolean }
const EMPTY_FL = { q: "", cat: "", type: "", acc: "", from: "", to: "" };
const ruleKeyword = (description: string) => description.toLowerCase().split(/\s+/).find((w) => w.length >= 3 && !/\d/.test(w));

export function TxList({ accounts, refreshKey }: { accounts: Acc[]; refreshKey: number }) {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const [rows, setRows] = useState<Tx[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [fl, setFl] = useState(EMPTY_FL);
  const [moreFilters, setMoreFilters] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Tx | null>(null);
  const [ef, setEf] = useState<TxForm | null>(null);
  const { push } = useToast();
  const [loading, setLoading] = useState(true);
  const setF = (k: keyof typeof fl, v: string) => { setFl((p) => ({ ...p, [k]: v })); setPage(0); };
  const show = (text: string, undo?: () => void) => push(text, undo ? { action: { label: "Urungkan", run: undo } } : undefined);
  const accName = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);
  const active = Object.values(fl).filter(Boolean).length;
  const load = useCallback(async () => {
    setLoading(true);
    let qy = sb.from("transactions").select("*", { count: "exact" }).order("tx_date", { ascending: false }).order("created_at", { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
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
  const reload = useCallback(() => void load(), [load]);
  useDataRefresh(reload);

  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const stopSelecting = () => { setSelecting(false); setSel(new Set()); };
  const openEdit = (t: Tx) => { setEditing(t); setEf({ date: t.tx_date, description: t.description, amount: String(t.amount), type: t.type, category: t.category, account_id: t.account_id, rule: false }); };
  const patch = (k: keyof TxForm, v: string | boolean) => setEf((p) => (p ? { ...p, [k]: v } : p));
  const saveEdit = async () => {
    if (!editing || !ef) return;
    const amount = Number(ef.amount); const description = redactSensitive(ef.description.trim());
    if (!description || !amount || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(ef.date)) { push("Lengkapi tanggal, keterangan, dan nominal.", { tone: "error" }); return; }
    const before = { tx_date: editing.tx_date, description: editing.description, amount: editing.amount, type: editing.type, category: editing.category, account_id: editing.account_id };
    const { error } = await sb.from("transactions").update({ tx_date: ef.date, description, amount, type: ef.type, category: ef.category, account_id: ef.account_id }).eq("id", editing.id);
    if (error) { push("Gagal menyimpan perubahan.", { tone: "error" }); return; }
    let note = "Transaksi diperbarui.";
    if (ef.rule && ef.category !== editing.category) {
      const kw = ruleKeyword(description);
      if (kw) { await sb.from("category_rules").upsert({ user_id: editing.user_id, keyword: kw, category: ef.category }, { onConflict: "user_id,keyword" }); note = `Diperbarui. Aturan baru: "${kw}" → ${ef.category}`; }
    }
    const id = editing.id; setEditing(null); setEf(null);
    show(note, () => void (async () => { await sb.from("transactions").update(before).eq("id", id); void load(); })());
    void load();
  };
  const removeOne = async (t: Tx) => {
    const { error } = await sb.from("transactions").delete().eq("id", t.id);
    if (error) { push("Gagal menghapus transaksi.", { tone: "error" }); return; }
    show("Transaksi dihapus.", () => void (async () => { await sb.from("transactions").insert(t); void load(); })());
    void load();
  };
  const batchCat = async (category: string) => { if (!category || !sel.size) return; await sb.from("transactions").update({ category }).in("id", [...sel]); show(`${sel.size} transaksi diubah.`); void load(); };
  const batchDel = async () => {
    const gone = rows.filter((r) => sel.has(r.id));
    if (!gone.length) return;
    await sb.from("transactions").delete().in("id", gone.map((g) => g.id));
    show(`${gone.length} transaksi dihapus.`, () => void (async () => { await sb.from("transactions").insert(gone); void load(); })());
    stopSelecting(); void load();
  };
  const pages = Math.max(1, Math.ceil(total / PAGE));
  return (
    <section className="card">
      <div className="panel-head">
        <h2 className="card-title">Riwayat transaksi <span className="count-pill" style={{ marginLeft: 6 }}>{total}</span></h2>
        {rows.length > 0 && <button className="btn-sm" onClick={() => (selecting ? stopSelecting() : setSelecting(true))}>{selecting ? "Selesai" : "Pilih"}</button>}
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <input value={fl.q} onChange={(e) => setF("q", e.target.value)} placeholder="Cari transaksi…" aria-label="Cari transaksi" className="min-w-[160px] flex-1" />
        <select value={fl.cat} onChange={(e) => setF("cat", e.target.value)} aria-label="Kategori"><option value="">Semua kategori</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <select value={fl.type} onChange={(e) => setF("type", e.target.value)} aria-label="Tipe"><option value="">Masuk & keluar</option><option value="in">Masuk</option><option value="out">Keluar</option></select>
        <button className="btn-sm" aria-expanded={moreFilters} onClick={() => setMoreFilters(!moreFilters)}>{moreFilters ? "Sembunyikan" : "Filter lain"}</button>
        {active > 0 && <button className="btn-sm" onClick={() => { setFl(EMPTY_FL); setPage(0); }}>Reset ({active})</button>}
        {moreFilters && <>
          <select value={fl.acc} onChange={(e) => setF("acc", e.target.value)} aria-label="Rekening"><option value="">Semua rekening</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          <input type="date" value={fl.from} onChange={(e) => setF("from", e.target.value)} aria-label="Dari tanggal" />
          <input type="date" value={fl.to} onChange={(e) => setF("to", e.target.value)} aria-label="Sampai tanggal" />
        </>}
      </div>
      {selecting && (
        <div className="sel-bar">
          <b>{sel.size} dipilih</b>
          <button className="btn-sm" onClick={() => setSel(sel.size === rows.length ? new Set() : new Set(rows.map((r) => r.id)))}>{sel.size === rows.length ? "Batal pilih semua" : "Pilih semua"}</button>
          {sel.size > 0 && <>
            <select onChange={(e) => void batchCat(e.target.value)} value="" aria-label="Ubah kategori massal"><option value="">Ubah kategori…</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
            <button className="btn-sm" onClick={() => void batchDel()} style={{ color: "var(--neg)" }}><IconTrash />Hapus</button>
          </>}
        </div>)}
      {loading ? <div className="skeleton h-40" aria-label="Memuat" /> : rows.length === 0 ? <p className="empty-card">{active > 0 ? "Tidak ada transaksi yang cocok dengan filter." : "Belum ada transaksi. Impor mutasi di tab Rekening & Impor atau pakai tombol + untuk mencatat."}</p> : (
        <ul className="m-0 list-none overflow-hidden rounded-2xl border p-0" style={panel}>{rows.map((t) => (
          <li key={t.id} className="tx-row" style={{ flexWrap: "nowrap" }}>
            {selecting && <input type="checkbox" checked={sel.has(t.id)} onChange={() => toggle(t.id)} aria-label={`Pilih ${t.description}`} />}
            <span className="row-icon" data-tone={t.type === "in" ? "pos" : "neg"}>{t.type === "in" ? <IconDownLeft /> : <IconUpRight />}</span>
            <span className="tx-main"><span className="list-title block">{t.description}</span><span className="list-meta">{new Date(`${t.tx_date}T12:00:00+07:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" })} · {t.category}{accounts.length > 1 && accName.get(t.account_id) ? ` · ${accName.get(t.account_id)}` : ""}</span></span>
            <strong className={t.type === "in" ? "amt-pos" : "amt-neg"} style={{ whiteSpace: "nowrap" }}>{t.type === "in" ? "+" : "-"}{formatRupiah(Number(t.amount))}</strong>
            <RowMenu label={`Aksi ${t.description}`} items={[
              { label: "Ubah", icon: <IconEdit />, onClick: () => openEdit(t) },
              { label: "Hapus", icon: <IconTrash />, danger: true, separatorBefore: true, onClick: () => void removeOne(t) },
            ]} />
          </li>))}</ul>)}
      {total > PAGE && <div className="mt-3 flex items-center justify-center gap-3 text-sm"><button disabled={page === 0} onClick={() => setPage(page - 1)} className="btn-sm">Sebelumnya</button><span>{page + 1} / {pages}</span><button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} className="btn-sm">Berikutnya</button></div>}
      {editing && ef && (
        <Modal title="Ubah transaksi" onClose={() => { setEditing(null); setEf(null); }}>
          <div className="field-grid">
            <Field label="Keterangan" wide><input value={ef.description} onChange={(e) => patch("description", e.target.value)} /></Field>
            <Field label="Tanggal"><input type="date" value={ef.date} onChange={(e) => patch("date", e.target.value)} /></Field>
            <Field label="Nominal (Rp)"><input type="number" min={1} value={ef.amount} onChange={(e) => patch("amount", e.target.value)} /></Field>
            <Field label="Tipe"><select value={ef.type} onChange={(e) => patch("type", e.target.value)}><option value="out">Keluar</option><option value="in">Masuk</option></select></Field>
            <Field label="Kategori"><select value={ef.category} onChange={(e) => patch("category", e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            {accounts.length > 1 && <Field label="Rekening" wide><select value={ef.account_id} onChange={(e) => patch("account_id", e.target.value)}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>}
            {ef.category !== editing.category && <label className="check-line span2"><input type="checkbox" checked={ef.rule} onChange={(e) => patch("rule", e.target.checked)} />Terapkan juga ke transaksi serupa di masa depan</label>}
          </div>
          <div className="modal-actions"><button className="btn-ghost" onClick={() => { setEditing(null); setEf(null); }}>Batal</button><button className="btn-primary" onClick={() => void saveEdit()}>Simpan</button></div>
        </Modal>)}
    </section>
  );
}

/* ───────── Ringkasan bulan ───────── */
export function MonthSummary({ month, refreshKey }: { month: string; refreshKey: number }) {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const [v, setV] = useState<{ inc: number; out: number; n: number } | null>(null);
  const [nonce, setNonce] = useState(0);
  const bump = useCallback(() => setNonce((n) => n + 1), []);
  useDataRefresh(bump);
  useEffect(() => {
    setV(null);
    void (async () => {
      const { data } = await sb.from("transactions").select("amount,type").gte("tx_date", month).lt("tx_date", shiftMonth(month, 1));
      let inc = 0; let out = 0;
      for (const t of data ?? []) { if (t.type === "in") inc += Number(t.amount) || 0; else out += Number(t.amount) || 0; }
      setV({ inc, out, n: data?.length ?? 0 });
    })();
  }, [sb, month, refreshKey, nonce]);
  if (!v) return <div className="stat-grid">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-32" aria-label="Memuat" />)}</div>;
  const isNow = month === currentMonthStart();
  const when = isNow ? "bulan ini" : monthLabel(month);
  const net = v.inc - v.out;
  const items = [
    { label: "Pemasukan", value: formatRupiah(v.inc), tone: "pos", Icon: IconDownLeft, note: `${v.n} transaksi ${when}` },
    { label: "Pengeluaran", value: formatRupiah(v.out), tone: "neg", Icon: IconUpRight, note: v.inc > 0 ? `${Math.round((v.out / v.inc) * 100)}% dari pemasukan` : isNow ? "Bulan ini" : monthLabel(month) },
    { label: "Selisih", value: `${net < 0 ? "-" : ""}${formatRupiah(Math.abs(net))}`, tone: net < 0 ? "warn" : "accent", Icon: IconScale, note: net < 0 ? `Defisit ${when}` : `Surplus ${when}` },
  ];
  return <div className="stat-grid">{items.map(({ label, value, tone, Icon, note }) => <div key={label} className="card" data-tone={tone}><div className="stat-top"><p className="stat-label">{label}</p><span className="stat-icon"><Icon /></span></div><p className="stat-value">{value}</p><p className="stat-note">{note}</p></div>)}</div>;
}
