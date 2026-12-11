/**
 * Flood-event domain. One *event* (a dated incident, `event_id`) can have several
 * *locations* (map points). Counts that describe history count events; the map
 * draws locations.
 */
import { PALETTE } from "./theme";

export type EventKind = "banjir" | "genangan";
/** "titik": BPBD GPS coordinate. "kelurahan": placed within the named kelurahan. */
export type Precision = "titik" | "kelurahan";

export interface FloodEvent {
  id: string; // location id
  event_id: string;
  date: string; // ISO yyyy-mm-dd
  year: number;
  month: number; // 1-12
  ym: number; // year*12 + (month-1)
  kind: EventKind;
  kelurahan: string;
  kecamatan: string;
  precision: Precision;
  place: string | null;
  depth_min_cm: number | null;
  depth_max_cm: number | null;
  affected: string | null;
  event_total: string | null;
  source: string;
  source_url: string;
  note: string | null;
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

export type Recency = "awas" | "siaga" | "lama";

/** Age thresholds in months. ≤12 → awas, ≤36 → siaga, older → lama. */
export const RECENCY_MONTHS = { awas: 12, siaga: 36 } as const;

export const RECENCY_META: Record<Recency, { label: string; color: string }> = {
  awas: { label: "12 bulan terakhir", color: PALETTE.awas },
  siaga: { label: "1–3 tahun lalu", color: PALETTE.siaga },
  lama: { label: "lebih dari 3 tahun", color: PALETTE.water },
};

export const RECENCY_ORDER: readonly Recency[] = ["awas", "siaga", "lama"];

export const KIND_LABEL: Record<EventKind, string> = {
  banjir: "Banjir permukiman",
  genangan: "Genangan jalan",
};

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

/** "30–60 cm", "hingga 170 cm", "40 cm", or null when no height was recorded. */
export function depthLabel(e: Pick<FloodEvent, "depth_min_cm" | "depth_max_cm">): string | null {
  const { depth_min_cm: lo, depth_max_cm: hi } = e;
  if (lo == null && hi == null) return null;
  if (lo == null) return `hingga ${hi} cm`;
  if (hi == null || hi === lo) return `${lo} cm`;
  return `${lo}–${hi} cm`;
}

export interface MonthBin {
  ym: number;
  /** Distinct events that month, not map points. */
  count: number;
  recency: Recency;
}

/** One bin per month in [minYm, maxYm], counting distinct events. */
export function buildHistogram(
  events: readonly FloodEvent[],
  minYm: number,
  maxYm: number,
  nowYm = monthIndexNow(),
): MonthBin[] {
  const perMonth = new Map<number, Set<string>>();
  for (const e of events) {
    const ids = perMonth.get(e.ym) ?? new Set<string>();
    ids.add(e.event_id);
    perMonth.set(e.ym, ids);
  }
  const bins: MonthBin[] = [];
  for (let ym = minYm; ym <= maxYm; ym++) {
    bins.push({ ym, count: perMonth.get(ym)?.size ?? 0, recency: recencyOf(ym, nowYm) });
  }
  return bins;
}

export interface KelurahanHistory {
  /** One location per event in this kelurahan, newest first. */
  events: FloodEvent[];
  perYear: { year: number; count: number }[];
  deepestCm: number | null;
  latest: FloodEvent | null;
}

/** Every recorded event in one kelurahan, summarised for the detail panel. */
export function kelurahanHistory(
  all: readonly FloodEvent[],
  kelurahan: string,
  fromYear: number,
  toYear: number,
): KelurahanHistory {
  const byEvent = new Map<string, FloodEvent>();
  for (const e of all) {
    if (e.kelurahan !== kelurahan) continue;
    const seen = byEvent.get(e.event_id);
    // Keep the deepest location of an event as its representative.
    if (!seen || (e.depth_max_cm ?? -1) > (seen.depth_max_cm ?? -1)) byEvent.set(e.event_id, e);
  }
  const events = [...byEvent.values()].sort((a, b) => b.date.localeCompare(a.date));
  const perYear = [];
  for (let y = fromYear; y <= toYear; y++) {
    perYear.push({ year: y, count: events.filter((e) => e.year === y).length });
  }
  const depths = events.map((e) => e.depth_max_cm).filter((d): d is number => d != null);
  return {
    events,
    perYear,
    deepestCm: depths.length ? Math.max(...depths) : null,
    latest: events[0] ?? null,
  };
}

export interface EventSummary {
  events: number;
  locations: number;
  kelurahan: number;
  fromYear: number | null;
  toYear: number | null;
}

export function summarizeEvents(events: readonly FloodEvent[]): EventSummary {
  if (events.length === 0) return { events: 0, locations: 0, kelurahan: 0, fromYear: null, toYear: null };
  const years = events.map((e) => e.year);
  return {
    events: new Set(events.map((e) => e.event_id)).size,
    locations: events.length,
    kelurahan: new Set(events.map((e) => e.kelurahan)).size,
    fromYear: Math.min(...years),
    toYear: Math.max(...years),
  };
}

export interface KelurahanRank {
  kelurahan: string;
  kecamatan: string;
  events: number;
  /** Newest location in this kelurahan — what a click on the row opens. */
  latest: FloodEvent;
}

/** Kelurahan ordered by distinct recorded events (ties: most recent first). */
export function rankKelurahan(all: readonly FloodEvent[], limit = 5): KelurahanRank[] {
  const groups = new Map<string, { ids: Set<string>; latest: FloodEvent }>();
  for (const e of all) {
    const g = groups.get(e.kelurahan);
    if (!g) groups.set(e.kelurahan, { ids: new Set([e.event_id]), latest: e });
    else {
      g.ids.add(e.event_id);
      if (e.date > g.latest.date) g.latest = e;
    }
  }
  return [...groups.entries()]
    .map(([kelurahan, g]) => ({ kelurahan, kecamatan: g.latest.kecamatan, events: g.ids.size, latest: g.latest }))
    .sort((a, b) => b.events - a.events || b.latest.date.localeCompare(a.latest.date))
    .slice(0, limit);
}
