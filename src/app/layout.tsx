import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: "LifeLedger: uang, tugas, dan kebiasaan dalam satu tempat",
  description: "Impor mutasi bank, atur anggaran, kelola tugas, dan lihat hubungan antara pengeluaran dan aktivitas harianmu.",
  openGraph: { title: "LifeLedger", description: "Keuangan, tugas, dan aktivitas harian terhubung.", type: "website", locale: "id_ID" },
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};
export const viewport: Viewport = { themeColor: "#0a7f5a", width: "device-width", initialScale: 1 };

// Terapkan tema sebelum halaman tampil supaya tidak berkedip terang → gelap.
const themeInit = `try{var t=localStorage.getItem("theme");if(!t){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" data-theme="light" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeInit }} /></head>
      <body className={`${jakarta.variable} font-sans antialiased`}>{children}</body>
    </html>
  );
}
