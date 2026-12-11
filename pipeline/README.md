# Banjirpedia data pipeline

Turns open data into the static files the web app serves. Every source is free; every
flood record is traceable to a document. Runs in its own virtualenv.

```bash
make install   # pipeline/.venv + requirements (never the global Python)
make all       # geography → events → hazard → rainfall
make bpbd      # re-extract BPBD PDF rows (evidence for manual curation)
```

| Step | Script | Source | Output |
|---|---|---|---|
| 00 | `00_fetch_osm.py` | OpenStreetMap (Overpass) | `kelurahan.geojson`, `data/processed/rivers.geojson` |
| 01 | `01_extract_bpbd.py` | BPBD Kota Samarinda recap PDFs | `data/extracted/bpbd_flood_rows.csv` |
| 02 | `02_build_events.py` | `data/seed/samarinda_events.csv` | `events.geojson` |
| 03 | `03_hazard_zones.py` | Copernicus GLO-30 DEM + water mask | `hazard.geojson` |
| 04 | `04_rainfall.py` | Open-Meteo archive (ERA5) | `rainfall.json` |

Outputs land in `../apps/web/public/data/samarinda/` and are committed. Downloads are
cached in `data/raw/` (gitignored).

## Adding or correcting an event

1. Find it in a source: a BPBD recap row (`data/extracted/bpbd_flood_rows.csv`) or a news article.
2. Add one row per location to `data/seed/samarinda_events.csv`. Give `lat,lon` only if the
   source does (BPBD often does); otherwise give the `kelurahan` exactly as OSM spells it.
3. `make events` — the builder rejects unknown kelurahan, points outside the city, rows
   without a source URL, and coordinates that contradict the stated kelurahan.

## Honesty rules the code enforces

* A point is `precision: "titik"` only when the source gave coordinates; otherwise it is
  `"kelurahan"`, and the UI draws it hollow and outlines the whole kelurahan.
* Hazard zones are a HAND heuristic and report their own hit rate against BPBD's GPS
  flood points (`metadata.validation` in `hazard.geojson`).
