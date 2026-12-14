"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { useToast } from "@/components/toast";
import { useDataRefresh } from "@/components/use-data-refresh";
import { Field, Modal } from "@/components/dialogs";
import { RowMenu, type MenuItem } from "@/components/row-menu";
import { IconCalendar, IconCheck, IconEdit, IconPlay, IconRepeat, IconTrash } from "@/components/icons";

type Status = "todo" | "in_progress" | "done";
interface Task { id: string; title: string; status: Status; due_at: string | null; priority: number; category: string; recurrence: string | null; notes: string | null }
const COLS: [Status, string][] = [["todo", "Akan dikerjakan"], ["in_progress", "Sedang dikerjakan"], ["done", "Selesai"]];
const NEXT: Record<Status, [Status, string][]> = { todo: [["in_progress", "Mulai"]], in_progress: [["done", "Selesai"], ["todo", "Tunda"]], done: [["todo", "Buka lagi"]] };
const CATS = ["Kerja/Magang", "Kuliah/Belajar", "Personal/Errand"];
const PRIO = ["", "Tinggi", "Sedang", "Rendah"];
const jak = (iso: string) => new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso); const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
interface TaskForm { title: string; due: string; priority: string; category: string; recurrence: string; notes: string }
const STATUS_ICON = { todo: <IconRepeat />, in_progress: <IconPlay />, done: <IconCheck size={15} /> };
const dayKey = (iso: string | number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(iso));

export default function TasksPage() {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const { push } = useToast();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [f, setF] = useState({ title: "", due: "", priority: "2", category: CATS[0], recurrence: "" });
  const [view, setView] = useState<"board" | "week">("board");
  const [filter, setFilter] = useState("");
  const [mobileCol, setMobileCol] = useState<Status>("todo");
  const [over, setOver] = useState<Status | null>(null);
  const [q, setQ] = useState("");
  const [showMore, setShowMore] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [tf, setTf] = useState<TaskForm | null>(null);

  const load = useCallback(async () => {
    const { data } = await sb.from("tasks").select("*").order("due_at", { nullsFirst: false });
    setTasks((data as Task[] | null) ?? []); setLoading(false);
  }, [sb]);
  useEffect(() => { void load(); }, [load]);
  const reload = useCallback(() => void load(), [load]);
  useDataRefresh(reload);

  const add = async () => {
    if (!f.title.trim()) { push("Tulis judul tugas dulu.", { tone: "error" }); return; }
    const { data: u } = await sb.auth.getUser();
    if (!u.user) { push("Masuk dulu untuk menyimpan tugas.", { tone: "error" }); return; }
    const { error } = await sb.from("tasks").insert({ user_id: u.user.id, title: f.title.trim(), due_at: f.due ? new Date(f.due).toISOString() : null, priority: Number(f.priority), category: f.category, recurrence: f.recurrence || null });
    if (error) { push("Gagal menambah tugas.", { tone: "error" }); return; }
    push("Tugas ditambahkan."); setF({ ...f, title: "", due: "" }); void load();
  };
  const move = async (t: Task, status: Status) => {
    if (t.status === status) return;
    await sb.from("tasks").update({ status }).eq("id", t.id);
    if (status === "done" && t.recurrence) {
      const step = t.recurrence === "weekly" ? 7 : 1;
      const base = t.due_at ? new Date(t.due_at) : new Date();
      const { data: u } = await sb.auth.getUser();
      if (u.user) await sb.from("tasks").insert({ user_id: u.user.id, title: t.title, priority: t.priority, category: t.category, recurrence: t.recurrence, due_at: new Date(base.getTime() + step * 864e5).toISOString() });
      push("Selesai. Tugas berulang berikutnya sudah dibuat.");
    } else if (status === "done") push("Tugas selesai.", { action: { label: "Urungkan", run: () => void move({ ...t, status: "done" }, t.status) } });
    void load();
  };
  const remove = async (t: Task) => {
    const { error } = await sb.from("tasks").delete().eq("id", t.id);
    if (error) { push("Gagal menghapus tugas.", { tone: "error" }); return; }
    push("Tugas dihapus.", { action: { label: "Urungkan", run: () => void (async () => { await sb.from("tasks").insert(t); void load(); })() } });
    void load();
  };
  const openEdit = (t: Task) => { setEditing(t); setTf({ title: t.title, due: toLocalInput(t.due_at), priority: String(t.priority), category: t.category, recurrence: t.recurrence ?? "", notes: t.notes ?? "" }); };
  const closeEdit = () => { setEditing(null); setTf(null); };
  const patch = (k: keyof TaskForm, v: string) => setTf((p) => (p ? { ...p, [k]: v } : p));
  const saveEdit = async () => {
    if (!editing || !tf) return;
    if (!tf.title.trim()) { push("Judul tugas tidak boleh kosong.", { tone: "error" }); return; }
    const before = { title: editing.title, due_at: editing.due_at, priority: editing.priority, category: editing.category, recurrence: editing.recurrence, notes: editing.notes };
    const { error } = await sb.from("tasks").update({ title: tf.title.trim(), due_at: tf.due ? new Date(tf.due).toISOString() : null, priority: Number(tf.priority), category: tf.category, recurrence: tf.recurrence || null, notes: tf.notes.trim() || null }).eq("id", editing.id);
    if (error) { push("Gagal menyimpan perubahan.", { tone: "error" }); return; }
    const id = editing.id; closeEdit();
    push("Tugas diperbarui.", { action: { label: "Urungkan", run: () => void (async () => { await sb.from("tasks").update(before).eq("id", id); void load(); })() } });
    void load();
  };
  const menuFor = (t: Task): MenuItem[] => [
    ...NEXT[t.status].map(([k, l]): MenuItem => ({ label: l, icon: STATUS_ICON[k], onClick: () => void move(t, k) })),
    { label: "Ubah", icon: <IconEdit />, onClick: () => openEdit(t) },
    { label: "Hapus", icon: <IconTrash />, danger: true, separatorBefore: true, onClick: () => void remove(t) },
  ];

  const needle = q.trim().toLowerCase();
  const shown = tasks.filter((t) => (!filter || t.status === filter) && (!needle || `${t.title} ${t.notes ?? ""}`.toLowerCase().includes(needle)));
  const count = (s: Status) => shown.filter((t) => t.status === s).length;
  const week = Array.from({ length: 7 }, (_, i) => dayKey(Date.now() + i * 864e5));
  const late = (t: Task) => t.status !== "done" && t.due_at !== null && new Date(t.due_at).getTime() < Date.now();

  return (
    <div>
      <div className="page-head"><div><h1>Tugas & jadwal</h1><p className="page-sub">Atur pekerjaan, tenggat, dan pengulangan dalam satu papan.</p></div></div>

      <div className="task-bar card">
        <div className="flex flex-wrap items-center gap-2">
          <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") void add(); }} placeholder="Tugas baru…" aria-label="Judul tugas" className="min-w-[180px] flex-1" />
          <button className="btn-sm" aria-expanded={showMore} onClick={() => setShowMore(!showMore)}>{showMore ? "Sembunyikan opsi" : "Opsi"}</button>
          <button onClick={() => void add()} className="btn-primary">Tambah</button>
        </div>
        {showMore && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input type="datetime-local" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} aria-label="Tenggat" />
            <select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })} aria-label="Prioritas">{[1, 2, 3].map((p) => <option key={p} value={p}>Prioritas {PRIO[p]}</option>)}</select>
            <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} aria-label="Kategori">{CATS.map((c) => <option key={c}>{c}</option>)}</select>
            <select value={f.recurrence} onChange={(e) => setF({ ...f, recurrence: e.target.value })} aria-label="Pengulangan"><option value="">Sekali</option><option value="daily">Harian</option><option value="weekly">Mingguan</option></select>
          </div>)}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="seg" role="group" aria-label="Tampilan">
          <button onClick={() => setView("board")} aria-pressed={view === "board"}>Papan</button>
          <button onClick={() => setView("week")} aria-pressed={view === "week"}>Jadwal 7 hari</button>
        </div>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter status"><option value="">Semua status</option>{COLS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari tugas…" aria-label="Cari tugas" className="min-w-[160px] flex-1 md:max-w-xs" />
      </div>

      {loading ? (
        <div className="mt-5 grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-56" aria-label="Memuat" />)}</div>
      ) : view === "board" ? (
        <>
          <div className="seg seg-full mt-5 md:hidden" role="group" aria-label="Pilih kolom">
            {COLS.map(([s, l]) => <button key={s} onClick={() => setMobileCol(s)} aria-pressed={mobileCol === s}>{l.split(" ")[0]} ({count(s)})</button>)}
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {COLS.map(([s, label]) => (
              <section key={s} onDragOver={(e) => { e.preventDefault(); setOver(s); }} onDragLeave={() => setOver(null)}
                onDrop={(e) => { setOver(null); const t = tasks.find((x) => x.id === e.dataTransfer.getData("text/plain")); if (t) void move(t, s); }}
                className={`card min-h-40 ${mobileCol === s ? "" : "hidden"} md:block ${over === s ? "drop-over" : ""}`}>
                <h2 className="col-head"><span className="col-dot" data-s={s} />{label}<span className="count-pill">{count(s)}</span></h2>
                {count(s) === 0 && <p className="empty-slot">{filter && filter !== s ? "Disaring." : "Kosong. Seret tugas ke sini."}</p>}
                <ul className="m-0 grid list-none gap-2 p-0">
                  {shown.filter((t) => t.status === s).map((t) => (
                    <li key={t.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)} className="task-card" data-done={t.status === "done"}>
                      <div className="task-main">
                        <button className="check" data-done={t.status === "done"} aria-label={t.status === "done" ? `Buka lagi ${t.title}` : `Selesaikan ${t.title}`} onClick={() => void move(t, t.status === "done" ? "todo" : "done")}><IconCheck /></button>
                        <div className="min-w-0 flex-1">
                          <p className="task-title">{t.title}</p>
                          <div className="task-meta">
                            <span className="chip" style={{ marginLeft: 0 }} data-p={t.priority}>{PRIO[t.priority]}</span>
                            <span className="meta-chip">{t.category}</span>
                            {t.recurrence && <span className="meta-chip">{t.recurrence === "weekly" ? "Mingguan" : "Harian"}</span>}
                            {t.due_at && <span className="meta-chip" data-late={late(t)}><IconCalendar />{late(t) ? "Terlambat · " : ""}{jak(t.due_at)}</span>}
                          </div>
                          {t.notes && <p className="task-note">{t.notes}</p>}
                        </div>
                        <RowMenu label={`Aksi ${t.title}`} items={menuFor(t)} />
                      </div>
                    </li>))}
                </ul>
              </section>))}
          </div>
        </>
      ) : (
        <div className="mt-5 grid gap-3">
          {week.map((d, i) => {
            const list = shown.filter((t) => t.due_at && dayKey(t.due_at) === d && t.status !== "done");
            return (
              <section key={d} className="card">
                <h2 className="card-title">{new Date(`${d}T12:00:00+07:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", timeZone: "Asia/Jakarta" })}{i === 0 && <span className="chip" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>Hari ini</span>}</h2>
                {list.length === 0 ? <p className="card-sub">Tidak ada jadwal.</p> : <div className="mt-2">{list.map((t) => <div key={t.id} className="week-row"><span className="week-time">{new Date(t.due_at as string).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", timeStyle: "short" })}</span><span className="min-w-0 flex-1">{t.title}</span><span className="chip" data-p={t.priority}>{PRIO[t.priority]}</span><RowMenu label={`Aksi ${t.title}`} items={menuFor(t)} /></div>)}</div>}
              </section>);
          })}
        </div>
      )}

      {editing && tf && (
        <Modal title="Ubah tugas" onClose={closeEdit}>
          <div className="field-grid">
            <Field label="Judul" wide><input value={tf.title} onChange={(e) => patch("title", e.target.value)} /></Field>
            <Field label="Tenggat" wide><input type="datetime-local" value={tf.due} onChange={(e) => patch("due", e.target.value)} /></Field>
            <Field label="Prioritas"><select value={tf.priority} onChange={(e) => patch("priority", e.target.value)}>{[1, 2, 3].map((p) => <option key={p} value={p}>{PRIO[p]}</option>)}</select></Field>
            <Field label="Pengulangan"><select value={tf.recurrence} onChange={(e) => patch("recurrence", e.target.value)}><option value="">Sekali</option><option value="daily">Harian</option><option value="weekly">Mingguan</option></select></Field>
            <Field label="Kategori" wide><select value={tf.category} onChange={(e) => patch("category", e.target.value)}>{(CATS.includes(tf.category) ? CATS : [tf.category, ...CATS]).map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Catatan progres" wide><textarea value={tf.notes} onChange={(e) => patch("notes", e.target.value)} placeholder="Tulis perkembangan atau hal yang perlu diingat…" /></Field>
          </div>
          <div className="modal-actions"><button className="btn-ghost" onClick={closeEdit}>Batal</button><button className="btn-primary" onClick={() => void saveEdit()}>Simpan</button></div>
        </Modal>)}
    </div>
  );
}
