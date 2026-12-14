const RULES: [string, RegExp][] = [
  ["Makan & Kopi", /kopi|coffee|resto|warung|makan|gofood|grabfood|bakso|starbucks|kfc|mcd/i],
  ["Transport", /gojek|grab|gocar|krl|mrt|transjakarta|bensin|pertamina|tol|parkir|kai/i],
  ["Tagihan", /pln|listrik|pdam|indihome|telkom|pulsa|bpjs|cicilan|asuransi/i],
  ["Hiburan", /netflix|spotify|youtube|steam|bioskop|cgv|xxi|disney/i],
  ["Belanja", /tokopedia|shopee|lazada|indomaret|alfamart|blibli|tokped/i],
  ["Gaji/Pemasukan", /gaji|salary|payroll|bonus/i],
];
export function categorize(description: string, userRules: { keyword: string; category: string }[] = []): string {
  const d = description.toLowerCase();
  for (const r of userRules) if (d.includes(r.keyword.toLowerCase())) return r.category;
  for (const [cat, re] of RULES) if (re.test(description)) return cat;
  return "Lainnya";
}
