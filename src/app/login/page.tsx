"use client";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";

const MESSAGES: Record<string, string> = {
  session_expired: "Sesi kamu berakhir. Masuk lagi untuk melanjutkan.",
  auth_failed: "Login gagal. Coba lagi.",
  missing_code: "Permintaan login tidak lengkap. Coba lagi.",
};

function LoginInner() {
  const err = useSearchParams().get("error");
  const login = () =>
    createBrowserSupabase().auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: `${window.location.origin}/auth/callback`, scopes: "read:user" },
    });
  return (
    <main className="mx-auto max-w-sm px-5 py-24">
      <h1 className="text-2xl font-bold">Masuk ke LifeLedger</h1>
      {err && <p role="alert" className="mt-4 rounded-lg border p-3 text-sm" style={{ borderColor: "var(--border)" }}>{MESSAGES[err] ?? "Terjadi kesalahan. Coba lagi."}</p>}
      <button onClick={login} className="mt-6 w-full rounded-lg px-5 py-3 font-semibold text-white" style={{ background: "var(--accent)" }}>Masuk dengan GitHub</button>
    </main>
  );
}
export default function LoginPage() { return <Suspense><LoginInner /></Suspense>; }
