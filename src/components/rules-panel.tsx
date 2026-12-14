"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { CATEGORIES } from "@/lib/categories";
import { categorize } from "@/lib/categorize";
import { useToast } from "@/components/toast";
import { Field, Modal } from "@/components/dialogs";
import { RowMenu } from "@/components/row-menu";
import { IconEdit, IconTrash } from "@/components/icons";

interface Rule { id: string; user_id: string; keyword: string; category: string }
interface Form { id?: string; keyword: string; category: string }

export function CategoryRulesPanel() {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const { push } = useToast();
  const [rules, setRules] = useState<Rule[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const load = useCallback(async () => { const { data } = await sb.from("category_rules").select("*").order("created_at"); setRules((data as Rule[] | null) ?? []); }, [sb]);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!form) return;
    const keyword = form.keyword.trim().toLowerCase();
    if (keyword.length < 2) { push("Kata kunci minimal 2 huruf.", { tone: "error" }); return; }
    const { data: u } = await sb.auth.getUser();
    if (!u.user) { push("Masuk dulu untuk menyimpan.", { tone: "error" }); return; }
    const { error } = form.id
      ? await sb.from("category_rules").update({ keyword, category: form.category }).eq("id", form.id)
      : await sb.from("category_rules").upsert({ user_id: u.user.id, keyword, category: form.category }, { onConflict: "user_id,keyword" });
    if (error) { push("Gagal menyimpan. Kata kunci mungkin sudah dipakai.", { tone: "error" }); return; }
    push(form.id ? "Aturan diperbarui." : "Aturan disimpan."); setForm(null); void load();
  };
  const del = async (r: Rule) => {
    const { error } = await sb.from("category_rules").delete().eq("id", r.id);
    if (error) { push("Gagal menghapus aturan.", { tone: "error" }); return; }
    push("Aturan dihapus.", { action: { label: "Urungkan", run: () => void (async () => { await sb.from("category_rules").insert(r); void load(); })() } });
    void load();
  };
  const reapply = async () => {
    const { data } = await sb.from("transactions").select("id,description").eq("category", "Lainnya").limit(1000);
    const groups = new Map<string, string[]>();
    for (const t of data ?? []) { const c = categorize(t.description as string, rules); if (c !== "Lainnya") groups.set(c, [...(groups.get(c) ?? []), t.id as string]); }
    let n = 0;
    for (const [c, ids] of groups) { await sb.from("transactions").update({ category: c }).in("id", ids); n += ids.length; }
    window.dispatchEvent(new Event("ll:data"));
    if (!n) { push("Tidak ada transaksi “Lainnya” yang cocok dengan aturan."); return; }
    push(`${n} transaksi dikategorikan ulang.`, { action: { label: "Urungkan", run: () => void (async () => { for (const ids of groups.values()) await sb.from("transactions").update({ category: "Lainnya" }).in("id", ids); window.dispatchEvent(new Event("ll:data")); })() } });
  };
  return (
    <section className="card">
      <div className="panel-head">
        <div><h2 className="card-title">Aturan kategori otomatis</h2><p className="card-sub">Jika keterangan transaksi memuat kata kunci, kategorinya diisi otomatis saat impor.</p></div>
        <div className="flex gap-2">
          {rules.length > 0 && <button className="btn-sm" onClick={() => void reapply()}>Terapkan ke “Lainnya”</button>}
          <button className="btn-sm" onClick={() => setForm({ keyword: "", category: CATEGORIES[0] })}>+ Tambah</button>
        </div>
      </div>
      {rules.length === 0 ? <p className="empty-card mt-3">Belum ada aturan. Tambahkan mis. “kopi kenangan” → Makan & Kopi, atau ubah kategori transaksi dan centang opsi aturan.</p> : (
        <div className="mt-2">{rules.map((r) => (
          <div key={r.id} className="list-row">
            <div className="min-w-0 flex-1"><p className="list-title">{r.keyword}</p><p className="list-meta">→ {r.category}</p></div>
            <RowMenu label={`Aksi aturan ${r.keyword}`} items={[
              { label: "Ubah", icon: <IconEdit />, onClick: () => setForm({ id: r.id, keyword: r.keyword, category: r.category }) },
              { label: "Hapus", icon: <IconTrash />, danger: true, separatorBefore: true, onClick: () => void del(r) },
            ]} />
          </div>))}</div>)}
      {form && (
        <Modal title={form.id ? "Ubah aturan" : "Tambah aturan"} onClose={() => setForm(null)}>
          <div className="grid gap-3">
            <Field label="Kata kunci"><input value={form.keyword} onChange={(e) => setForm({ ...form, keyword: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") void save(); }} placeholder="Mis. kopi kenangan" /></Field>
            <Field label="Kategori"><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          </div>
          <div className="modal-actions"><button className="btn-ghost" onClick={() => setForm(null)}>Batal</button><button className="btn-primary" onClick={() => void save()}>Simpan</button></div>
        </Modal>)}
    </section>
  );
}
