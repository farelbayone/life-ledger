import Papa from "papaparse";

export interface ParsedRow { date: string | null; description: string; amount: number | null; type: "in" | "out" | null; flagged: boolean; reason?: string }

export function redactSensitive(s: string): string {
  return s.replace(/\b\d{8,16}\b/g, (m) => "*".repeat(m.length - 4) + m.slice(-4));
}
/** Parses Indonesian amounts: "1.250.000,50" and "1,250,000.50" -> number. */
export function parseAmount(raw: string): number | null {
  const s = raw.replace(/[^\d.,-]/g, "");
  if (!/\d/.test(s)) return null;
  const lastDot = s.lastIndexOf("."), lastComma = s.lastIndexOf(",");
  const dec = Math.max(lastDot, lastComma);
  const tail = dec >= 0 ? s.slice(dec + 1) : "";
  const hasDecimal = dec >= 0 && tail.length > 0 && tail.length <= 2;
  const digits = (hasDecimal ? s.slice(0, dec) : s).replace(/[.,]/g, "");
  const n = Number(`${digits}${hasDecimal ? "." + tail : ""}`.replace(/^(-?)$/, "0"));
  return Number.isFinite(n) ? n : null;
}
/** dd/mm/yyyy, dd-mm-yyyy or yyyy-mm-dd -> yyyy-mm-dd */
export function parseDate(raw: string): string | null {
  const t = raw.trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) { const d = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/); if (d) m = [d[0], d[3], d[2].padStart(2, "0"), d[1].padStart(2, "0")] as RegExpMatchArray; }
  if (!m) return null;
  const dt = new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00Z`);
  return Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== `${m[1]}-${m[2]}-${m[3]}` ? null : `${m[1]}-${m[2]}-${m[3]}`;
}
const SKIP = /saldo (awal|akhir)|total|opening balance|closing balance|^\s*$/i;

/** Columns: tanggal, keterangan, mutasi (e.g. "50.000,00 DB"), saldo. Header/footer rows are skipped. */
export function parseStatementCsv(text: string): ParsedRow[] {
  const { data } = Papa.parse<string[]>(text.trim(), { skipEmptyLines: true });
  const rows: ParsedRow[] = [];
  for (const r of data) {
    const joined = r.join(" ");
    const date = parseDate(r[0] ?? "");
    if (!date && SKIP.test(joined)) continue;
    if (!date && /tanggal|date/i.test(r[0] ?? "")) continue;
    const description = redactSensitive((r[1] ?? "").trim());
    const cell = r[2] ?? "";
    const amount = parseAmount(cell);
    const type = /\b(DB|DR|D)\b|^-/i.test(cell.trim()) || /\bDB\b/i.test(cell) ? "out" : /\b(CR|K|KR)\b/i.test(cell) ? "in" : null;
    const reason = !date ? "Tanggal tidak valid" : amount === null || amount === 0 ? "Nominal tidak terbaca" : type === null ? "Tipe (masuk/keluar) ambigu" : undefined;
    rows.push({ date, description, amount: amount === null ? null : Math.abs(amount), type, flagged: Boolean(reason), reason });
  }
  return rows;
}

/** Parses text lines from a bank PDF. Lines not starting with a date (headers/footers/balances) are skipped. */
export function parsePdfLines(lines: string[]): ParsedRow[] {
  const rows: ParsedRow[] = [];
  for (const line of lines) {
    const m = line.trim().match(/^(\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{4}-\d{2}-\d{2})\s+(.+?)\s+([\d.,]+)\s+(DB|CR)\b/i);
    if (m) {
      const amount = parseAmount(m[3]); const date = parseDate(m[1]);
      const reason = !date ? "Tanggal tidak valid" : !amount ? "Nominal tidak terbaca" : undefined;
      rows.push({ date, description: redactSensitive(m[2]), amount, type: m[4].toUpperCase() === "DB" ? "out" : "in", flagged: Boolean(reason), reason });
    } else if (/^\d{1,2}[/-]\d{1,2}[/-]\d{4}/.test(line.trim())) {
      rows.push({ date: parseDate(line.trim().slice(0, 10)), description: redactSensitive(line.trim().slice(10).trim()), amount: null, type: null, flagged: true, reason: "Baris tidak dapat dibaca" });
    }
  }
  return rows;
}
