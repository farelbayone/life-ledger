import { describe, expect, it } from "vitest";
import { paceMinPerKm, formatPace } from "../src/lib/pace";
import { transactionHash } from "../src/lib/hash";
import { parseAmount, parseDate, parseStatementCsv, redactSensitive } from "../src/lib/parser";
import { formatRupiah, shiftMonth, streakDays } from "../src/lib/format";
import { perMonthNeeded } from "../src/lib/insights";
import { buildMonthly, buildReport, monthKeys, pctChange } from "../src/lib/monthly";
import { csvCell } from "../src/lib/csv";
import { fetchAll } from "../src/lib/fetch-all";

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

describe("bulan", () => {
  it("menggeser bulan lintas tahun", () => { expect(shiftMonth("2026-01-01", -1)).toBe("2025-12-01"); expect(shiftMonth("2026-12-01", 1)).toBe("2027-01-01"); });
});
describe("streak", () => {
  it("menghitung hari berturut-turut sampai hari ini atau kemarin", () => {
    expect(streakDays(["2026-12-14", "2026-12-13", "2026-12-12", "2026-12-10"], "2026-12-14")).toBe(3);
    expect(streakDays(["2026-12-13", "2026-12-12"], "2026-12-14")).toBe(2);
    expect(streakDays(["2026-12-10"], "2026-12-14")).toBe(0);
  });
});
describe("target tabungan", () => {
  it("menghitung setoran per bulan", () => {
    expect(perMonthNeeded(3_000_000, "2027-03-14", "2026-12-14")).toBe(1_000_000);
    expect(perMonthNeeded(0, "2027-03-14", "2026-12-14")).toBeNull();
    expect(perMonthNeeded(100, "2026-12-01", "2026-12-14")).toBeNull();
  });
});

describe("tren & laporan bulanan", () => {
  const tx = [
    { tx_date: "2026-11-05", amount: 1000, type: "out", category: "Transport", description: "Ojek" },
    { tx_date: "2026-12-01", amount: 5000, type: "in", category: "Gaji/Pemasukan", description: "Gaji" },
    { tx_date: "2026-12-02", amount: "2000.00", type: "out", category: "Transport", description: "Ojek" },
    { tx_date: "2026-12-03", amount: 500, type: "out", category: "Makan & Kopi", description: "Kopi" },
  ];
  it("membuat daftar bulan lintas tahun", () => { expect(monthKeys("2027-01-01", 3)).toEqual(["2026-11-01", "2026-12-01", "2027-01-01"]); });
  it("persen perubahan aman untuk pembanding kosong", () => { expect(pctChange(150, 100)).toBe(50); expect(pctChange(5, 0)).toBeNull(); expect(pctChange(5, null)).toBeNull(); });
  it("menghitung deret bulanan", () => {
    const p = buildMonthly(["2026-11-01", "2026-12-01"], tx, [{ activity_date: "2026-12-04", kind: "run", distance_km: 5, duration_min: 30 }, { activity_date: "2026-12-05", kind: "read", distance_km: null, duration_min: null }], ["2026-12-09", "2026-11-30"]);
    expect(p[1]).toMatchObject({ masuk: 5000, keluar: 2500, selisih: 2500, rate: 50, km: 5, lari: 1, tugas: 1 });
    expect(p[0]).toMatchObject({ keluar: 1000, rate: null, tugas: 1 });
  });
  it("menyusun laporan bulanan", () => {
    const r = buildReport("2026-12-01", tx.slice(1), tx.slice(0, 1), [{ category: "Transport", limit_amount: 2000 }], [{ activity_date: "2026-12-04", kind: "run", distance_km: 5, duration_min: 30 }], 3);
    expect(r).toMatchObject({ masuk: 5000, keluar: 2500, keluarDelta: 150, tasksDone: 3, runs: 1, km: 5, avgPace: 6 });
    expect(r.cats[0]).toMatchObject({ category: "Transport", share: 80, delta: 100 });
    expect(r.budgets[0].state).toBe("over");
    expect(r.top[0].description).toBe("Ojek");
  });
});
describe("csv aman", () => {
  it("menetralkan rumus dan mengutip tanda kutip", () => { expect(csvCell("=1+1")).toBe("\"'=1+1\""); expect(csvCell('a"b')).toBe('"a""b"'); expect(csvCell(-5)).toBe('"-5"'); });
});
describe("fetchAll", () => {
  it("mengambil semua halaman dan melaporkan galat", async () => {
    const rows = Array.from({ length: 5 }, (_, i) => i);
    const ok = await fetchAll<number>(async (f, t) => ({ data: rows.slice(f, t + 1), error: null }), 2);
    expect(ok).toEqual({ rows, failed: false });
    const bad = await fetchAll<number>(async () => ({ data: null, error: new Error("x") }), 2);
    expect(bad.failed).toBe(true);
  });
});
