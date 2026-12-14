export const TZ = "Asia/Jakarta";
export const formatRupiah = (n: number): string =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
export const formatDateJakarta = (d: Date | string): string =>
  new Intl.DateTimeFormat("id-ID", { timeZone: TZ, dateStyle: "medium" }).format(new Date(d));
export const toJakartaISODate = (d: Date): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
