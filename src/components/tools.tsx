"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { enqueue, flushQueue, queueSize } from "@/lib/offline-queue";
import { budgetStatus } from "@/lib/insights";
import { toJakartaISODate } from "@/lib/format";
import { IconBell, IconPlus, IconSearch } from "@/components/icons";

const line = { borderColor: "var(--border)" };
const panel = { background: "var(--surface)", borderColor: "var(--border)" };
const inp = "rounded border bg-transparent px-2 py-1";

export function PwaBoot() {
  const [offline, setOffline] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    const sb = createBrowserSupabase();
    const sync = async () => {
      setOffline(!navigator.onLine);
      if (navigator.onLine && queueSize() > 0) { const n = await flushQueue(sb); if (n > 0) setNote(`${n} data offline sudah tersinkron.`); }
    };
    const off = () => setOffline(true);
    window.addEventListener("online", sync); window.addEventListener("offline", off); void sync();
    return () => { window.removeEventListener("online", sync); window.removeEventListener("offline", off); };
  }, []);
  if (!offline && !note) return null;
  return <p role="status" className="mb-3 rounded border p-2 text-sm" style={panel} onClick={() => setNote("")}>{offline ? "Kamu offline. Catatan baru disimpan di perangkat dan dikirim saat online." : note}</p>;
}

export function Bell() {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const [items, setItems] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    void (async () => {
      const out: string[] = []; const now = Date.now();
      const t = await sb.from("tasks").select("title,due_at").neq("status", "done").not("due_at", "is", null).lte("due_at", new Date(now + 864e5).toISOString());
      for (const x of t.data ?? []) out.push(`${new Date(x.due_at as string).getTime() < now ? "Lewat tenggat" : "Tenggat < 24 jam"}: ${x.title}`);
      const month = toJakartaISODate(new Date()).slice(0, 8) + "01";
      const [b, tx] = await Promise.all([sb.from("budgets").select("category,limit_amount").eq("month", month), sb.from("transactions").select("category,amount").eq("type", "out").gte("tx_date", month)]);
      const spent: Record<string, number> = {};
      for (const x of tx.data ?? []) spent[x.category as string] = (spent[x.category as string] ?? 0) + Number(x.amount);
      for (const x of b.data ?? []) { const s = budgetStatus(spent[x.category as string] ?? 0, Number(x.limit_amount)); if (s !== "ok") out.push(`Budget ${x.category}: ${s === "over" ? "melewati 100%" : "sudah 80%+"}`); }
      setItems(out);
    })();
  }, [sb]);
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} aria-label={`Notifikasi (${items.length})`} aria-expanded={open} className="icon-btn"><IconBell />{items.length > 0 && <span className="icon-badge">{items.length}</span>}</button>
      {open && <ul className="absolute right-0 z-30 mt-1 w-72 rounded-xl border p-2 text-sm shadow-lg" style={panel}>{items.length === 0 ? <li className="p-2" style={{ color: "var(--muted)" }}>Tidak ada pengingat.</li> : items.map((i) => <li key={i} className="p-2">{i}</li>)}</ul>}
    </div>
  );
}

const PAGES: [string, string][] = [["/dashboard", "Ringkasan"], ["/finance", "Keuangan"], ["/tasks", "Tugas"], ["/activity", "Aktivitas"], ["/insights", "Insight"], ["/settings", "Pengaturan"], ["/privacy", "Privasi & Data"]];
export function CommandPalette() {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<[string, string][]>([]);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); } if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);
  useEffect(() => { if (open) ref.current?.focus(); else { setQ(""); setHits([]); } }, [open]);
  useEffect(() => {
    if (q.length < 2) { setHits([]); return; }
    const id = setTimeout(async () => {
      const [t, k] = await Promise.all([sb.from("transactions").select("description").ilike("description", `%${q}%`).limit(4), sb.from("tasks").select("title").ilike("title", `%${q}%`).limit(4)]);
      setHits([...(t.data ?? []).map((x): [string, string] => [`Transaksi: ${x.description}`, "/finance"]), ...(k.data ?? []).map((x): [string, string] => [`Tugas: ${x.title}`, "/tasks"])]);
    }, 250);
    return () => clearTimeout(id);
  }, [q, sb]);
  const go = (p: string) => { setOpen(false); router.push(p); };
  const list = [...PAGES.filter(([, l]) => l.toLowerCase().includes(q.toLowerCase())).map(([p, l]): [string, string] => [`Buka ${l}`, p]), ...hits];
  return (
    <>
      <button onClick={() => setOpen(true)} className="search-btn" aria-label="Cari (Ctrl+K)"><IconSearch /><span>Cari halaman, transaksi…</span><kbd>Ctrl K</kbd></button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Command palette" className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-24" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-xl border p-3" style={panel} onClick={(e) => e.stopPropagation()}>
            <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari halaman, transaksi, tugas…" aria-label="Cari" className={`${inp} w-full`} style={line} />
            <ul className="mt-2 max-h-72 overflow-auto">{list.map(([l, p]) => <li key={l}><button onClick={() => go(p)} className="w-full rounded px-2 py-2 text-left text-sm hover:opacity-70">{l}</button></li>)}{list.length === 0 && <li className="p-2 text-sm" style={{ color: "var(--muted)" }}>Tidak ada hasil.</li>}</ul>
          </div>
        </div>
      )}
    </>
  );
}

export function QuickAdd() {
  const sb = useMemo(() => createBrowserSupabase(), []);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState("tx");
  const [f, setF] = useState({ text: "", amount: "", type: "out" });
  const [msg, setMsg] = useState("");
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const submit = async () => {
    if (!f.text.trim()) { setMsg("Isi keterangan dulu."); return; }
    const { data: s } = await sb.auth.getSession();
    const uid = s.session?.user.id;
    if (!uid) { setMsg("Masuk dulu untuk menyimpan data."); return; }
    const today = toJakartaISODate(new Date());
    let item: Parameters<typeof enqueue>[0];
    if (kind === "tx") {
      const acc = await sb.from("accounts").select("id").limit(1);
      const account_id = acc.data?.[0]?.id as string | undefined;
      if (!account_id || !Number(f.amount)) { setMsg(account_id ? "Isi nominal." : "Buat rekening dulu di menu Keuangan."); return; }
      item = { api: "/api/transactions/import", body: { transactions: [{ account_id, date: today, description: f.text.trim(), amount: Number(f.amount), type: f.type }] } };
    } else if (kind === "task") item = { table: "tasks", row: { user_id: uid, title: f.text.trim() } };
    else item = { table: "activities", row: { user_id: uid, kind: "note", note: f.text.trim(), activity_date: today } };
    enqueue(item);
    const n = await flushQueue(sb);
    setMsg(n > 0 ? "Tersimpan." : "Disimpan offline, akan dikirim saat online.");
    window.dispatchEvent(new Event("ll:data")); router.refresh();
    setF({ text: "", amount: "", type: "out" });
  };
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Tambah cepat" className="fixed bottom-20 right-4 z-40 h-14 w-14 rounded-full text-white md:bottom-6" style={{ background: "var(--accent)" }}><IconPlus /></button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Tambah cepat" className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 md:items-center" onClick={() => setOpen(false)}>
          <div className="w-full max-w-sm space-y-2 rounded-xl border p-4" style={panel} onClick={(e) => e.stopPropagation()}>
            <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Jenis" className={`${inp} w-full`} style={line}><option value="tx">Transaksi</option><option value="task">Tugas / jadwal</option><option value="note">Catatan harian</option></select>
            <input value={f.text} onChange={(e) => set("text", e.target.value)} placeholder={kind === "tx" ? "Keterangan" : "Isi"} aria-label="Isi" className={`${inp} w-full`} style={line} />
            {kind === "tx" && <><div className="seg seg-full" role="group" aria-label="Tipe transaksi"><button onClick={() => set("type", "out")} aria-pressed={f.type === "out"}>Pengeluaran</button><button onClick={() => set("type", "in")} aria-pressed={f.type === "in"}>Pemasukan</button></div><input type="number" value={f.amount} onChange={(e) => set("amount", e.target.value)} placeholder="Nominal (Rp)" aria-label="Nominal" className={`${inp} w-full`} style={line} /></>}
            {msg && <p role="status" className="text-sm">{msg}</p>}
            <div className="flex gap-2"><button onClick={() => void submit()} className="flex-1 rounded px-3 py-2 text-white" style={{ background: "var(--accent)" }}>Simpan</button><button onClick={() => setOpen(false)} className="rounded border px-3 py-2" style={line}>Tutup</button></div>
          </div>
        </div>
      )}
    </>
  );
}
