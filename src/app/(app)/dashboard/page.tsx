import Link from "next/link";
import { createClient } from "@/lib/supabase-server";
import { formatRupiah, toJakartaISODate } from "@/lib/format";
import { IconActivity, IconDownLeft, IconScale, IconSpark, IconTasks, IconTrend, IconUpRight, IconWallet } from "@/components/icons";

export const dynamic = "force-dynamic";

interface Tx { id: string; tx_date: string; description: string; amount: number; type: string; category: string }
interface Tk { id: string; title: string; due_at: string | null; priority: number }
const PRIO = ["", "Tinggi", "Sedang", "Rendah"];
const short = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short" });

export default async function Dashboard({ searchParams }: { searchParams: { demo?: string } }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const meta = data.user?.user_metadata ?? {};
  const name = (meta.name as string | undefined) ?? (meta.user_name as string | undefined) ?? "Teman";

  let income = 0;
  let expense = 0;
  let open = 0;
  let recent: Tx[] = [];
  let upcoming: Tk[] = [];
  if (data.user) {
    const uid = data.user.id;
    const start = `${toJakartaISODate(new Date()).slice(0, 8)}01`;
    const { data: tx } = await supabase.from("transactions").select("amount,type").eq("user_id", uid).gte("tx_date", start);
    for (const t of tx ?? []) {
      if (t.type === "in") income += Number(t.amount) || 0;
      else expense += Number(t.amount) || 0;
    }
    const { count } = await supabase.from("tasks").select("id", { count: "exact", head: true }).eq("user_id", uid).neq("status", "done");
    open = count ?? 0;
    const [r, u] = await Promise.all([
      supabase.from("transactions").select("id,tx_date,description,amount,type,category").eq("user_id", uid).order("tx_date", { ascending: false }).limit(5),
      supabase.from("tasks").select("id,title,due_at,priority").eq("user_id", uid).neq("status", "done").order("due_at", { ascending: true, nullsFirst: false }).limit(5),
    ]);
    recent = (r.data as Tx[] | null) ?? [];
    upcoming = (u.data as Tk[] | null) ?? [];
  }
  const net = income - expense;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "numeric", hour12: false }).format(new Date()));
  const greet = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 19 ? "Selamat sore" : "Selamat malam";

  const cards = [
    { label: "Pemasukan", value: formatRupiah(income), Icon: IconDownLeft, tone: "pos", note: "Bulan ini" },
    { label: "Pengeluaran", value: formatRupiah(expense), Icon: IconUpRight, tone: "neg", note: "Bulan ini" },
    { label: "Selisih", value: `${net < 0 ? "-" : ""}${formatRupiah(Math.abs(net))}`, Icon: IconScale, tone: net < 0 ? "warn" : "accent", note: net < 0 ? "Pengeluaran melebihi pemasukan" : "Sisa bulan ini" },
    { label: "Tugas berjalan", value: String(open), Icon: IconTasks, tone: "info", note: "Belum diselesaikan" },
  ];

  return (
    <div className="space-y-6">
      <div className="page-head">
        <div>
          <h1>{greet}, {name}</h1>
          <p className="page-sub">Ringkasan keuangan dan aktivitasmu bulan ini.</p>
          {searchParams.demo && <p className="mt-3 inline-block rounded-lg px-3 py-2 text-xs font-semibold" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>Mode demo. Masuk dengan GitHub untuk menyimpan data.</p>}
        </div>
      </div>

      <section className="stat-grid" aria-label="Ringkasan bulan ini">
        {cards.map(({ label, value, Icon, tone, note }) => (
          <div key={label} className="card" data-tone={tone}>
            <div className="stat-top"><p className="stat-label">{label}</p><span className="stat-icon"><Icon /></span></div>
            <p className="stat-value">{value}</p>
            <p className="stat-note">{note}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <div className="card">
          <div className="flex items-center justify-between"><h2 className="card-title">Tugas terdekat</h2><Link href="/tasks" className="link-more">Lihat semua</Link></div>
          <div className="mt-2">
            {upcoming.length === 0 ? <p className="empty-card mt-3">Belum ada tugas aktif. Buat satu di halaman Tugas.</p> : upcoming.map((t) => (
              <div key={t.id} className="list-row">
                <span className="row-icon" data-tone={t.priority === 1 ? "neg" : t.priority === 2 ? "warn" : "info"}><IconTasks /></span>
                <div className="min-w-0 flex-1"><p className="list-title">{t.title}</p><p className="list-meta">{t.due_at ? `Tenggat ${short(t.due_at)}` : "Tanpa tenggat"} · Prioritas {PRIO[t.priority]}</p></div>
              </div>))}
          </div>
        </div>
        <div className="card">
          <div className="flex items-center justify-between"><h2 className="card-title">Transaksi terbaru</h2><Link href="/finance" className="link-more">Lihat semua</Link></div>
          <div className="mt-2">
            {recent.length === 0 ? <p className="empty-card mt-3">Belum ada transaksi. Impor mutasi atau catat lewat tombol +.</p> : recent.map((t) => (
              <div key={t.id} className="list-row">
                <span className="row-icon" data-tone={t.type === "in" ? "pos" : "neg"}>{t.type === "in" ? <IconDownLeft /> : <IconUpRight />}</span>
                <div className="min-w-0 flex-1"><p className="list-title">{t.description}</p><p className="list-meta">{short(t.tx_date)} · {t.category}</p></div>
                <span className={t.type === "in" ? "amt-pos" : "amt-neg"}>{t.type === "in" ? "+" : "-"}{formatRupiah(Number(t.amount))}</span>
              </div>))}
          </div>
        </div>
      </section>

      <section className="card">
        <div className="flex items-center gap-3"><span className="stat-icon" data-tone="accent"><IconSpark /></span><div><h2 className="card-title">Mulai dari sini</h2><p className="card-sub">Jaga semuanya tetap tercatat dan teratur.</p></div></div>
        <div className="quick-grid">
          <Link href="/finance" className="quick"><IconWallet /><b>Catat transaksi</b><span>Impor mutasi atau tambah manual.</span></Link>
          <Link href="/tasks" className="quick"><IconTasks /><b>Buat tugas baru</b><span>Susun prioritas dan tenggat.</span></Link>
          <Link href="/activity" className="quick"><IconActivity /><b>Catat aktivitas</b><span>Lari, baca, atau tonton.</span></Link>
          <Link href="/insights" className="quick"><IconTrend /><b>Lihat insight</b><span>Hubungan uang dan kebiasaan.</span></Link>
        </div>
      </section>
    </div>
  );
}
