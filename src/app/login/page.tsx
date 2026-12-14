"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { IconGithub } from "@/components/icons";

const MESSAGES: Record<string, string> = {
  session_expired: "Sesi kamu berakhir. Masuk lagi untuk melanjutkan.",
  auth_failed: "Login gagal. Coba lagi.",
  missing_code: "Permintaan login tidak lengkap. Coba lagi.",
};

function LoginInner() {
  const err = useSearchParams().get("error");
  const [busy, setBusy] = useState(false);
  const login = async () => {
    setBusy(true);
    await createBrowserSupabase().auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: `${window.location.origin}/auth/callback`, scopes: "read:user" },
    });
    setBusy(false);
  };
  return (
    <main className="auth-wrap">
      <div className="card auth-card">
        <div className="brand-mark">L</div>
        <h1>Masuk ke LifeLedger</h1>
        <p className="page-sub" style={{ marginTop: 8 }}>Uang, tugas, dan kebiasaanmu dalam satu tempat.</p>
        {err && <p role="alert" className="mt-5 rounded-xl p-3 text-sm font-semibold" style={{ background: "color-mix(in srgb,var(--neg) 14%,transparent)", color: "var(--neg)" }}>{MESSAGES[err] ?? "Terjadi kesalahan. Coba lagi."}</p>}
        <button onClick={() => void login()} disabled={busy} className="btn-primary mt-6 w-full"><IconGithub />{busy ? "Mengalihkan…" : "Masuk dengan GitHub"}</button>
        <Link href="/dashboard?demo=1" className="btn-ghost mt-3 w-full">Coba demo instan</Link>
        <p className="mt-6 text-xs" style={{ color: "var(--muted)" }}>Dengan masuk, kamu menyetujui <Link href="/privacy" className="link-more">cara data ditangani</Link>.</p>
      </div>
    </main>
  );
}
export default function LoginPage() { return <Suspense><LoginInner /></Suspense>; }
