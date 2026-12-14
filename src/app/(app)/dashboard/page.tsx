import { createClient } from "@/lib/supabase-server";
import { formatRupiah, toJakartaISODate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }: { searchParams: { demo?: string } }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const meta = data.user?.user_metadata ?? {};
  const name = (meta.name as string | undefined) ?? (meta.user_name as string | undefined) ?? "Teman";

  let income = 0;
  let expense = 0;
  let open = 0;
  if (data.user) {
    const start = `${toJakartaISODate(new Date()).slice(0, 8)}01`;
    const { data: tx } = await supabase.from("transactions").select("amount,type").eq("user_id", data.user.id).gte("tx_date", start);
    for (const t of tx ?? []) {
      if (t.type === "in") income += Number(t.amount) || 0;
      else expense += Number(t.amount) || 0;
    }
    const { count } = await supabase.from("tasks").select("id", { count: "exact", head: true }).eq("user_id", data.user.id).neq("status", "done");
    open = count ?? 0;
  }

  const cards = [
    { label: "Total pemasukan", value: formatRupiah(income), icon: "↙", tone: "green", note: "Bulan ini" },
    { label: "Total pengeluaran", value: formatRupiah(expense), icon: "↗", tone: "orange", note: "Bulan ini" },
    { label: "Tugas berjalan", value: String(open), icon: "✓", tone: "blue", note: "Belum diselesaikan" },
  ];

  return (
    <div className="space-y-7">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[.16em]" style={{ color: "var(--accent)" }}>Dashboard overview</p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-[34px]">Halo, {name}! <span aria-hidden="true">✦</span></h1>
          <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Pantau keuangan dan aktivitasmu dalam satu tempat.</p>
          {searchParams.demo && <p className="mt-3 rounded-lg px-3 py-2 text-xs" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>Mode demo · Masuk dengan GitHub untuk menyimpan data.</p>}
        </div>
        <div className="rounded-xl border px-4 py-3 text-xs font-medium" style={{ borderColor: "var(--border)", background: "var(--surface)", color: "var(--muted)" }}>
          <span className="mr-2" style={{ color: "var(--accent)" }}>●</span> Ringkasan bulan ini
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <div key={card.label} className="rounded-2xl border p-5 transition-shadow hover:shadow-md" style={{ background: "var(--surface)", borderColor: "var(--border)", boxShadow: "var(--shadow)" }}>
            <div className="flex items-start justify-between">
              <p className="text-sm font-medium" style={{ color: "var(--muted)" }}>{card.label}</p>
              <span className="grid h-10 w-10 place-items-center rounded-xl text-lg font-bold" style={{ background: card.tone === "green" ? "var(--accent-soft)" : card.tone === "orange" ? "#fff1e6" : "#eaf1ff", color: card.tone === "green" ? "var(--accent)" : card.tone === "orange" ? "#c46a27" : "#5278c7" }}>{card.icon}</span>
            </div>
            <p className="mt-5 text-[26px] font-bold tracking-tight">{card.value}</p>
            <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{card.note}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <div className="rounded-2xl border p-6" style={{ background: "var(--surface)", borderColor: "var(--border)", boxShadow: "var(--shadow)" }}>
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="text-base font-bold">Mulai dari sini</h2><p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>Jaga semuanya tetap tercatat dan teratur.</p></div>
            <span className="text-xl" style={{ color: "var(--accent)" }}>✧</span>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <a href="/finance" className="rounded-xl p-4 transition hover:brightness-[.98]" style={{ background: "var(--surface-soft)" }}>
              <span className="text-xl" style={{ color: "var(--accent)" }}>＋</span><p className="mt-3 text-sm font-bold">Catat transaksi</p><p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>Tambahkan pemasukan atau pengeluaran.</p>
            </a>
            <a href="/tasks" className="rounded-xl p-4 transition hover:brightness-[.98]" style={{ background: "var(--surface-soft)" }}>
              <span className="text-xl" style={{ color: "var(--accent)" }}>✓</span><p className="mt-3 text-sm font-bold">Buat tugas baru</p><p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>Susun prioritas dan target harianmu.</p>
            </a>
          </div>
        </div>
        <div className="rounded-2xl border p-6" style={{ background: "var(--surface)", borderColor: "var(--border)", boxShadow: "var(--shadow)" }}>
          <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>✦</span><div><h2 className="text-base font-bold">Small steps matter</h2><p className="text-xs" style={{ color: "var(--muted)" }}>Pengingat untuk hari ini</p></div></div>
          <p className="mt-5 text-sm leading-6" style={{ color: "var(--muted)" }}>Konsistensi kecil hari ini bisa membentuk perubahan besar. Catat transaksi, selesaikan satu tugas, dan terus bergerak.</p>
          <div className="mt-5 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--surface-soft)" }}><div className="h-full w-1/3 rounded-full" style={{ background: "var(--accent)" }} /></div>
          <p className="mt-2 text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--muted)" }}>Your journey, your pace</p>
        </div>
      </section>
    </div>
  );
}
