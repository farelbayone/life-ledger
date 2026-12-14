import Link from "next/link";

export default function NotFound() {
  return (
    <main className="auth-wrap">
      <div className="card auth-card">
        <div className="brand-mark">?</div>
        <h1>Halaman tidak ditemukan</h1>
        <p className="page-sub" style={{ marginTop: 8 }}>Alamat yang kamu buka tidak ada atau sudah dipindahkan.</p>
        <Link href="/dashboard" className="btn-primary mt-6 w-full">Kembali ke Ringkasan</Link>
      </div>
    </main>
  );
}
