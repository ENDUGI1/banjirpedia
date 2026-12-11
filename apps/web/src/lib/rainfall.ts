/** Rainfall history (Open-Meteo / ERA5) and its alignment to the timeline. */

export interface RainMonth {
  ym: number;
  total_mm: number;
  max_day_mm: number;
  wet_days: number;
}

export interface EventRain {
  day_mm: number;
  three_day_mm: number;
}

export interface RainfallData {
  source: string;
  last_day: string;
  months: RainMonth[];
  events: Record<string, EventRain>;
}

/** Monthly totals aligned to [minYm, maxYm]; null where the archive has no data yet. */
export function monthlyTotals(data: RainfallData | null, minYm: number, maxYm: number): (number | null)[] {
  const byYm = new Map((data?.months ?? []).map((m) => [m.ym, m.total_mm]));
  const out: (number | null)[] = [];
  for (let ym = minYm; ym <= maxYm; ym++) out.push(byYm.get(ym) ?? null);
  return out;
}
