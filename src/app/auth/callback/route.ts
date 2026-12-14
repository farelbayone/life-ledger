import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? origin;
  if (!code) return NextResponse.redirect(`${site}/login?error=missing_code`);
  const { error } = await createClient().auth.exchangeCodeForSession(code);
  // Always land on /login on failure (never back to /auth/callback) to avoid redirect loops.
  return NextResponse.redirect(`${site}${error ? "/login?error=auth_failed" : "/dashboard"}`);
}
