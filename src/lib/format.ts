export const TZ = "Asia/Jakarta";
export const formatRupiah = (n: number): string =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
export const formatDateJakarta = (d: Date | string): string =>
  new Intl.DateTimeFormat("id-ID", { timeZone: TZ, dateStyle: "medium" }).format(new Date(d));
export const toJakartaISODate = (d: Date): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
/** Awal bulan ini (Asia/Jakarta) sebagai YYYY-MM-01. */
export const currentMonthStart = (): string => `${toJakartaISODate(new Date()).slice(0, 8)}01`;
/** Geser bulan (format YYYY-MM-01) maju/mundur. */
export function shiftMonth(m: string, delta: number): string {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}
export const monthLabel = (m: string): string =>
  new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${m}T00:00:00Z`));
/** Jumlah hari berturut-turut (berakhir hari ini atau kemarin) yang ada di `dates` (YYYY-MM-DD). */
export function streakDays(dates: Iterable<string>, today: string): number {
  const set = new Set(dates);
  const step = (iso: string, n: number) => new Date(new Date(`${iso}T12:00:00Z`).getTime() + n * 864e5).toISOString().slice(0, 10);
  let cur = set.has(today) ? today : step(today, -1);
  let n = 0;
  while (set.has(cur)) { n++; cur = step(cur, -1); }
  return n;
}
/** Angka ringkas untuk sumbu grafik, mis. 1,5 jt. */
export const formatCompact = (n: number): string =>
  new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(n);
/** Label bulan pendek, mis. "Des 26". */
export const monthShort = (m: string): string => {
  const d = new Date(`${m}T00:00:00Z`);
  const mo = new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", month: "short" }).format(d);
  return `${mo} ${String(d.getUTCFullYear()).slice(2)}`;
};
