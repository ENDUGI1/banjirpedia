/**
 * Pure normalisation of BMKG's public forecast payload. No I/O here, so the
 * edge proxy and unit tests share exactly the same logic.
 */
import type { RainIntensity, WeatherState } from "./types";

export const BMKG_FORECAST_URL = "https://api.bmkg.go.id/publik/prakiraan-cuaca";

export interface BmkgStep {
  local_datetime?: string;
  datetime?: string;
  t?: number;
  hu?: number;
  weather?: number;
  weather_desc?: string;
}

export interface BmkgPayload {
  data?: { lokasi?: { desa?: string; kecamatan?: string }; cuaca?: BmkgStep[][] }[];
}

/** BMKG weather codes → our rain buckets. Non-rain codes (cloud, haze) are "cerah". */
export function intensityFromCode(code: number): RainIntensity {
  if (code === 63 || code === 95 || code === 97) return "lebat";
  if (code === 61) return "sedang";
  if (code === 60 || code === 80) return "ringan";
  return "cerah";
}

/** The forecast step closest to `now`; falls back to the first step. */
export function pickNearestStep(steps: readonly BmkgStep[], now = Date.now()): BmkgStep | null {
  let best: BmkgStep | null = null;
  let bestDelta = Infinity;
  for (const step of steps) {
    const t = Date.parse(step.local_datetime ?? step.datetime ?? "");
    if (Number.isNaN(t)) continue;
    const delta = Math.abs(t - now);
    if (delta < bestDelta) {
      bestDelta = delta;
      best = step;
    }
  }
  return best ?? steps[0] ?? null;
}

/** Payload → WeatherState, or null when it carries no usable step. */
export function toWeatherState(payload: BmkgPayload, fallbackArea: string, now = Date.now()): WeatherState | null {
  const entry = payload.data?.[0];
  const step = pickNearestStep((entry?.cuaca ?? []).flat(), now);
  if (!step || step.weather == null) return null;
  return {
    intensity: intensityFromCode(step.weather),
    description: step.weather_desc ?? "",
    tempC: typeof step.t === "number" ? step.t : null,
    humidity: typeof step.hu === "number" ? step.hu : null,
    time: step.local_datetime ?? step.datetime ?? null,
    area: entry?.lokasi?.desa ?? entry?.lokasi?.kecamatan ?? fallbackArea,
    updatedAt: new Date(now).toISOString(),
  };
}

export function unavailableState(reason: string, now = Date.now()): WeatherState {
  return {
    intensity: "unknown",
    description: reason,
    tempC: null,
    humidity: null,
    time: null,
    area: null,
    updatedAt: new Date(now).toISOString(),
    unavailable: true,
  };
}
