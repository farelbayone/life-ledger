import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import { importPayloadSchema } from "@/lib/schemas";
import { transactionHash } from "@/lib/hash";
import { categorize } from "@/lib/categorize";
import { redactSensitive } from "@/lib/parser";
import { aiCategory } from "@/lib/ai-category";

export async function POST(req: Request) {
  const supabase = createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sesi berakhir. Masuk lagi." }, { status: 401 });
  const uid = auth.user.id;
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Data tidak valid." }, { status: 400 }); }
  const parsed = importPayloadSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Data transaksi tidak valid." }, { status: 400 });
  const rules = (await supabase.from("category_rules").select("keyword,category")).data ?? [];
  let aiBudget = 10;
  const rows = [];
  for (const t of parsed.data.transactions) {
    const description = redactSensitive(t.description);
    let category = t.category ?? categorize(description, rules);
    if (category === "Lainnya" && !t.category && aiBudget > 0) { aiBudget--; category = (await aiCategory(uid, description)) ?? "Lainnya"; }
    const hash = await transactionHash({ userId: uid, accountId: t.account_id, date: t.date, description, amount: t.amount, type: t.type });
    rows.push({ user_id: uid, account_id: t.account_id, tx_date: t.date, description, amount: t.amount, type: t.type, category, hash });
  }
  const { data, error } = await supabase.from("transactions").upsert(rows, { onConflict: "user_id,hash", ignoreDuplicates: true }).select("id");
  if (error) return NextResponse.json({ error: "Gagal menyimpan transaksi." }, { status: 500 });
  const saved = data?.length ?? 0;
  return NextResponse.json({ saved, skipped: rows.length - saved });
}
