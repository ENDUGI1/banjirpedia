/** Flood-event domain: the record shape, recency classification, histogram. */
import { PALETTE } from "./theme";

export interface FloodEvent {
  id: string;
  date: string; // ISO yyyy-mm-dd
  year: number;
  month: number; // 1-12
  ym: number; // year*12 + (month-1), the pipeline's monotonic month index
  kelurahan: string;
  kecamatan: string;
  depth_cm: number | null;
  precision: "kelurahan" | "point";
  source: string;
  source_url: string | null;
  note: string | null;
}

export type Recency = "awas" | "siaga" | "lama";

/** Age thresholds in months. ≤12 → awas, ≤36 → siaga, older → lama. */
export const RECENCY_MONTHS = { awas: 12, siaga: 36 } as const;

export const RECENCY_META: Record<Recency, { label: string; color: string }> = {
  awas: { label: "12 bulan terakhir", color: PALETTE.awas },
  siaga: { label: "1–3 tahun lalu", color: PALETTE.siaga },
  lama: { label: "lebih dari 3 tahun", color: PALETTE.water },
};

export const RECENCY_ORDER: readonly Recency[] = ["awas", "siaga", "lama"];

export function toMonthIndex(year: number, month1to12: number): number {
  return year * 12 + (month1to12 - 1);
}

export function monthIndexNow(now = new Date()): number {
  return toMonthIndex(now.getFullYear(), now.getMonth() + 1);
}

export function recencyOf(ym: number, nowYm = monthIndexNow()): Recency {
  const age = nowYm - ym;
  if (age <= RECENCY_MONTHS.awas) return "awas";
  if (age <= RECENCY_MONTHS.siaga) return "siaga";
  return "lama";
}

export interface MonthBin {
  ym: number;
  count: number;
  /** Recency of the bin itself, so bars can share the map's colour language. */
  recency: Recency;
}

/** One bin per month in [minYm, maxYm], counts filled from events. */
export function buildHistogram(
  events: readonly FloodEvent[],
  minYm: number,
  maxYm: number,
  nowYm = monthIndexNow(),
): MonthBin[] {
  const counts = new Map<number, number>();
  for (const e of events) counts.set(e.ym, (counts.get(e.ym) ?? 0) + 1);
  const bins: MonthBin[] = [];
  for (let ym = minYm; ym <= maxYm; ym++) {
    bins.push({ ym, count: counts.get(ym) ?? 0, recency: recencyOf(ym, nowYm) });
  }
  return bins;
}

export interface KelurahanHistory {
  events: FloodEvent[]; // newest first
  perYear: { year: number; count: number }[];
  deepestCm: number | null;
  latest: FloodEvent | null;
}

/** Everything recorded for one kelurahan, summarised for the detail panel. */
export function kelurahanHistory(
  all: readonly FloodEvent[],
  kelurahan: string,
  fromYear: number,
  toYear: number,
): KelurahanHistory {
  const events = all
    .filter((e) => e.kelurahan === kelurahan)
    .sort((a, b) => b.date.localeCompare(a.date));
  const perYear = [];
  for (let y = fromYear; y <= toYear; y++) {
    perYear.push({ year: y, count: events.filter((e) => e.year === y).length });
  }
  const depths = events.map((e) => e.depth_cm).filter((d): d is number => d != null);
  return {
    events,
    perYear,
    deepestCm: depths.length ? Math.max(...depths) : null,
    latest: events[0] ?? null,
  };
}

export interface EventFeature {
  type: "Feature";
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: FloodEvent;
}

export interface EventCollection {
  type: "FeatureCollection";
  features: EventFeature[];
}

export interface EventSummary {
  count: number;
  kelurahan: number;
  fromYear: number | null;
  toYear: number | null;
}

export function summarizeEvents(events: readonly FloodEvent[]): EventSummary {
  if (events.length === 0) return { count: 0, kelurahan: 0, fromYear: null, toYear: null };
  const years = events.map((e) => e.year);
  return {
    count: events.length,
    kelurahan: new Set(events.map((e) => e.kelurahan)).size,
    fromYear: Math.min(...years),
    toYear: Math.max(...years),
  };
}
