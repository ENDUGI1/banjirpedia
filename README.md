# Banjirpedia

[![CI](https://github.com/ENDUGI1/banjirpedia/actions/workflows/ci.yml/badge.svg)](https://github.com/ENDUGI1/banjirpedia/actions/workflows/ci.yml)

**Geospatial flood intelligence for East Kalimantan cities.** Multi-city by architecture, Samarinda-first by launch.

An interactive map that answers the three questions a Samarinda resident asks when the rain starts: *where does it usually flood, how exposed is my area, and is it pouring upstream right now?*

**Live: [banjirpedia-web.vercel.app/samarinda](https://banjirpedia-web.vercel.app/samarinda)**

> Portfolio project by **Fauzan** (ENDUGI1) · [drezantara.com](https://drezantara.com)

![Banjirpedia](apps/web/public/og.png)

<!-- Optional: add docs/hero.png (live map screenshot) and docs/panel.png (detail panel) for richer visuals -->

---

## Why this exists

I grew up in Balikpapan and studied in Samarinda — two cities on the same island with the same rainy seasons and two completely different flood stories. Samarinda floods because the Karang Mumus backs up into low-lying neighbourhoods; Balikpapan's danger is fast runoff and landslides on its hills. Every wet season the same kelurahan flood, the same headlines run, and the same question goes unanswered for anyone deciding where to rent: *is this street one of the ones that goes under?*

Banjirpedia turns years of scattered disaster records and elevation data into a single map you can read in five seconds. It is deliberately **not** a prediction engine — the data isn't good enough for that, and pretending otherwise would be dishonest. It's a memory: an honest, sourced picture of where water has gone before and where the ground is low, with current BMKG rain layered on top.

---

## What it does

- **Titik Banjir Historis** — 40 real flood events (2020–2026) at 124 locations, every one linked to its source: BPBD Kota Samarinda's official recaps (2023–2024, many with GPS coordinates) and cited news reports. Solid dots are BPBD coordinates; hollow rings stand for a whole kelurahan. Click any point for the kelurahan's history.
- **Zona Rawan Genangan** — low ground near rivers computed from real terrain: HAND (Height Above Nearest Drainage) on the Copernicus 30 m DEM against OpenStreetMap rivers. Labelled as an estimate, not a forecast.
- **Batas kelurahan** — the 59 real kelurahan boundaries from OpenStreetMap.
- **Cek lokasi** — use GPS or tap the map: get the kelurahan, the estimated zone at that exact point, the kelurahan's flood record and the nearest recorded flood, plus a plain-language reading of what that does and doesn't mean. Computed in the browser; the location is never sent anywhere. Built for students looking for a kos and families looking at a house.
- **Paling sering tercatat** — kelurahan ranked by recorded events, one click to the latest.
- **A page per kelurahan** (`/samarinda/kelurahan/lempake`, 59 pages + an index) — full sourced history, share of land in each estimated zone, and a mini-map rendered at build time as plain SVG: fast, no JavaScript, and findable by search engines for "banjir <kelurahan>".
- **Shareable links** — the selected event, checked location, time window and layers live in the URL (`?e=…&p=…&t=2023-01.2024-12&off=hazard`).
- **Lini Masa** — a timeline of events per month over the monthly rainfall curve (Open-Meteo / ERA5). Drag the window or press *Putar* to sweep through the years; the points filter in real time.
- **Hujan Saat Ini** — current weather per kelurahan from the BMKG forecast API, refreshed every 30 minutes, shown as an intensity badge and a subtle map tint.

Everything is mobile-first — most people open this on a phone, in the rain.

---

## Architecture

Static-first. Data is processed offline by a Python pipeline into static GeoJSON served from the CDN; the **only** runtime call is a thin serverless proxy to BMKG (cached 30 min).

```mermaid
flowchart LR
  subgraph Pipeline["Python pipeline (offline, pipeline/.venv)"]
    BPBD[BPBD recap PDFs] --> X[01 extract rows] --> CUR[curated CSV<br/>every row sourced]
    News[Cited news] --> CUR
    OSM[OpenStreetMap] --> G[00 kelurahan + rivers]
    CUR --> EV[02 events.geojson]
    G --> EV
    DEM[Copernicus DEM] --> H[03 HAND zones]
    G --> H
    OM[Open-Meteo ERA5] --> R[04 rainfall.json]
  end

  EV --> CDN[(Static CDN)]
  H --> CDN
  R --> CDN
  G --> CDN
  CDN --> Web[Astro + MapLibre]
  BMKG[BMKG API] --> Fn[Edge proxy<br/>cache 30m] --> Web
```

```
banjirpedia/
├── apps/web/                     # Astro v5 + React islands + TypeScript strict
│   ├── api/weather.ts            # Vercel Edge function — thin BMKG proxy, 30 min cache
│   └── src/
│       ├── components/           # presentational: MapApp (composition root), ChartFrame,
│       │                         #   Cartouche, DetailPanel, Timeline, AboutPanel
│       ├── hooks/                # useMaplibre, useFloodData, useDataLayers, useWeather, usePointer
│       ├── lib/
│       │   ├── cities/           # ⭐ city registry — one file per city
│       │   ├── events.ts         # domain: recency, histogram, kelurahan history (pure)
│       │   ├── format.ts         # Indonesian dates, chart-style DMS coordinates (pure)
│       │   ├── theme.ts          # palette tokens shared by CSS and map paints
│       │   ├── weather/          # BMKG normaliser (pure, shared with the edge fn) + client
│       │   └── map/              # basemap theme rules, layer registry, actions, graticule
│       └── pages/[city].astro
├── pipeline/                     # Python, own venv — reproducible with `make all`
│   ├── src/00_fetch_osm.py       # 59 kelurahan boundaries + rivers (OpenStreetMap / Overpass)
│   ├── src/01_extract_bpbd.py    # BPBD recap PDFs → flood rows, verbatim (evidence)
│   ├── src/02_build_events.py    # curated CSV → events.geojson, validated + geocoded
│   ├── src/03_hazard_zones.py    # HAND on Copernicus DEM → hazard.geojson, self-scored
│   ├── src/04_rainfall.py        # Open-Meteo archive → rainfall.json
│   ├── data/seed/                # samarinda_events.csv — hand-curated, one source URL per row
│   └── data/extracted/           # bpbd_flood_rows.csv — what the PDFs actually say
└── README.md
```

**Stack:** Astro v5 · React islands (`client:only`) · MapLibre GL JS · OpenFreeMap dark basemap (no token) · TypeScript strict · Python 3.11+ (`shapely`, `rasterio`, `scipy`, `pdfplumber`) · Vercel. Every data source is free and open.

A few decisions worth calling out:

- **Layered, testable code.** Components only render; hooks own lifecycles (map, data, weather); everything with logic — recency, histograms, graticule ticks, BMKG parsing — is a pure function with unit tests. Map layers come from a registry and basemap restyling from a rule list, so extending either means adding data, not editing control flow.
- **A chart, not a dashboard.** The map sits in a graduated nautical-chart border with live lat/lon in the margin; the OpenFreeMap basemap is recoloured into the project palette; markers are drawn like soundings.

- **The 60 fps timeline** filters points with a single MapLibre `setFilter` and drives the drag handles straight through refs/DOM — never React state per frame.
- **Resilient basemap.** If OpenFreeMap can't load (bad network is exactly when people open a flood map), the app falls back to a self-contained dark style and still renders every flood layer. Data is handed to MapLibre inline, so it doesn't depend on the map's own network stack.
- **URL-driven city** (`/samarinda`, `/balikpapan`) so links are shareable and each city prerenders to static HTML.

---

## Data limitations

Being honest about the data is what makes this credible, not the opposite.

> **Correction (December 2026).** Earlier versions of this repository shipped an *illustrative* event list: plausible kelurahan and seasons, but invented dates, depths and sources, wrongly described as curated from DIBI. It has been replaced entirely. Every event now on the map links to the document it came from.

- **Coverage is uneven, on purpose visible.** 2023 and 2024 come from BPBD Kota Samarinda's official monthly recaps (`pipeline/data/extracted/bpbd_flood_rows.csv` holds the raw rows). Other years only contain major events reported in the news, and BPBD itself counted 23 flood events in 2025 alone. Sparse years mean *missing records*, not dry years.
- **Placement precision is shown, not hidden.** 60 locations are BPBD GPS coordinates (solid dots); 64 are placed inside the named kelurahan because the source names nothing finer (hollow rings, with the kelurahan outlined on selection). Events whose location can't be pinned to a kelurahan — such as ANTARA's "12 kelurahan" in January 2020, or a June 2026 report quoting only residents — are left off rather than guessed.
- **Source data has errors, and the pipeline says so.** Five BPBD coordinates from January 2024 are missing their minus sign; `02_build_events.py` fixes and logs them, rejects anything outside the city, and snaps points that land in boundary seams (within 150 m) to the nearest kelurahan.
- **The hazard layer is a heuristic, and it is graded.** HAND on Copernicus GLO-30 (a *surface* model — roofs and canopy, partly removed with a minimum filter) against OSM rivers. The zones cover **34% of the city and contain 63% of BPBD's GPS flood points — 1.8× better than chance**, and far from perfect: much of the city's flooding is road ponding from blocked drains, which terrain cannot predict. Legend: *"estimasi, bukan prediksi resmi."*
- **Rainfall is reanalysis, not a rain gauge.** Open-Meteo's archive (ERA5) is a ~25 km grid: right for "was it a wet week?", wrong for a street's exact millimetres.
- **Boundaries** are OpenStreetMap's, simplified to ~16 m.

No machine-learning flood prediction, by design — the record isn't dense enough to justify it.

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
pnpm --filter web test        # unit tests (vitest)
# CI also rebuilds events.geojson from the curated CSV and fails if they differ

# Data pipeline (reproducible, isolated in pipeline/.venv)
cd pipeline
make install                  # creates .venv — never touches your global Python
make all                      # → apps/web/public/data/samarinda/{events,hazard,kelurahan}.geojson + rainfall.json
make bpbd                     # optional: re-extract BPBD PDF rows for curation
```

---

## Roadmap

- **Balikpapan** — flip the stub live once BPBD Balikpapan records and slope data are processed.
- **PetaBencana.id** — optional real-time community reports layer.
- **More BPBD years** — add the 2020–2022 and 2025–2026 recaps as BPBD publishes them; only the curated CSV changes.
- **Flow-routed HAND** — replace nearest-river distance with a D8 flow path for steeper kelurahan.

---

<sub>Basemap © OpenFreeMap, OpenMapTiles, OpenStreetMap contributors. Boundaries & rivers © OpenStreetMap contributors (ODbL). Flood records: BPBD Kota Samarinda and the cited news outlets. Elevation: Copernicus GLO-30 DEM © DLR / Airbus, provided under COPERNICUS by the European Union and ESA. Rainfall: Open-Meteo (ERA5, CC BY 4.0). Weather: BMKG.</sub>
