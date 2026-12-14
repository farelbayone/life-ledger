/** Supabase membatasi 1000 baris per permintaan. Helper ini mengambil semua halaman agar grafik tidak terpotong diam-diam. */
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  size = 1000,
): Promise<{ rows: T[]; failed: boolean }> {
  const rows: T[] = [];
  for (let from = 0; from < 50_000; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) return { rows, failed: true };
    rows.push(...(data ?? []));
    if (!data || data.length < size) break;
  }
  return { rows, failed: false };
}
