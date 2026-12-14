"use client";
import { useEffect, useMemo, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { ACCOUNT_KINDS } from "@/lib/categories";
import { useToast } from "@/components/toast";
import { ConfirmDialog, Field, Modal } from "@/components/dialogs";
import { RowMenu } from "@/components/row-menu";
import { IconCheck, IconEdit, IconTrash, IconWallet } from "@/components/icons";

export interface AccountRow { id: string; name: string; kind: string }
interface Form { id?: string; name: string; kind: string }

export function AccountsPanel({ accounts, activeId, onActive, onChanged }: { accounts: AccountRow[]; activeId: string; onActive: (id: string) => void; onChanged: () => void }) {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const { push } = useToast();
  const [form, setForm] = useState<Form | null>(null);
  const [delFor, setDelFor] = useState<{ acc: AccountRow; n: number } | null>(null);
  useEffect(() => { if (!accounts.length) setForm(null); }, [accounts.length]);

  const save = async () => {
    if (!form || !form.name.trim()) { push("Isi nama rekening.", { tone: "error" }); return; }
    const { data: u } = await sb.auth.getUser();
    if (!u.user) { push("Masuk dulu untuk menyimpan data.", { tone: "error" }); return; }
    const row = { name: form.name.trim(), kind: form.kind };
    const { error } = form.id ? await sb.from("accounts").update(row).eq("id", form.id) : await sb.from("accounts").insert({ ...row, user_id: u.user.id });
    if (error) { push(form.id ? "Gagal menyimpan perubahan." : "Gagal membuat rekening.", { tone: "error" }); return; }
    push(form.id ? "Rekening diperbarui." : "Rekening dibuat."); setForm(null); onChanged();
  };
  const askDelete = async (acc: AccountRow) => {
    const { count } = await sb.from("transactions").select("id", { count: "exact", head: true }).eq("account_id", acc.id);
    setDelFor({ acc, n: count ?? 0 });
  };
  const doDelete = async () => {
    if (!delFor) return;
    const { acc } = delFor; setDelFor(null);
    const { error } = await sb.from("accounts").delete().eq("id", acc.id);
    if (error) { push("Gagal menghapus rekening.", { tone: "error" }); return; }
    push(`Rekening ${acc.name} dihapus.`); onChanged();
    window.dispatchEvent(new Event("ll:data"));
  };
  return (
    <section className="card">
      <div className="panel-head">
        <div><h2 className="card-title">Rekening / dompet</h2><p className="card-sub">Rekening bank, e-wallet, atau tunai. Rekening aktif dipakai saat impor mutasi.</p></div>
        <button className="btn-sm" data-primary={accounts.length === 0 ? "true" : undefined} onClick={() => setForm({ name: "", kind: "bca" })}>+ Tambah</button>
      </div>
      {accounts.length === 0 ? <p className="empty-card mt-3">Belum ada rekening. Buat satu untuk mulai mengimpor atau mencatat transaksi.</p> : (
        <div className="mt-2">{accounts.map((a) => (
          <div key={a.id} className="list-row">
            <span className="row-icon"><IconWallet /></span>
            <div className="min-w-0 flex-1"><p className="list-title">{a.name}</p><p className="list-meta"><span className="pill-kind">{a.kind.toUpperCase()}</span>{a.id === activeId && <span className="meta-chip ml-2" style={{ color: "var(--accent)" }}><IconCheck size={12} />Aktif</span>}</p></div>
            <RowMenu label={`Aksi rekening ${a.name}`} items={[
              ...(a.id !== activeId ? [{ label: "Jadikan aktif", icon: <IconCheck size={15} />, onClick: () => onActive(a.id) }] : []),
              { label: "Ubah", icon: <IconEdit />, onClick: () => setForm({ id: a.id, name: a.name, kind: a.kind }) },
              { label: "Hapus", icon: <IconTrash />, danger: true, separatorBefore: true, onClick: () => void askDelete(a) },
            ]} />
          </div>))}</div>)}
      {form && (
        <Modal title={form.id ? "Ubah rekening" : "Tambah rekening"} onClose={() => setForm(null)}>
          <div className="grid gap-3">
            <Field label="Nama rekening"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") void save(); }} placeholder="Mis. BCA Utama" /></Field>
            <Field label="Jenis"><select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{ACCOUNT_KINDS.map((k) => <option key={k} value={k}>{k.toUpperCase()}</option>)}</select></Field>
          </div>
          <div className="modal-actions"><button className="btn-ghost" onClick={() => setForm(null)}>Batal</button><button className="btn-primary" onClick={() => void save()}>Simpan</button></div>
        </Modal>)}
      {delFor && <ConfirmDialog danger title="Hapus rekening ini?" confirmLabel="Hapus permanen"
        text={delFor.n > 0 ? `Rekening “${delFor.acc.name}” beserta ${delFor.n} transaksi dan aturan berulang di dalamnya akan dihapus permanen dan tidak bisa diurungkan.` : `Rekening “${delFor.acc.name}” akan dihapus. Aturan berulang yang memakainya ikut terhapus.`}
        onConfirm={() => void doDelete()} onCancel={() => setDelFor(null)} />}
    </section>
  );
}
