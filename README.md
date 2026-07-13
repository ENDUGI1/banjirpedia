# Banjirpedia

**Geospatial flood intelligence for East Kalimantan cities.** Multi-city by architecture, Samarinda-first by launch.

An interactive map that answers the three questions a Samarinda resident asks when the rain starts: *where does it usually flood, how exposed is my area, and is it pouring upstream right now?*

> Portfolio project by **Fauzan** (ENDUGI1) · [drezantara.com](https://drezantara.com)

![Banjirpedia](apps/web/public/og.png)

<!-- Optional: add docs/hero.png (live map screenshot) and docs/panel.png (detail panel) for richer visuals -->

---

## Why this exists

I grew up in Balikpapan and studied in Samarinda — two cities on the same island with the same rainy seasons and two completely different flood stories. Samarinda floods because the Karang Mumus backs up into low-lying neighbourhoods; Balikpapan's danger is fast runoff and landslides on its hills. Every wet season the same kelurahan flood, the same headlines run, and the same question goes unanswered for anyone deciding where to rent: *is this street one of the ones that goes under?*

Banjirpedia turns years of scattered disaster records and elevation data into a single map you can read in five seconds. It is deliberately **not** a prediction engine — the data isn't good enough for that, and pretending otherwise would be dishonest. It's a memory: an honest, sourced picture of where water has gone before and where the ground is low, with current BMKG rain layered on top.

---

## What it does

- **Titik Banjir Historis** — point layer of flood events (2020–now) from DIBI BNPB + curated local news, coloured by recency. Click any point for the kelurahan's full history.
- **Zona Rawan Genangan** — a heuristic hazard layer (low elevation + distance to the Karang Mumus & Mahakam), rendered as translucent bands. Labelled honestly as an estimate, not an official forecast.
- **Lini Masa** — a horizontal timeline with a monthly histogram behind it. Drag the window from 2020 → now and the points filter in real time; the histogram doubles as a picture of the rainy season.
- **Hujan Saat Ini** — current weather per kelurahan from the BMKG forecast API, refreshed every 30 minutes, shown as an intensity badge and a subtle map tint.

Everything is mobile-first — most people open this on a phone, in the rain.

---

## Architecture

Static-first. Data is processed offline by a Python pipeline into static GeoJSON served from the CDN; the **only** runtime call is a thin serverless proxy to BMKG (cached 30 min).

```mermaid
flowchart LR
  subgraph Pipeline["Python pipeline (offline / CI)"]
    DIBI[DIBI BNPB] --> C[clean & geocode]
    News[Local news] --> C
    DEM[DEMNAS DEM] --> H[hazard heuristic]
    C --> EV[events.geojson]
    H --> HZ[hazard.geojson]
  end

  EV --> CDN[(Static CDN)]
  HZ --> CDN
  CDN --> Web[Astro + MapLibre]
  BMKG[BMKG API] --> Fn[Edge proxy<br/>cache 30m] --> Web
  Web --> User((Warga Samarinda))
```

```
banjirpedia/
├── apps/web/                 # Astro v5 + React islands + TypeScript strict
│   ├── src/
│   │   ├── components/       # Map island, Timeline, LayerControl, DetailPanel, RainBadge
│   │   ├── lib/cities/       # ⭐ city registry — one file per city
│   │   ├── lib/{events,weather}.ts
│   │   └── pages/[city].astro
│   └── api/weather.js        # Vercel Edge function — BMKG proxy + cache
├── pipeline/                 # Python — reproducible with `make all`
│   ├── src/01_fetch_dibi.py  # pull historical events from DIBI BNPB
│   ├── src/02_clean_events.py# normalise → events.geojson (the "messy gov data" step)
│   ├── src/03_hazard_zones.py# DEMNAS + rivers → hazard.geojson
│   └── data/seed/            # curated events (committed); raw is gitignored
└── README.md
```

**Stack:** Astro v5 · React islands (`client:only`) · MapLibre GL JS · OpenFreeMap dark basemap (no token) · TypeScript strict · Python 3.11+ (`shapely`, `rasterio`, `numpy`) · Vercel.

A few decisions worth calling out:

- **The 60 fps timeline** filters points with a single MapLibre `setFilter` and drives the drag handles straight through refs/DOM — never React state per frame.
- **Resilient basemap.** If OpenFreeMap can't load (bad network is exactly when people open a flood map), the app falls back to a self-contained dark style and still renders every flood layer. Data is handed to MapLibre inline, so it doesn't depend on the map's own network stack.
- **URL-driven city** (`/samarinda`, `/balikpapan`) so links are shareable and each city prerenders to static HTML.

---

## Data limitations

Being honest about the data is what makes this credible, not the opposite.

- **DIBI BNPB** reports at kabupaten/kota granularity. Events without precise coordinates are geocoded to the **centroid of their kelurahan** and flagged `precision: "kelurahan"` — the UI says so on every point. A dot is never presented as a GPS fix when it isn't one.
- **Curated seed.** The committed `events.geojson` is a hand-curated set drawn from DIBI + local reporting (Kaltim Post, Tribun Kaltim, Antara Kaltim). `01_fetch_dibi.py` attempts the live DIBI pull and merges it when reachable; the seed remains the authoritative, reproducible input.
- **DEMNAS** is a ~8 m national DEM. The hazard layer is a **heuristic** (low elevation + proximity to the rivers), not a hydrological model. When no DEM is present the bands are proximity-only, labelled `method: "proximity_only"`. The legend reads: *"Estimasi zona rendah dekat sungai — bukan prediksi resmi."*
- **BMKG** forecasts are per administrative area; the badge uses one central kelurahan as representative of the city core.

No machine-learning flood prediction, by design — the record isn't dense enough to justify it.

---

## Multi-city design

Every city is one config object. The UI copy, legend, and data bindings are all derived from it — adding a city is adding a file, not a refactor. Balikpapan ships as a stub from day one to prove the seam.

```ts
export interface CityConfig {
  id: string;                 // URL slug
  name: string;
  status: "live" | "coming_soon";
  center: [number, number];
  zoom: number;
  maxBounds: [[number, number], [number, number]];
  riskProfile: "riverine_inundation" | "flash_flood_landslide";
  rivers: string[];
  layers: { events?: string; hazard?: string };
  bmkgAdmCode?: string;
  dataSources: DataSource[];
}
```

Samarinda is `riverine_inundation`; Balikpapan is `flash_flood_landslide` — so its legend and copy talk about slopes and runoff, not river overflow.

---

## Running it

```bash
# Web app
pnpm install
pnpm dev                      # http://localhost:4321  (live BMKG via a dev proxy)
pnpm build                    # static output in apps/web/dist

# Data pipeline (reproducible)
cd pipeline
pip install -r requirements.txt
make all                      # → apps/web/public/data/samarinda/{events,hazard}.geojson
```

---

## Roadmap

- **Balikpapan** — flip the stub live once its DIBI + slope data is processed.
- **PetaBencana.id** — optional real-time community reports layer.
- **DEMNAS refinement** — swap the proximity heuristic for true low-elevation masks from the GeoTIFF.

---

<sub>Basemap © OpenFreeMap, OpenMapTiles, OpenStreetMap contributors. Flood records: DIBI BNPB and cited local reporting. Elevation: DEMNAS / Badan Informasi Geospasial. Weather: BMKG.</sub>
