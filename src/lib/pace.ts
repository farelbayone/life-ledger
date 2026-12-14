/** Pace in minutes per km, or null for invalid input. */
export function paceMinPerKm(km: number, minutes: number): number | null {
  if (!Number.isFinite(km) || !Number.isFinite(minutes) || km <= 0 || minutes <= 0) return null;
  return minutes / km;
}
export function formatPace(p: number | null): string {
  if (p === null) return "-";
  let m = Math.floor(p);
  let s = Math.round((p - m) * 60);
  if (s === 60) { m += 1; s = 0; }
  return `${m}:${String(s).padStart(2, "0")} /km`;
}
