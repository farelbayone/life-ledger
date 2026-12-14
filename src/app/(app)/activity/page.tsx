"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { useToast } from "@/components/toast";
import { IconBook, IconPen, IconRun, IconTv } from "@/components/icons";
import { formatPace, paceMinPerKm } from "@/lib/pace";
import { toJakartaISODate } from "@/lib/format";

interface Act { id: string; kind: string; title: string | null; distance_km: number | null; duration_min: number | null; pages: number | null; note: string | null; activity_date: string }
const KINDS = [
  { k: "run", label: "Lari/Jalan", Icon: IconRun, tone: "accent" },
  { k: "read", label: "Membaca", Icon: IconBook, tone: "info" },
  { k: "watch", label: "Menonton", Icon: IconTv, tone: "warn" },
  { k: "note", label: "Catatan", Icon: IconPen, tone: "pos" },
] as const;
const EMPTY = { title: "", km: "", min: "", pages: "", note: "" };

export default function ActivityPage() {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const { push } = useToast();
  const [items, setItems] = useState<Act[]>([]);
  const [loading, setLoading] = useState(true);
  const [kind, setKind] = useState<string>("run");
  const [f, setF] = useState(EMPTY);
  const load = useCallback(async () => {
    const { data } = await sb.from("activities").select("id,kind,title,distance_km,duration_min,pages,note,activity_date").order("activity_date", { ascending: false }).limit(60);
    setItems((data as Act[] | null) ?? []); setLoading(false);
  }, [sb]);
  useEffect(() => { void load(); }, [load]);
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

  const days = new Map<string, number>();
  items.forEach((i) => days.set(i.activity_date, (days.get(i.activity_date) ?? 0) + 1));
  const since = toJakartaISODate(new Date(Date.now() - 29 * 864e5));
  const recent = items.filter((i) => i.activity_date >= since);
  const km = recent.reduce((s, i) => s + Number(i.distance_km ?? 0), 0);
  const stats = [
    { label: "Aktivitas 30 hari", value: String(recent.length) },
    { label: "Hari aktif", value: String(new Set(recent.map((i) => i.activity_date)).size) },
    { label: "Total jarak lari", value: `${km.toFixed(1)} km` },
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
        <h2 className="card-title">Riwayat</h2>
        {loading ? <div className="skeleton mt-3 h-32" aria-label="Memuat" /> : items.length === 0 ? <p className="empty-card mt-3">Belum ada aktivitas. Catat lari, bacaan, atau tontonan pertamamu di atas.</p> : (
          <div className="mt-2">{items.map((a) => {
            const K = KINDS.find((x) => x.k === a.kind) ?? KINDS[3];
            const m = meta(a);
            return (
              <div key={a.id} className="list-row">
                <span className="row-icon" data-tone={K.tone}><K.Icon /></span>
                <div className="min-w-0 flex-1"><p className="list-title">{a.title || K.label}</p><p className="list-meta">{new Date(`${a.activity_date}T12:00:00+07:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" })}{m && ` · ${m}`}{a.note && ` · ${a.note}`}</p></div>
              </div>);
          })}</div>)}
      </section>
    </div>
  );
}
