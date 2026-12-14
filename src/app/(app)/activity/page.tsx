"use client";
import { useCallback, useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { formatPace, paceMinPerKm } from "@/lib/pace";
import { toJakartaISODate } from "@/lib/format";

interface Act { id: string; kind: string; title: string | null; distance_km: number | null; duration_min: number | null; pages: number | null; note: string | null; activity_date: string }
const KINDS: [string, string][] = [["run", "Lari/Jalan"], ["read", "Membaca"], ["watch", "Menonton"], ["note", "Catatan"]];

export default function ActivityPage() {
  const sb = createBrowserSupabase();
  const [items, setItems] = useState<Act[]>([]);
  const [kind, setKind] = useState("run");
  const [f, setF] = useState({ title: "", km: "", min: "", pages: "", note: "" });
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    const { data } = await sb.from("activities").select("id,kind,title,distance_km,duration_min,pages,note,activity_date").order("activity_date", { ascending: false }).limit(60);
    setItems((data as Act[] | null) ?? []);
  }, [sb]);
  useEffect(() => { void load(); }, [load]);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const livePace = kind === "run" ? formatPace(paceMinPerKm(Number(f.km), Number(f.min))) : null;
  const add = async () => {
    const { data: u } = await sb.auth.getUser();
    if (!u.user) { setMsg("Masuk dulu untuk menyimpan aktivitas."); return; }
    const { error } = await sb.from("activities").insert({
      user_id: u.user.id, kind, title: f.title || null, distance_km: f.km ? Number(f.km) : null,
      duration_min: f.min ? Number(f.min) : null, pages: f.pages ? Number(f.pages) : null, note: f.note || null, activity_date: toJakartaISODate(new Date()),
    });
    setMsg(error ? "Gagal menyimpan aktivitas." : "Tersimpan."); if (!error) setF({ title: "", km: "", min: "", pages: "", note: "" }); void load();
  };
  const line = { borderColor: "var(--border)" };
  const input = "rounded border bg-transparent px-2 py-1";
  const days = new Map<string, number>();
  items.forEach((i) => days.set(i.activity_date, (days.get(i.activity_date) ?? 0) + 1));
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Aktivitas</h1>
      <section className="rounded-xl border p-4" style={{ background: "var(--surface)", ...line }}>
        <div className="flex flex-wrap gap-2">
          <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Jenis aktivitas" className={input} style={line}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          {kind !== "note" && <input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder={kind === "run" ? "Rute (opsional)" : "Judul"} aria-label="Judul" className={input} style={line} />}
          {kind === "run" && <input type="number" value={f.km} onChange={(e) => set("km", e.target.value)} placeholder="Jarak (km)" aria-label="Jarak km" className={`${input} w-28`} style={line} />}
          {kind !== "note" && <input type="number" value={f.min} onChange={(e) => set("min", e.target.value)} placeholder="Durasi (menit)" aria-label="Durasi menit" className={`${input} w-32`} style={line} />}
          {kind === "read" && <input type="number" value={f.pages} onChange={(e) => set("pages", e.target.value)} placeholder="Halaman" aria-label="Halaman" className={`${input} w-24`} style={line} />}
          <input value={f.note} onChange={(e) => set("note", e.target.value)} placeholder="Catatan singkat" aria-label="Catatan" className={input} style={line} />
          <button onClick={add} className="rounded px-3 py-1 text-white" style={{ background: "var(--accent)" }}>Simpan</button>
        </div>
        {livePace && <p className="mt-2 text-sm">Pace: <strong>{livePace}</strong></p>}
        {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}
      </section>
      <section>
        <h2 className="mb-2 font-semibold">30 hari terakhir</h2>
        <div className="flex flex-wrap gap-1" aria-label="Heatmap aktivitas">
          {Array.from({ length: 30 }, (_, i) => { const d = toJakartaISODate(new Date(Date.now() - (29 - i) * 864e5)); const n = days.get(d) ?? 0;
            return <div key={d} title={`${d}: ${n} aktivitas`} className="h-5 w-5 rounded-sm" style={{ background: n ? "var(--accent)" : "var(--border)", opacity: n ? Math.min(1, 0.4 + n * 0.2) : 1 }} />; })}
        </div>
      </section>
      <section>
        {items.length === 0 ? <p className="text-sm" style={{ color: "var(--muted)" }}>Belum ada aktivitas. Catat lari, bacaan, atau tontonan pertamamu di atas.</p> : (
          <ul className="divide-y rounded-xl border" style={{ background: "var(--surface)", ...line }}>{items.map((a) => (
            <li key={a.id} className="p-3 text-sm">{a.activity_date} · {KINDS.find(([k]) => k === a.kind)?.[1]} {a.title && `· ${a.title}`}
              {a.distance_km && a.duration_min ? ` · ${a.distance_km} km · ${formatPace(paceMinPerKm(a.distance_km, a.duration_min))}` : a.duration_min ? ` · ${a.duration_min} mnt` : ""}{a.note && ` · ${a.note}`}</li>))}</ul>)}
      </section>
    </div>
  );
}
