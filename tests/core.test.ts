import { describe, expect, it } from "vitest";
import { paceMinPerKm, formatPace } from "../src/lib/pace";
import { transactionHash } from "../src/lib/hash";
import { parseAmount, parseDate, parseStatementCsv, redactSensitive } from "../src/lib/parser";
import { formatRupiah } from "../src/lib/format";

describe("pace", () => {
  it("computes min/km", () => { expect(paceMinPerKm(5, 30)).toBe(6); expect(formatPace(6.5)).toBe("6:30 /km"); });
  it("rejects invalid", () => { expect(paceMinPerKm(0, 10)).toBeNull(); expect(formatPace(null)).toBe("-"); });
});
describe("hash", () => {
  const base = { userId: "u", accountId: "a", date: "2026-01-02", description: "Kopi  Kenangan", amount: 25000, type: "out" as const };
  it("is stable and normalizes whitespace/case", async () => {
    expect(await transactionHash(base)).toBe(await transactionHash({ ...base, description: "kopi kenangan" }));
  });
  it("differs on amount", async () => { expect(await transactionHash(base)).not.toBe(await transactionHash({ ...base, amount: 1 })); });
});
describe("parser", () => {
  it("parses amounts", () => { expect(parseAmount("1.250.000,50")).toBe(1250000.5); expect(parseAmount("50.000")).toBe(50000); expect(parseAmount("abc")).toBeNull(); });
  it("parses dates", () => { expect(parseDate("05/03/2026")).toBe("2026-03-05"); expect(parseDate("31/02/2026")).toBeNull(); });
  it("redacts account numbers", () => { expect(redactSensitive("TRSF 1234567890")).toBe("TRSF ******7890"); });
  it("skips header/footer and flags ambiguous rows", () => {
    const csv = "Tanggal,Keterangan,Mutasi,Saldo\nSaldo Awal,,,1.000.000\n01/03/2026,KOPI,\"25.000,00 DB\",975.000\n02/03/2026,GAJI,\"5.000.000,00 CR\",5.975.000\n03/03/2026,MISTERI,\"10.000,00\",5.965.000\nSaldo Akhir,,,5.965.000";
    const rows = parseStatementCsv(csv);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ type: "out", amount: 25000, flagged: false });
    expect(rows[1].type).toBe("in");
    expect(rows[2].flagged).toBe(true);
  });
});
describe("format", () => { it("formats rupiah", () => { expect(formatRupiah(1500000)).toContain("1.500.000"); }); });
import { categorize } from "../src/lib/categorize";
describe("categorize", () => {
  it("uses keyword rules", () => { expect(categorize("KOPI KENANGAN")).toBe("Makan & Kopi"); expect(categorize("XYZ")).toBe("Lainnya"); });
  it("prefers user rules", () => { expect(categorize("KOPI X", [{ keyword: "kopi x", category: "Hiburan" }])).toBe("Hiburan"); });
});
import { parsePdfLines } from "../src/lib/parser";
import { budgetStatus, avgSpendRunVsRest, insightText } from "../src/lib/insights";
describe("pdf lines", () => {
  it("parses rows, skips headers, flags unreadable", () => {
    const rows = parsePdfLines(["REKENING TAHAPAN 1234567890", "01/03/2026 KOPI KENANGAN 35.000,00 DB 4.965.000,00", "02/03/2026 GAJI 8.000.000,00 CR 12.965.000,00", "03/03/2026 ANEH", "Saldo Akhir 12.000.000"]);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ date: "2026-03-01", amount: 35000, type: "out", flagged: false });
    expect(rows[1].type).toBe("in");
    expect(rows[2].flagged).toBe(true);
  });
});
describe("insights", () => {
  it("budget thresholds", () => { expect(budgetStatus(79, 100)).toBe("ok"); expect(budgetStatus(80, 100)).toBe("warn"); expect(budgetStatus(100, 100)).toBe("over"); });
  it("compares run vs rest days", () => {
    const r = avgSpendRunVsRest({ a: 10, b: 100, c: 100 }, new Set(["a"]), ["a", "b", "c"]);
    expect(r).toMatchObject({ run: 10, rest: 100 });
    expect(insightText(r)).toContain("90% lebih rendah");
  });
});
