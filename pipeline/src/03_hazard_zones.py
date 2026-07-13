#!/usr/bin/env python3
"""
03 — Estimate flood-hazard zones for Samarinda.

Heuristic (NOT a hydrological model): low-lying ground near the rivers floods
first. Two ingredients:

  1. Proximity to the Karang Mumus and Mahakam channels  (shapely buffers)
  2. Low elevation from DEMNAS ~8 m DEM                  (rasterio, optional)

If a DEMNAS GeoTIFF is present at data/raw/demnas_samarinda.tif AND rasterio is
installed, we refine the proximity bands by dropping high ground (keeps only
cells below an elevation threshold). Otherwise we ship the proximity-only bands
and label them honestly (`method: "proximity_only"`) so the UI legend and README
never imply a precision the data doesn't have.

Output:
  ../apps/web/public/data/samarinda/hazard.geojson

Usage:  python src/03_hazard_zones.py
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

from shapely.geometry import LineString, mapping
from shapely.ops import unary_union

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parents[1]
DEM = ROOT / "data" / "raw" / "demnas_samarinda.tif"
OUT = ROOT.parent / "apps" / "web" / "public" / "data" / "samarinda" / "hazard.geojson"

# Local equirectangular origin (Samarinda) so shapely can buffer in metres.
LNG0, LAT0 = 117.15, -0.49
M_PER_DEG_LAT = 110_540.0
M_PER_DEG_LNG = 111_320.0 * math.cos(math.radians(LAT0))

# Approximate river centrelines (lng, lat), north→south / west→east.
KARANG_MUMUS = [
    (117.1735, -0.4285), (117.1712, -0.4455), (117.1700, -0.4622),
    (117.1640, -0.4740), (117.1562, -0.4861), (117.1508, -0.4942),
    (117.1560, -0.5010), (117.1568, -0.5035),
]
MAHAKAM = [
    (117.0850, -0.5080), (117.1080, -0.5090), (117.1330, -0.5060),
    (117.1568, -0.5035), (117.1800, -0.5000), (117.2050, -0.4980),
]

# Elevation threshold (m) for the "low-lying" mask when a DEM is available.
LOW_ELEV_M = 12.0


def to_m(lng: float, lat: float) -> tuple[float, float]:
    return ((lng - LNG0) * M_PER_DEG_LNG, (lat - LAT0) * M_PER_DEG_LAT)


def to_deg_geom(geom_m):
    """Map a metre-space geometry back to lng/lat coordinates."""

    def inv(x: float, y: float) -> tuple[float, float]:
        return (LNG0 + x / M_PER_DEG_LNG, LAT0 + y / M_PER_DEG_LAT)

    gj = mapping(geom_m)

    def walk(coords):
        if isinstance(coords[0], (float, int)):
            return list(inv(coords[0], coords[1]))
        return [walk(c) for c in coords]

    gj["coordinates"] = walk(gj["coordinates"])
    return gj


def _refine_with_dem(bands):
    """Trim bands to low-elevation ground using DEMNAS, if available."""
    if not DEM.exists():
        return bands, "proximity_only"
    try:
        import numpy as np
        import rasterio
        from rasterio.features import shapes
        from shapely.geometry import shape
    except ImportError:
        print("[03] DEM present but rasterio not installed — shipping proximity_only.")
        return bands, "proximity_only"

    with rasterio.open(DEM) as src:
        elev = src.read(1)
        mask = (elev > 0) & (elev <= LOW_ELEV_M)
        low_polys = [
            shape(geom)
            for geom, val in shapes(mask.astype("uint8"), mask=mask, transform=src.transform)
            if val == 1
        ]
    low = unary_union(low_polys)  # in the DEM's CRS (assumed lng/lat DEMNAS)
    refined = {lvl: geom.intersection(low) for lvl, geom in _bands_in_deg(bands).items()}
    print(f"[03] Refined hazard bands with DEMNAS (≤{LOW_ELEV_M} m).")
    return refined, "elevation_and_proximity"


def _bands_in_deg(bands_m):
    # helper so DEM refinement can intersect in lng/lat space
    from shapely.geometry import shape

    return {lvl: shape(to_deg_geom(geom)) for lvl, geom in bands_m.items()}


def main() -> int:
    km = LineString([to_m(*p) for p in KARANG_MUMUS])
    mh = LineString([to_m(*p) for p in MAHAKAM])

    km_high = km.buffer(250)
    km_med = km.buffer(700)
    km_low = km.buffer(1200)
    mh_med = mh.buffer(350)

    # Nested bands (subtract inner rings so levels don't overlap).
    tinggi = km_high
    sedang = unary_union([km_med, mh_med]).difference(km_high)
    rendah = km_low.difference(km_med).difference(mh_med)

    bands_m = {"tinggi": tinggi, "sedang": sedang, "rendah": rendah}
    bands, method = _refine_with_dem(bands_m)

    features = []
    score = {"tinggi": 3, "sedang": 2, "rendah": 1}
    for level in ("rendah", "sedang", "tinggi"):  # low first so high draws on top
        geom = bands[level]
        if geom.is_empty:
            continue
        gj = geom if isinstance(geom, dict) else (
            to_deg_geom(geom) if method == "proximity_only" else mapping(geom)
        )
        features.append({
            "type": "Feature",
            "geometry": gj,
            "properties": {"level": level, "score": score[level], "method": method},
        })

    fc = {
        "type": "FeatureCollection",
        "metadata": {
            "city": "samarinda",
            "method": method,
            "note": (
                "Estimasi zona rendah dekat sungai (elevasi + jarak), "
                "bukan model hidrologi atau prediksi resmi."
            ),
            "sources": ["DEMNAS (BIG)"] if method != "proximity_only"
            else ["Garis sungai OSM/manual (proxy elevasi)"],
            "low_elev_threshold_m": LOW_ELEV_M,
        },
        "features": features,
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(fc, ensure_ascii=False), encoding="utf-8")
    print(f"[03] Wrote {len(features)} hazard bands ({method}) → {OUT.relative_to(ROOT.parent)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
