# Banjirpedia data pipeline

Turns messy government data into the static GeoJSON the web app serves. Reproducible: `make all` regenerates the same files anyone can commit.

```bash
pip install -r requirements.txt
make all          # events + hazard
make events       # 01 fetch DIBI  → 02 clean → events.geojson
make hazard       # 03 DEMNAS + rivers → hazard.geojson
```

Outputs are written to `../apps/web/public/data/<city>/` (served statically, committed to git). Raw downloads live in `data/raw/` and are gitignored.

| Step | Script | In | Out |
|---|---|---|---|
| 01 | `01_fetch_dibi.py` | DIBI BNPB (live, best-effort) | `data/raw/dibi_samarinda.json` |
| 02 | `02_clean_events.py` | seed CSV + raw | `events.geojson` |
| 03 | `03_hazard_zones.py` | river lines (+ DEMNAS if present) | `hazard.geojson` |

**Honesty:** every event point is geocoded to its kelurahan centroid and flagged `precision: "kelurahan"`. Hazard bands are a proximity/elevation **heuristic** (`method` field), never presented as an official forecast. See the root README's *Data limitations*.
