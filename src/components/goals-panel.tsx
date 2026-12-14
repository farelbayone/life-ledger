"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { formatRupiah, toJakartaISODate } from "@/lib/format";
import { perMonthNeeded } from "@/lib/insights";
import { useToast } from "@/components/toast";
import { Field, Modal } from "@/components/dialogs";
import { RowMenu } from "@/components/row-menu";
import { IconEdit, IconSaveIn, IconTarget, IconTrash } from "@/components/icons";

interface Goal { id: string; user_id: string; name: string; target_amount: number; saved_amount: number; deadline: string | null }
interface Form { id?: string; name: string; target: string; saved: string; deadline: string }

const fmtDate = (d: string) => new Date(`${d}T12:00:00+07:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
export function GoalsPanel() {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const { push } = useToast();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [missing, setMissing] = useState(false);
  const [form, setForm] = useState<Form | null>(null);
  const [dep, setDep] = useState<{ goal: Goal; amount: string } | null>(null);
  const today = toJakartaISODate(new Date());
  const load = useCallback(async () => {
    const { data, error } = await sb.from("goals").select("*").order("created_at");
    if (error) { setMissing(true); return; }
    setMissing(false); setGoals((data as Goal[] | null) ?? []);
  }, [sb]);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!form) return;
    const target = Number(form.target); const saved = Number(form.saved || 0);
    if (!form.name.trim() || !target || target <= 0 || saved < 0) { push("Isi nama dan target (nominal harus positif).", { tone: "error" }); return; }
    const { data: u } = await sb.auth.getUser();
    if (!u.user) { push("Masuk dulu untuk menyimpan.", { tone: "error" }); return; }
    const row = { name: form.name.trim(), target_amount: target, saved_amount: saved, deadline: form.deadline || null };
    const { error } = form.id ? await sb.from("goals").update(row).eq("id", form.id) : await sb.from("goals").insert({ ...row, user_id: u.user.id });
    if (error) { push("Gagal menyimpan target.", { tone: "error" }); return; }
    push(form.id ? "Target diperbarui." : "Target dibuat."); setForm(null); void load();
  };
  const deposit = async () => {
    if (!dep) return;
    const amt = Number(dep.amount);
    if (!amt || amt <= 0) { push("Isi jumlah setoran.", { tone: "error" }); return; }
    const before = Number(dep.goal.saved_amount);
    const { error } = await sb.from("goals").update({ saved_amount: before + amt }).eq("id", dep.goal.id);
    if (error) { push("Gagal menyimpan setoran.", { tone: "error" }); return; }
    const id = dep.goal.id; setDep(null);
    push(`Setoran ${formatRupiah(amt)} ditambahkan.`, { action: { label: "Urungkan", run: () => void (async () => { await sb.from("goals").update({ saved_amount: before }).eq("id", id); void load(); })() } });
    void load();
  };
  const del = async (g: Goal) => {
    const { error } = await sb.from("goals").delete().eq("id", g.id);
    if (error) { push("Gagal menghapus target.", { tone: "error" }); return; }
    push(`Target ${g.name} dihapus.`, { action: { label: "Urungkan", run: () => void (async () => { await sb.from("goals").insert(g); void load(); })() } });
    void load();
  };
  const set = (k: keyof Form, v: string) => setForm((p) => (p ? { ...p, [k]: v } : p));
  return (
    <section className="card">
      <div className="panel-head">
        <div><h2 className="card-title">Target tabungan</h2><p className="card-sub">Pantau progres dana darurat, liburan, atau barang impian.</p></div>
        {!missing && <button className="btn-sm" onClick={() => setForm({ name: "", target: "", saved: "", deadline: "" })}>+ Tambah</button>}
      </div>
      {missing ? <p className="empty-card mt-3">Fitur ini butuh migrasi <code>0003_goals.sql</code>. Jalankan di SQL Editor Supabase, lalu muat ulang.</p>
        : goals.length === 0 ? <p className="empty-card mt-3">Belum ada target. Buat satu, mis. “Dana darurat” Rp 10.000.000.</p> : (
          <ul className="mt-3 grid list-none gap-4 p-0">{goals.map((g) => {
            const target = Number(g.target_amount); const saved = Number(g.saved_amount);
            const pct = Math.min(100, Math.round((saved / target) * 100)); const done = saved >= target;
            const need = g.deadline ? perMonthNeeded(target - saved, g.deadline, today) : null;
            const late = !done && g.deadline !== null && g.deadline < today;
            return (
              <li key={g.id} className="flex items-start gap-3 text-sm">
                <span className="row-icon" data-tone={done ? "pos" : "accent"}><IconTarget /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2"><span className="truncate font-semibold">{g.name}{done && <span className="chip" style={{ background: "color-mix(in srgb,var(--pos) 16%,transparent)", color: "var(--pos)" }}>Tercapai</span>}</span><span className="text-xs" style={{ color: "var(--muted)" }}>{pct}%</span></div>
                  <div className="progress mt-1"><div style={{ width: `${pct}%`, background: done ? "var(--pos)" : "var(--accent)" }} /></div>
                  <p className="list-meta mt-1">{formatRupiah(saved)} / {formatRupiah(target)}{g.deadline ? ` · tenggat ${fmtDate(g.deadline)}` : ""}{need !== null ? ` · ±${formatRupiah(Math.ceil(need))}/bulan` : ""}{late ? " · lewat tenggat" : ""}</p>
                </div>
                <RowMenu label={`Aksi target ${g.name}`} items={[
                  { label: "Tambah setoran", icon: <IconSaveIn />, onClick: () => setDep({ goal: g, amount: "" }) },
                  { label: "Ubah", icon: <IconEdit />, onClick: () => setForm({ id: g.id, name: g.name, target: String(target), saved: String(saved), deadline: g.deadline ?? "" }) },
                  { label: "Hapus", icon: <IconTrash />, danger: true, separatorBefore: true, onClick: () => void del(g) },
                ]} />
              </li>);
          })}</ul>)}
      {form && (
        <Modal title={form.id ? "Ubah target" : "Tambah target tabungan"} onClose={() => setForm(null)}>
          <div className="field-grid">
            <Field label="Nama target" wide><input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Mis. Dana darurat" /></Field>
            <Field label="Target (Rp)"><input type="number" min={1} value={form.target} onChange={(e) => set("target", e.target.value)} /></Field>
            <Field label="Sudah terkumpul (Rp)"><input type="number" min={0} value={form.saved} onChange={(e) => set("saved", e.target.value)} placeholder="0" /></Field>
            <Field label="Tenggat (opsional)" wide><input type="date" value={form.deadline} onChange={(e) => set("deadline", e.target.value)} /></Field>
          </div>
          <div className="modal-actions"><button className="btn-ghost" onClick={() => setForm(null)}>Batal</button><button className="btn-primary" onClick={() => void save()}>Simpan</button></div>
        </Modal>)}
      {dep && (
        <Modal title="Tambah setoran" onClose={() => setDep(null)}>
          <p className="modal-text" style={{ marginBottom: 10 }}>{dep.goal.name}</p>
          <Field label="Jumlah (Rp)"><input type="number" min={1} value={dep.amount} onChange={(e) => setDep({ ...dep, amount: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") void deposit(); }} /></Field>
          <div className="modal-actions"><button className="btn-ghost" onClick={() => setDep(null)}>Batal</button><button className="btn-primary" onClick={() => void deposit()}>Simpan</button></div>
        </Modal>)}
    </section>
  );
}
