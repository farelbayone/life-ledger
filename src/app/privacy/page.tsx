import Link from "next/link";
export const metadata = { title: "Privasi & Data | LifeLedger" };
export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-5 py-14">
      <h1 className="text-3xl font-bold">Privasi & penanganan data</h1>
      <p>Data hanya bisa dibaca oleh akunmu. Database memakai Row-Level Security, sehingga setiap baris terikat pada ID penggunanya.</p>
      <h2 className="text-xl font-semibold">Mutasi bank</h2>
      <p>File CSV atau PDF dibaca langsung di browser. File mentah tidak pernah diunggah atau disimpan. Nomor rekening panjang disamarkan sebelum data dikirim ke server, dan hanya baris transaksi yang kamu simpan yang tersimpan.</p>
      <h2 className="text-xl font-semibold">Login GitHub</h2>
      <p>Kami menyimpan nama, username, dan foto profil GitHub. Email tidak diwajibkan, sehingga akun dengan email private tetap bisa masuk.</p>
      <h2 className="text-xl font-semibold">Kategorisasi otomatis</h2>
      <p>Jika kata kunci tidak cukup, keterangan transaksi (yang sudah disamarkan) dapat dikirim ke Gemini API dari server untuk menebak kategori. Jika kuota habis, kategori otomatis menjadi “Lainnya”.</p>
      <h2 className="text-xl font-semibold">Kendalimu</h2>
      <p>Ekspor data (JSON/CSV) dan hapus akun beserta seluruh datanya tersedia di menu Pengaturan.</p>
      <Link href="/" className="underline">Kembali</Link>
    </main>
  );
}
