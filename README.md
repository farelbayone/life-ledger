# LifeLedger
Keuangan, tugas, dan aktivitas harian dalam satu aplikasi. Next.js 14 (App Router), TypeScript, Tailwind, Supabase (Auth + Postgres + RLS).

## Fitur
Landing + login GitHub, Keuangan (tab Transaksi / Anggaran & Target / Rekening & Impor, pemilih bulan, CSV/PDF di browser, redaksi, hash anti-duplikat, kategori, aturan kustom, Gemini opsional, budget 80%/100%, recurring, filter, paginasi, batch + undo, ubah & hapus di semua daftar lewat menu ⋯, target tabungan, kelola aturan kategori), Tugas (Kanban drag-and-drop, jadwal 7 hari, berulang), Aktivitas (pace, heatmap, streak, filter jenis), Insight (Recharts: ikhtisar harian, tren bulanan 6/12 bulan, laporan bulanan yang bisa dicetak/PDF dan diunduh CSV, korelasi, kartu aman bagikan), command palette, notifikasi, Quick Add, PWA + antrean offline, ekspor dan hapus akun.

## Setup lokal
1. `cp .env.example .env.local` lalu isi nilai dari proyek Supabase Anda.
2. Jalankan `0001_init.sql`, `0002_features.sql`, lalu `0003_goals.sql` (target tabungan) di SQL Editor Supabase.
3. `npm install && npm run dev`

## GitHub OAuth
1. GitHub > Settings > Developer settings > OAuth Apps > New. Callback URL: `https://<project-ref>.supabase.co/auth/v1/callback`.
2. Supabase > Authentication > Providers > GitHub: isi Client ID dan Secret.
3. Supabase > Authentication > URL Configuration: Site URL = domain produksi, Redirect URLs = `https://<domain>/auth/callback` dan `http://localhost:3000/auth/callback`.

## Deploy (Vercel/Netlify)
Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`. `SUPABASE_SERVICE_ROLE_KEY` dan `GEMINI_API_KEY` hanya untuk server.

## Verifikasi
`npm run lint && npm run typecheck && npm test && npm run build`
