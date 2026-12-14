/** Sel CSV aman: selalu dikutip, dan teks berawalan = + - @ dinetralkan agar tidak dibaca Excel sebagai rumus. */
export function csvCell(v: unknown): string {
  let s = String(v ?? "");
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
export const csvRow = (cells: unknown[]): string => cells.map(csvCell).join(",");
/** Unduh teks sebagai file (client-side). BOM ditambahkan untuk CSV supaya Excel membaca UTF-8. */
export function downloadText(name: string, text: string, type: string): void {
  const body = type.includes("csv") ? `\uFEFF${text}` : text;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([body], { type }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
