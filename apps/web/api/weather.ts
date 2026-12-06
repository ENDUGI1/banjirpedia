// BMKG weather proxy — the one runtime surface in an otherwise static app.
// Vercel Edge function. Thin I/O shell: city codes come from the registry and
// parsing from the shared pure normaliser, so nothing is duplicated.
import { getCity } from "../src/lib/cities";
import {
  BMKG_FORECAST_URL,
  toWeatherState,
  unavailableState,
  type BmkgPayload,
} from "../src/lib/weather/bmkg";

export const config = { runtime: "edge" };

const FETCH_TIMEOUT_MS = 8000;
const CACHE_OK = "public, s-maxage=1800, stale-while-revalidate=3600"; // 30 min at the edge
const CACHE_RETRY = "public, s-maxage=120"; // retry BMKG soon after a failure

function json(body: unknown, cache: string): Response {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": cache },
  });
}

export default async function handler(request: Request): Promise<Response> {
  const cityId = new URL(request.url).searchParams.get("city") ?? "samarinda";
  const city = getCity(cityId);
  if (!city?.bmkgAdmCode) return json(unavailableState("Kota tidak dikenal"), CACHE_RETRY);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${BMKG_FORECAST_URL}?adm4=${encodeURIComponent(city.bmkgAdmCode)}`, {
      signal: controller.signal,
      headers: { "User-Agent": "banjirpedia/0.1", Accept: "application/json" },
    });
    if (!res.ok) return json(unavailableState(`BMKG ${res.status}`), CACHE_RETRY);
    const state = toWeatherState((await res.json()) as BmkgPayload, city.name);
    return state ? json(state, CACHE_OK) : json(unavailableState("Data cuaca kosong"), CACHE_RETRY);
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    return json(unavailableState(timedOut ? "BMKG timeout" : "BMKG tak terjangkau"), CACHE_RETRY);
  } finally {
    clearTimeout(timer);
  }
}
