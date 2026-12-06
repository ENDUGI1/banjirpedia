/** Presentation formatting — Indonesian dates and cartographic coordinates. */

const MONTHS_LONG = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

/** "2024-03-15" → "15 Maret 2024". Returns the input untouched if malformed. */
export function formatDateID(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d || m < 1 || m > 12) return iso;
  return `${d} ${MONTHS_LONG[m - 1]} ${y}`;
}

/** Month index (year*12 + month-1) → "Mar 2024". */
export function labelYm(ym: number): string {
  return `${MONTHS_SHORT[ym % 12]} ${Math.floor(ym / 12)}`;
}

/**
 * Decimal degrees → degrees/minutes(/seconds) with hemisphere, the way a chart
 * margin prints it: 117.1667 → "117°10′E", -0.4958 → "0°29′45″S".
 */
export function formatDMS(value: number, axis: "lat" | "lng", withSeconds = false): string {
  const hemi = axis === "lat" ? (value < 0 ? "S" : "N") : value < 0 ? "W" : "E";
  const abs = Math.abs(value);
  if (!withSeconds) {
    const totalMinutes = Math.round(abs * 60);
    return `${Math.floor(totalMinutes / 60)}°${pad(totalMinutes % 60)}′${hemi}`;
  }
  const totalSeconds = Math.round(abs * 3600);
  const deg = Math.floor(totalSeconds / 3600);
  const min = Math.floor((totalSeconds % 3600) / 60);
  return `${deg}°${pad(min)}′${pad(totalSeconds % 60)}″${hemi}`;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}
