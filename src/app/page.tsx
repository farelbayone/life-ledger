import Link from "next/link";
import { IconActivity, IconShield, IconTasks, IconWallet } from "@/components/icons";

const features = [
  { Icon: IconWallet, tone: "accent", t: "Mutasi bank jadi rapi", d: "Unggah CSV atau PDF. Diproses di browser, nomor rekening disamarkan sebelum dikirim." },
  { Icon: IconShield, tone: "warn", t: "Anggaran yang memperingatkan", d: "Progress bar berubah di 80% dan 100% dari batas tiap kategori." },
  { Icon: IconTasks, tone: "info", t: "Tugas dan jadwal", d: "Papan kanban dan jadwal 7 hari dalam satu modul, lengkap dengan tugas berulang." },
  { Icon: IconActivity, tone: "pos", t: "Lari, baca, tonton", d: "Pace dihitung otomatis dan semua kebiasaan tercatat di heatmap." },
];

export default function Home() {
  return (
    <div className="land">
      <header className="land-nav">
        <span className="sidebar-brand" style={{ margin: 0 }}><span className="brand-mark">L</span><span className="brand-name">LifeLedger</span></span>
        <Link href="/login" className="btn-ghost btn-sm">Masuk</Link>
      </header>
      <main>
        <section className="land-hero">
          <h1>Lihat bagaimana uang, tugas, dan kebiasaanmu saling memengaruhi.</h1>
          <p>Misalnya: apakah kamu lebih hemat di hari kamu berolahraga? LifeLedger menjawabnya dari data milikmu sendiri.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/login" className="btn-primary">Masuk dengan GitHub</Link>
            <Link href="/dashboard?demo=1" className="btn-ghost">Coba demo instan</Link>
          </div>
        </section>
        <ul className="feature-grid">
          {features.map(({ Icon, tone, t, d }) => (
            <li key={t} className="card" data-tone={tone}>
              <span className="stat-icon"><Icon /></span>
              <h2>{t}</h2>
              <p>{d}</p>
            </li>
          ))}
        </ul>
      </main>
      <footer className="pb-10 text-center text-sm" style={{ color: "var(--muted)" }}><Link href="/privacy" className="link-more">Privasi & Data</Link></footer>
    </div>
  );
}
