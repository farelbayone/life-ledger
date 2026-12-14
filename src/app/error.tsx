"use client";
import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="auth-wrap">
      <div className="card auth-card">
        <div className="brand-mark" style={{ background: "var(--neg)" }}>!</div>
        <h1>Terjadi kesalahan</h1>
        <p className="page-sub" style={{ marginTop: 8 }}>Halaman gagal dimuat. Coba lagi, atau kembali ke Ringkasan.</p>
        <button onClick={reset} className="btn-primary mt-6 w-full">Coba lagi</button>
        <Link href="/dashboard" className="btn-ghost mt-3 w-full">Ke Ringkasan</Link>
      </div>
    </main>
  );
}
