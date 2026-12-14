"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { useToast } from "@/components/toast";
import { useDataRefresh } from "@/components/use-data-refresh";
import { Field, Modal } from "@/components/dialogs";
import { RowMenu } from "@/components/row-menu";
import { IconBook, IconEdit, IconPen, IconRun, IconTrash, IconTv } from "@/components/icons";
import { formatPace, paceMinPerKm } from "@/lib/pace";
import { streakDays, toJakartaISODate } from "@/lib/format";

interface Act { id: string; user_id: string; kind: string; title: string | null; distance_km: number | null; duration_min: number | null; pages: number | null; note: string | null; activity_date: string }
const KINDS = [
  { k: "run", label: "Lari/Jalan", Icon: IconRun, tone: "accent" },
  { k: "read", label: "Membaca", Icon: IconBook, tone: "info" },
  { k: "watch", label: "Menonton", Icon: IconTv, tone: "warn" },
  { k: "note", label: "Catatan", Icon: IconPen, tone: "pos" },
] as const;
const EMPTY = { title: "", km: "", min: "", pages: "", note: "" };
const STEP = 15;
interface ActForm { title: string; km: string; min: string; pages: string; note: string; date: string }

export default function ActivityPage() {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const { push } = useToast();
  const [items, setItems] = useState<Act[]>([]);
  const [loading, setLoading] = useState(true);
  const [kind, setKind] = useState<string>("run");
  const [f, setF] = useState(EMPTY);
  const [fk, setFk] = useState("");
  const [shownN, setShownN] = useState(STEP);
  const [editing, setEditing] = useState<Act | null>(null);
  const [af, setAf] = useState<ActForm | null>(null);
  const load = useCallback(async () => {
    const { data } = await sb.from("activities").select("id,user_id,kind,title,distance_km,duration_min,pages,note,activity_date").order("activity_date", { ascending: false }).order("created_at", { ascending: false }).limit(200);
    setItems((data as Act[] | null) ?? []); setLoading(false);
  }, [sb]);
  useEffect(() => { void load(); }, [load]);
  const reload = useCallback(() => void load(), [load]);
  useDataRefresh(reload);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const livePace = kind === "run" ? formatPace(paceMinPerKm(Number(f.km), Number(f.min))) : null;
  const add = async () => {
    const { data: u } = await sb.auth.getUser();
    if (!u.user) { push("Masuk dulu untuk menyimpan aktivitas.", { tone: "error" }); return; }
    const { error } = await sb.from("activities").insert({
      user_id: u.user.id, kind, title: f.title || null, distance_km: f.km ? Number(f.km) : null,
      duration_min: f.min ? Number(f.min) : null, pages: f.pages ? Number(f.pages) : null, note: f.note || null, activity_date: toJakartaISODate(new Date()),
    });
    if (error) { push("Gagal menyimpan aktivitas.", { tone: "error" }); return; }
    push("Aktivitas tersimpan."); setF(EMPTY); void load();
  };

  const openEdit = (a: Act) => { setEditing(a); setAf({ title: a.title ?? "", km: a.distance_km?.toString() ?? "", min: a.duration_min?.toString() ?? "", pages: a.pages?.toString() ?? "", note: a.note ?? "", date: a.activity_date }); };
  const closeEdit = () => { setEditing(null); setAf(null); };
  const patch = (k: keyof ActForm, v: string) => setAf((p) => (p ? { ...p, [k]: v } : p));
  const saveEdit = async () => {
    if (!editing || !af) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(af.date)) { push("Isi tanggal dengan benar.", { tone: "error" }); return; }
    const before = { title: editing.title, distance_km: editing.distance_km, duration_min: editing.duration_min, pages: editing.pages, note: editing.note, activity_date: editing.activity_date };
    const { error } = await sb.from("activities").update({ title: af.title.trim() || null, distance_km: af.km ? Number(af.km) : null, duration_min: af.min ? Number(af.min) : null, pages: af.pages ? Number(af.pages) : null, note: af.note.trim() || null, activity_date: af.date }).eq("id", editing.id);
    if (error) { push("Gagal menyimpan perubahan.", { tone: "error" }); return; }
    const id = editing.id; closeEdit();
    push("Aktivitas diperbarui.", { action: { label: "Urungkan", run: () => void (async () => { await sb.from("activities").update(before).eq("id", id); void load(); })() } });
    void load();
  };
  const remove = async (a: Act) => {
    const { error } = await sb.from("activities").delete().eq("id", a.id);
    if (error) { push("Gagal menghapus aktivitas.", { tone: "error" }); return; }
    push("Aktivitas dihapus.", { action: { label: "Urungkan", run: () => void (async () => { await sb.from("activities").insert(a); void load(); })() } });
    void load();
  };

  const days = new Map<string, number>();
  items.forEach((i) => days.set(i.activity_date, (days.get(i.activity_date) ?? 0) + 1));
  const since = toJakartaISODate(new Date(Date.now() - 29 * 864e5));
  const recent = items.filter((i) => i.activity_date >= since);
  const list = fk ? items.filter((i) => i.kind === fk) : items;
  const km = recent.reduce((s, i) => s + Number(i.distance_km ?? 0), 0);
  const stats = [
    { label: "Aktivitas 30 hari", value: String(recent.length) },
    { label: "Hari aktif", value: String(new Set(recent.map((i) => i.activity_date)).size) },
    { label: "Total jarak lari", value: `${km.toFixed(1)} km` },
    { label: "Streak", value: `${streakDays(days.keys(), toJakartaISODate(new Date()))} hari` },
  ];
  const meta = (a: Act) => [
    a.distance_km && a.duration_min ? `${a.distance_km} km · ${formatPace(paceMinPerKm(a.distance_km, a.duration_min))}` : a.duration_min ? `${a.duration_min} mnt` : null,
    a.pages ? `${a.pages} hlm` : null,
  ].filter(Boolean).join(" · ");

  return (
    <div className="space-y-6">
      <div className="page-head"><div><h1>Aktivitas</h1><p className="page-sub">Catat lari, bacaan, tontonan, dan catatan harian.</p></div></div>

      <section className="stat-grid" aria-label="Ringkasan aktivitas">
        {stats.map((s) => <div key={s.label} className="card"><p className="stat-label">{s.label}</p><p className="stat-value" style={{ marginBottom: 0 }}>{s.value}</p></div>)}
      </section>

      <section className="card">
        <div className="seg" role="group" aria-label="Jenis aktivitas">
          {KINDS.map(({ k, label, Icon }) => <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k}><Icon />{label}</button>)}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {kind !== "note" && <input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder={kind === "run" ? "Rute (opsional)" : "Judul"} aria-label="Judul" className="min-w-[160px] flex-1" />}
          {kind === "run" && <input type="number" value={f.km} onChange={(e) => set("km", e.target.value)} placeholder="Jarak (km)" aria-label="Jarak km" className="w-32" />}
          {kind !== "note" && <input type="number" value={f.min} onChange={(e) => set("min", e.target.value)} placeholder="Durasi (menit)" aria-label="Durasi menit" className="w-36" />}
          {kind === "read" && <input type="number" value={f.pages} onChange={(e) => set("pages", e.target.value)} placeholder="Halaman" aria-label="Halaman" className="w-28" />}
          <input value={f.note} onChange={(e) => set("note", e.target.value)} placeholder="Catatan singkat" aria-label="Catatan" className="min-w-[160px] flex-1" />
          <button onClick={() => void add()} className="btn-primary">Simpan</button>
        </div>
        {livePace && <p className="card-sub mt-3">Pace: <strong style={{ color: "var(--text)" }}>{livePace}</strong></p>}
      </section>

      <section className="card">
        <h2 className="card-title">30 hari terakhir</h2>
        <div className="heat mt-3" aria-label="Heatmap aktivitas">
          {Array.from({ length: 30 }, (_, i) => { const d = toJakartaISODate(new Date(Date.now() - (29 - i) * 864e5)); const n = days.get(d) ?? 0;
            return <div key={d} title={`${d}: ${n} aktivitas`} className="heat-cell" data-l={n === 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : 3} />; })}
        </div>
        <div className="heat-legend"><span>Sedikit</span><span className="heat-cell" data-l="0" /><span className="heat-cell" data-l="1" /><span className="heat-cell" data-l="2" /><span className="heat-cell" data-l="3" /><span>Banyak</span></div>
      </section>

      <section className="card">
        <div className="panel-head">
          <h2 className="card-title">Riwayat</h2>
          <div className="seg" role="group" aria-label="Filter jenis">
            <button onClick={() => { setFk(""); setShownN(STEP); }} aria-pressed={fk === ""}>Semua</button>
            {KINDS.map(({ k, label }) => <button key={k} onClick={() => { setFk(k); setShownN(STEP); }} aria-pressed={fk === k}>{label.split("/")[0]}</button>)}
          </div>
        </div>
        {loading ? <div className="skeleton mt-3 h-32" aria-label="Memuat" /> : list.length === 0 ? <p className="empty-card mt-3">{items.length === 0 ? "Belum ada aktivitas. Catat lari, bacaan, atau tontonan pertamamu di atas." : "Tidak ada aktivitas untuk jenis ini."}</p> : (
          <>
            <div className="mt-2">{list.slice(0, shownN).map((a) => {
              const K = KINDS.find((x) => x.k === a.kind) ?? KINDS[3];
              const m = meta(a);
              return (
                <div key={a.id} className="list-row">
                  <span className="row-icon" data-tone={K.tone}><K.Icon /></span>
                  <div className="min-w-0 flex-1"><p className="list-title">{a.title || K.label}</p><p className="list-meta">{new Date(`${a.activity_date}T12:00:00+07:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" })}{m && ` · ${m}`}{a.note && ` · ${a.note}`}</p></div>
                  <RowMenu label={`Aksi ${a.title || K.label}`} items={[
                    { label: "Ubah", icon: <IconEdit />, onClick: () => openEdit(a) },
                    { label: "Hapus", icon: <IconTrash />, danger: true, separatorBefore: true, onClick: () => void remove(a) },
                  ]} />
                </div>);
            })}</div>
            {list.length > shownN && <div className="mt-3 text-center"><button className="btn-sm" onClick={() => setShownN(shownN + STEP)}>Tampilkan lebih banyak ({list.length - shownN})</button></div>}
          </>)}
      </section>

      {editing && af && (
        <Modal title={`Ubah ${(KINDS.find((x) => x.k === editing.kind) ?? KINDS[3]).label.toLowerCase()}`} onClose={closeEdit}>
          <div className="field-grid">
            {editing.kind !== "note" && <Field label="Judul" wide><input value={af.title} onChange={(e) => patch("title", e.target.value)} /></Field>}
            <Field label="Tanggal" wide={editing.kind === "note"}><input type="date" value={af.date} onChange={(e) => patch("date", e.target.value)} /></Field>
            {editing.kind === "run" && <Field label="Jarak (km)"><input type="number" min={0} step="0.01" value={af.km} onChange={(e) => patch("km", e.target.value)} /></Field>}
            {editing.kind !== "note" && <Field label="Durasi (menit)"><input type="number" min={0} value={af.min} onChange={(e) => patch("min", e.target.value)} /></Field>}
            {editing.kind === "read" && <Field label="Halaman"><input type="number" min={0} value={af.pages} onChange={(e) => patch("pages", e.target.value)} /></Field>}
            <Field label="Catatan" wide><textarea value={af.note} onChange={(e) => patch("note", e.target.value)} /></Field>
          </div>
          <div className="modal-actions"><button className="btn-ghost" onClick={closeEdit}>Batal</button><button className="btn-primary" onClick={() => void saveEdit()}>Simpan</button></div>
        </Modal>)}
    </div>
  );
}
