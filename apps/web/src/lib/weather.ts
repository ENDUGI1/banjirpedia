/** Shared weather model — BMKG forecast normalized to a rain-intensity badge. */

export type RainIntensity = "cerah" | "ringan" | "sedang" | "lebat" | "unknown";

export interface WeatherState {
  intensity: RainIntensity;
  /** BMKG's own description, e.g. "Hujan Ringan". */
  description: string;
  tempC: number | null;
  humidity: number | null;
  /** Local time of the forecast step we're showing. */
  time: string | null;
  area: string | null;
  /** When the proxy produced this payload (ISO). */
  updatedAt: string;
  /** True when BMKG couldn't be reached — the badge shows a muted state. */
  unavailable?: boolean;
}

export const INTENSITY_META: Record<RainIntensity, { label: string; color: string; tint: string }> = {
  cerah: { label: "Cerah", color: "#9c8a66", tint: "transparent" },
  ringan: { label: "Hujan ringan", color: "#4aa8c0", tint: "rgba(74,168,192,0.06)" },
  sedang: { label: "Hujan sedang", color: "#e8a33d", tint: "rgba(232,163,61,0.07)" },
  lebat: { label: "Hujan lebat", color: "#e4572e", tint: "rgba(228,87,46,0.09)" },
  unknown: { label: "Cuaca tak tersedia", color: "#8ea0aa", tint: "transparent" },
};

/** Map a BMKG numeric weather code to our rain-intensity bucket. */
export function intensityFromCode(code: number): RainIntensity {
  if (code === 63 || code === 95 || code === 97) return "lebat";
  if (code === 61) return "sedang";
  if (code === 60 || code === 80) return "ringan";
  if (code >= 0 && code <= 5) return "cerah";
  // Cloud/haze/fog codes: treat as "cerah" for rain purposes (not raining).
  return "cerah";
}

/** Fetch the current weather for a city from our serverless proxy. */
export async function getWeather(cityId: string, signal?: AbortSignal): Promise<WeatherState> {
  const res = await fetch(`/api/weather?city=${encodeURIComponent(cityId)}`, { signal });
  if (!res.ok) throw new Error(`weather ${res.status}`);
  return (await res.json()) as WeatherState;
}

export const WEATHER_REFRESH_MS = 30 * 60 * 1000; // 30 minutes
