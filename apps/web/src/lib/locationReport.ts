/** What we can honestly say about one point, from the data the app already has. */
import { kelurahanHistory, type EventCollection, type FloodEvent, type KelurahanHistory } from "./events";
import { distanceM, featureAt, contains, type AreaCollection, type LngLat } from "./geo";

export type HazardLevel = "tinggi" | "sedang" | "rendah";
const SEVERITY: readonly HazardLevel[] = ["tinggi", "sedang", "rendah"];

export interface KelurahanProps {
  name: string;
  kecamatan: string;
}
export interface HazardProps {
  level: HazardLevel;
}

export interface LocationReport {
  point: LngLat;
  kelurahan: KelurahanProps | null;
  /** Most severe estimated zone containing the point, or null if outside all zones. */
  hazard: HazardLevel | null;
  history: KelurahanHistory | null;
  nearest: { event: FloodEvent; distanceM: number } | null;
}

export function hazardAt(hazard: AreaCollection<HazardProps> | null, point: LngLat): HazardLevel | null {
  if (!hazard) return null;
  return (
    SEVERITY.find((level) =>
      hazard.features.some((f) => f.properties.level === level && contains(f.geometry, point)),
    ) ?? null
  );
}

/** Closest recorded flood location (GPS or kelurahan-placed) to the point. */
export function nearestEvent(events: EventCollection | null, point: LngLat) {
  let best: { event: FloodEvent; distanceM: number } | null = null;
  for (const f of events?.features ?? []) {
    const d = distanceM(point, f.geometry.coordinates);
    if (!best || d < best.distanceM) best = { event: f.properties, distanceM: d };
  }
  return best;
}

export function buildLocationReport(
  point: LngLat,
  data: {
    kelurahan: AreaCollection<KelurahanProps> | null;
    hazard: AreaCollection<HazardProps> | null;
    events: EventCollection | null;
  },
  years: { from: number; to: number },
): LocationReport {
  const kel = featureAt(data.kelurahan, point)?.properties ?? null;
  const all = data.events?.features.map((f) => f.properties) ?? [];
  return {
    point,
    kelurahan: kel,
    hazard: hazardAt(data.hazard, point),
    history: kel ? kelurahanHistory(all, kel.name, years.from, years.to) : null,
    nearest: nearestEvent(data.events, point),
  };
}
