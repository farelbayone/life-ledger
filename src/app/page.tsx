import Link from "next/link";

const features = [
  ["Mutasi bank jadi rapi", "Unggah CSV atau PDF. Diproses di browser, nomor rekening disamarkan sebelum dikirim."],
  ["Anggaran yang memperingatkan", "Progress bar berubah di 80% dan 100% dari batas kategori."],
  ["Tugas dan jadwal", "Kanban dan kalender dalam satu modul, lengkap dengan tugas berulang."],
  ["Lari, baca, tonton", "Pace dihitung otomatis dan semua tercatat di heatmap."],
];

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-16">
      <h1 className="max-w-2xl text-4xl font-bold leading-tight sm:text-5xl">Lihat bagaimana uang, tugas, dan kebiasaanmu saling memengaruhi.</h1>
      <p className="mt-5 max-w-xl" style={{ color: "var(--muted)" }}>Misalnya: apakah kamu lebih hemat di hari kamu berolahraga? LifeLedger menjawabnya dari data milikmu sendiri.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/login" className="rounded-lg px-5 py-3 font-semibold text-white" style={{ background: "var(--accent)" }}>Masuk dengan GitHub</Link>
        <Link href="/dashboard?demo=1" className="rounded-lg border px-5 py-3 font-semibold" style={{ borderColor: "var(--border)" }}>Coba Demo Instan</Link>
      </div>
      <ul className="mt-14 grid gap-4 sm:grid-cols-2">
        {features.map(([t, d]) => (
          <li key={t} className="rounded-xl border p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <h2 className="font-semibold">{t}</h2>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>{d}</p>
          </li>
        ))}
      </ul>
      <footer className="mt-14 text-sm" style={{ color: "var(--muted)" }}><Link href="/privacy" className="underline">Privasi & Data</Link></footer>
    </main>
  );
}
