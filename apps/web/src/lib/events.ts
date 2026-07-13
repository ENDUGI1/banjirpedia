/** Shared model + helpers for the flood events layer. */

export interface FloodEvent {
  id: string;
  date: string; // ISO yyyy-mm-dd
  year: number;
  month: number;
  ym: number; // year*12 + (month-1)
  kelurahan: string;
  kecamatan: string;
  depth_cm: number | null;
  precision: "kelurahan" | "point";
  source: string;
  source_url: string | null;
  note: string | null;
}

export type Recency = "awas" | "siaga" | "lama";

/** Recency buckets + palette, single source of truth for map + legend. */
export const RECENCY = {
  awasMaxMonths: 12, // age <= 12 months
  siagaMaxMonths: 36, // age <= 36 months
  awasColor: "#e4572e",
  siagaColor: "#e8a33d",
  oldColor: "#4aa8c0",
} as const;

/** Current month as a monotonic index, matching the pipeline's `ym`. */
export function monthIndexNow(d = new Date()): number {
  return d.getFullYear() * 12 + d.getMonth();
}

export function recencyOf(ym: number, now = monthIndexNow()): Recency {
  const age = now - ym;
  if (age <= RECENCY.awasMaxMonths) return "awas";
  if (age <= RECENCY.siagaMaxMonths) return "siaga";
  return "lama";
}

export const RECENCY_LABEL: Record<Recency, string> = {
  awas: "12 bulan terakhir",
  siaga: "1–3 tahun terakhir",
  lama: "lebih dari 3 tahun lalu",
};

export const RECENCY_COLOR: Record<Recency, string> = {
  awas: RECENCY.awasColor,
  siaga: RECENCY.siagaColor,
  lama: RECENCY.oldColor,
};

const ID_MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

/** "15 Maret 2024" — Indonesian long date from an ISO string. */
export function formatDateID(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${ID_MONTHS[m - 1]} ${y}`;
}
