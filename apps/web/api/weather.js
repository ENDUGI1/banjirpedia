// BMKG weather proxy — the one runtime surface in an otherwise static app.
// Standalone Vercel Edge function (no Astro adapter needed). Caches at the edge
// for 30 min and degrades honestly when BMKG is unreachable.

export const config = { runtime: "edge" };

const BMKG_BASE = "https://api.bmkg.go.id/publik/prakiraan-cuaca";
const FETCH_TIMEOUT_MS = 8000;

// BMKG adm4 (kelurahan) codes per city — kept in sync with src/lib/cities/*.
const CITY_ADM = {
  samarinda: "64.72.03.1001", // Samarinda Ulu / Teluk Lerong Ilir
  balikpapan: "64.71.01.1001", // Balikpapan Timur / Manggar
};

const CACHE_OK = "public, s-maxage=1800, stale-while-revalidate=3600";
const CACHE_RETRY = "public, s-maxage=120";

function json(body, cache) {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": cache },
  });
}

function unavailable(reason) {
  return json(
    {
      intensity: "unknown",
      description: reason,
      tempC: null,
      humidity: null,
      time: null,
      area: null,
      updatedAt: new Date().toISOString(),
      unavailable: true,
    },
    CACHE_RETRY,
  );
}

// Map a BMKG numeric weather code to our rain-intensity bucket.
function intensityFromCode(code) {
  if (code === 63 || code === 95 || code === 97) return "lebat";
  if (code === 61) return "sedang";
  if (code === 60 || code === 80) return "ringan";
  return "cerah";
}

// From BMKG's nested day/step arrays, pick the step nearest to now.
function pickNearestStep(steps) {
  const now = Date.now();
  let best = null;
  let bestDelta = Infinity;
  for (const s of steps) {
    const t = Date.parse(s.local_datetime ?? s.datetime ?? "");
    if (Number.isNaN(t)) continue;
    const delta = Math.abs(t - now);
    if (delta < bestDelta) {
      bestDelta = delta;
      best = s;
    }
  }
  return best ?? steps[0] ?? null;
}

export default async function handler(request) {
  const cityId = new URL(request.url).searchParams.get("city") ?? "samarinda";
  const adm = CITY_ADM[cityId];
  if (!adm) return unavailable("Kota tidak dikenal");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${BMKG_BASE}?adm4=${encodeURIComponent(adm)}`, {
      signal: controller.signal,
      headers: { "User-Agent": "banjirpedia/0.1", Accept: "application/json" },
    });
    if (!res.ok) return unavailable(`BMKG ${res.status}`);

    const data = await res.json();
    const entry = data?.data?.[0];
    const steps = (entry?.cuaca ?? []).flat();
    const step = pickNearestStep(steps);
    if (!step || step.weather == null) return unavailable("Data cuaca kosong");

    return json(
      {
        intensity: intensityFromCode(step.weather),
        description: step.weather_desc ?? "",
        tempC: typeof step.t === "number" ? step.t : null,
        humidity: typeof step.hu === "number" ? step.hu : null,
        time: step.local_datetime ?? step.datetime ?? null,
        area: entry?.lokasi?.desa ?? entry?.lokasi?.kecamatan ?? cityId,
        updatedAt: new Date().toISOString(),
      },
      CACHE_OK,
    );
  } catch (err) {
    return unavailable(err?.name === "AbortError" ? "BMKG timeout" : "BMKG tak terjangkau");
  } finally {
    clearTimeout(timer);
  }
}
