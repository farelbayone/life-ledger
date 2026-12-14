"use client";
import { useCallback, useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";

type Status = "todo" | "in_progress" | "done";
interface Task { id: string; title: string; status: Status; due_at: string | null; priority: number; category: string; recurrence: string | null; notes: string | null }
const COLS: [Status, string][] = [["todo", "Akan dikerjakan"], ["in_progress", "Sedang dikerjakan"], ["done", "Selesai"]];
const CATS = ["Kerja/Magang", "Kuliah/Belajar", "Personal/Errand"];
const PRIO = ["", "Tinggi", "Sedang", "Rendah"];
const line = { borderColor: "var(--border)" };
const inp = "rounded border bg-transparent px-2 py-1";
const jak = (iso: string) => new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });

export default function TasksPage() {
  const sb = createBrowserSupabase();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [f, setF] = useState({ title: "", due: "", priority: "2", category: CATS[0], recurrence: "" });
  const [view, setView] = useState<"board" | "week">("board");
  const [filter, setFilter] = useState("");
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    const { data } = await sb.from("tasks").select("*").order("due_at", { nullsFirst: false });
    setTasks((data as Task[] | null) ?? []);
  }, [sb]);
  useEffect(() => { void load(); }, [load]);
  const add = async () => {
    if (!f.title.trim()) return;
    const { data: u } = await sb.auth.getUser();
    if (!u.user) { setMsg("Masuk dulu untuk menyimpan tugas."); return; }
    const { error } = await sb.from("tasks").insert({ user_id: u.user.id, title: f.title.trim(), due_at: f.due ? new Date(f.due).toISOString() : null, priority: Number(f.priority), category: f.category, recurrence: f.recurrence || null });
    setMsg(error ? "Gagal menambah tugas." : ""); setF({ ...f, title: "", due: "" }); void load();
  };
  const move = async (t: Task, status: Status) => {
    if (t.status === status) return;
    await sb.from("tasks").update({ status }).eq("id", t.id);
    if (status === "done" && t.recurrence) {
      const step = t.recurrence === "weekly" ? 7 : 1;
      const base = t.due_at ? new Date(t.due_at) : new Date();
      const { data: u } = await sb.auth.getUser();
      if (u.user) await sb.from("tasks").insert({ user_id: u.user.id, title: t.title, priority: t.priority, category: t.category, recurrence: t.recurrence, due_at: new Date(base.getTime() + step * 864e5).toISOString() });
    }
    void load();
  };
  const remove = async (id: string) => { await sb.from("tasks").delete().eq("id", id); void load(); };
  const note = async (t: Task) => { const n = window.prompt("Catatan progres", t.notes ?? ""); if (n !== null) { await sb.from("tasks").update({ notes: n }).eq("id", t.id); void load(); } };
  const shown = tasks.filter((t) => !filter || t.status === filter);
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.now() + i * 864e5); return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d); });
  const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(iso));
  return (
    <div>
      <h1 className="text-2xl font-bold">Tugas & jadwal</h1>
      <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>Atur pekerjaan, tenggat, dan pengulangan dalam satu papan.</p>
      <div className="task-bar mt-5 flex flex-wrap items-center gap-2 rounded-2xl border" style={{ background: "var(--surface)", ...line }}>
        <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Tugas baru" aria-label="Judul tugas" className={inp} style={line} />
        <input type="datetime-local" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} aria-label="Tenggat" className={inp} style={line} />
        <select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })} aria-label="Prioritas" className={inp} style={line}>{[1, 2, 3].map((p) => <option key={p} value={p}>Prioritas {PRIO[p]}</option>)}</select>
        <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} aria-label="Kategori" className={inp} style={line}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
        <select value={f.recurrence} onChange={(e) => setF({ ...f, recurrence: e.target.value })} aria-label="Pengulangan" className={inp} style={line}><option value="">Sekali</option><option value="daily">Harian</option><option value="weekly">Mingguan</option></select>
        <button onClick={() => void add()} className="rounded px-3 py-1 text-white" style={{ background: "var(--accent)" }}>Tambah</button>
      </div>
      {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
        <button onClick={() => setView("board")} aria-pressed={view === "board"} className="rounded border px-3 py-1" style={line}>Papan</button>
        <button onClick={() => setView("week")} aria-pressed={view === "week"} className="rounded border px-3 py-1" style={line}>Jadwal 7 hari</button>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter status" className={inp} style={line}><option value="">Semua status</option>{COLS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </div>
      {view === "board" ? (
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {COLS.map(([s, label]) => (
            <section key={s} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { const t = tasks.find((x) => x.id === e.dataTransfer.getData("text/plain")); if (t) void move(t, s); }} className="min-h-40 rounded-xl border p-4" style={{ background: "var(--surface)", ...line }}>
              <h2 className="col-head"><span className="col-dot" data-s={s} />{label}<span className="count-pill">{shown.filter((t) => t.status === s).length}</span></h2>
              {shown.filter((t) => t.status === s).length === 0 && <p className="empty-slot">Kosong. Seret tugas ke sini.</p>}
              <ul className="space-y-2">{shown.filter((t) => t.status === s).map((t) => (
                <li key={t.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)} className="cursor-grab rounded border p-2 text-sm" style={line}>
                  <p className="font-medium">{t.title} <span className="chip" data-p={t.priority}>{PRIO[t.priority]}</span></p>
                  <p style={{ color: "var(--muted)" }}>{t.category}{t.recurrence ? ` · ${t.recurrence === "weekly" ? "mingguan" : "harian"}` : ""}{t.due_at ? ` · ${jak(t.due_at)}` : ""}</p>
                  {t.notes && <p className="mt-1">Catatan: {t.notes}</p>}
                  <div className="mt-1 flex flex-wrap gap-1">
                    {COLS.filter(([k]) => k !== s).map(([k, l]) => <button key={k} onClick={() => void move(t, k)} className="rounded border px-2 text-xs" style={line}>→ {l}</button>)}
                    <button onClick={() => void note(t)} className="rounded border px-2 text-xs" style={line}>Catatan</button>
                    <button onClick={() => void remove(t.id)} className="rounded border px-2 text-xs" style={line}>Hapus</button>
                  </div>
                </li>))}</ul>
            </section>))}
        </div>
      ) : (
        <div className="mt-4 space-y-3">{week.map((d) => { const list = shown.filter((t) => t.due_at && dayOf(t.due_at) === d && t.status !== "done");
          return <section key={d} className="rounded-xl border p-3" style={{ background: "var(--surface)", ...line }}><h2 className="font-semibold">{new Date(`${d}T12:00:00+07:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", timeZone: "Asia/Jakarta" })}</h2>
            {list.length === 0 ? <p className="text-sm" style={{ color: "var(--muted)" }}>Tidak ada jadwal.</p> : <ul className="text-sm">{list.map((t) => <li key={t.id}>{new Date(t.due_at as string).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", timeStyle: "short" })} · {t.title}</li>)}</ul>}</section>; })}</div>
      )}
    </div>
  );
}
