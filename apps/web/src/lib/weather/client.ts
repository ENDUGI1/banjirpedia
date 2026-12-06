import { unavailableState } from "./bmkg";
import type { WeatherState } from "./types";

export const WEATHER_REFRESH_MS = 30 * 60 * 1000;

// Islands on one page share this module, so a burst of callers for the same
// city collapses into one request.
const inflight = new Map<string, Promise<WeatherState>>();

export function fetchWeather(cityId: string): Promise<WeatherState> {
  const pending = inflight.get(cityId);
  if (pending) return pending;
  const request = fetch(`/api/weather?city=${encodeURIComponent(cityId)}`)
    .then((r) => (r.ok ? (r.json() as Promise<WeatherState>) : unavailableState(`HTTP ${r.status}`)))
    .catch(() => unavailableState("offline"))
    .finally(() => inflight.delete(cityId));
  inflight.set(cityId, request);
  return request;
}
