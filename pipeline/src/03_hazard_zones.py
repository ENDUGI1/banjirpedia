#!/usr/bin/env python3
"""
03 — Flood-prone zones from real terrain: HAND (Height Above Nearest Drainage).

A heuristic, not a hydrological model. For every ~30 m cell we ask: how far above
the river it drains toward does this ground sit? Low HAND close to a river is where
water arrives first when the Karang Mumus or Mahakam rise.

Inputs (all free/open):
  * Copernicus GLO-30 DEM + its water-body mask (ESA, via the AWS open-data bucket)
  * river centrelines from OpenStreetMap (step 00)
  * Samarinda kelurahan boundaries (step 00), to clip the result

Caveat: GLO-30 is a *surface* model (roofs, canopy). A 5×5 minimum filter pulls it
toward the ground, but dense urban blocks still read a few metres high.

Output: ../apps/web/public/data/samarinda/hazard.geojson
Also reports how many recorded flood locations fall inside each band — the honest
check of whether the heuristic means anything.
"""

from __future__ import annotations

import math

import numpy as np
import rasterio
from rasterio.features import rasterize, shapes, sieve
from rasterio.windows import from_bounds
from scipy.ndimage import distance_transform_edt, minimum_filter
from shapely.geometry import Point, mapping, shape
from shapely.ops import unary_union

from common import PROCESSED, RAW, WEB_DATA, fetch, log, read_json, round_coords, utf8_stdout, write_json

TILE = "Copernicus_DSM_COG_10_S01_00_E117_00_DEM"
BUCKET = f"https://copernicus-dem-30m.s3.amazonaws.com/{TILE}"
DEM_URL = f"{BUCKET}/{TILE}.tif"
WBM_URL = f"{BUCKET}/AUXFILES/{TILE.replace('_DEM', '_WBM')}.tif"

# (level, score, max HAND metres, max distance to drainage metres) — most severe first.
BANDS = (
    ("tinggi", 3, 2.0, 700),
    ("sedang", 2, 4.0, 1300),
    ("rendah", 1, 7.0, 2000),
)
MIN_PATCH_CELLS = 40  # ≈ 3.5 ha; smaller specks are DEM noise
SIMPLIFY_DEG = 0.0003
WBM_RIVER = 3  # Copernicus water-body mask: 1 ocean, 2 lake, 3 river


def read_window(path, bounds):
    with rasterio.open(path) as src:
        window = from_bounds(*bounds, transform=src.transform).round_offsets().round_lengths()
        return src.read(1, window=window), src.window_transform(window)


def cell_size_m(transform, lat: float) -> float:
    dx = abs(transform.a) * 111_320 * math.cos(math.radians(lat))
    dy = abs(transform.e) * 110_540
    return (dx + dy) / 2


def main() -> int:
    utf8_stdout()
    kel = read_json(WEB_DATA / "kelurahan.geojson")
    city = unary_union([shape(f["geometry"]) for f in kel["features"]])
    minx, miny, maxx, maxy = city.bounds
    bounds = (minx - 0.02, miny - 0.02, maxx + 0.02, maxy + 0.02)

    dem_path = fetch(DEM_URL, RAW / "dem" / DEM_URL.rsplit("/", 1)[-1])
    wbm_path = fetch(WBM_URL, RAW / "dem" / WBM_URL.rsplit("/", 1)[-1])
    elev, transform = read_window(dem_path, bounds)
    wbm, wbm_transform = read_window(wbm_path, bounds)
    if wbm.shape != elev.shape or not wbm_transform.almost_equals(transform):
        raise SystemExit("[03] DEM and water mask grids differ; refusing to mix them")

    # A DSM sees roofs and canopy; a 5×5 minimum pulls it toward the ground surface.
    ground = minimum_filter(elev.astype(np.float32), size=5)

    rivers = read_json(PROCESSED / "rivers.geojson")
    river_cells = rasterize(
        ((f["geometry"], 1) for f in rivers["features"]),
        out_shape=elev.shape, transform=transform, all_touched=True, dtype="uint8",
    ).astype(bool)
    # Drain only to rivers. Lakes and Samarinda's many flooded mine pits are water
    # but not drainage — counting them painted half the city "low".
    water = wbm > 0
    drainage = river_cells | (wbm == WBM_RIVER)

    distance_cells, (iy, ix) = distance_transform_edt(~drainage, return_indices=True)
    hand = ground - ground[iy, ix]
    distance_m = distance_cells * cell_size_m(transform, (miny + maxy) / 2)

    inside_city = rasterize([(city, 1)], out_shape=elev.shape, transform=transform, dtype="uint8").astype(bool)
    score = np.zeros(elev.shape, dtype=np.uint8)
    for _, value, max_hand, max_dist in reversed(BANDS):  # least severe first, overwritten by worse
        score[(hand <= max_hand) & (distance_m <= max_dist)] = value
    score[water | ~inside_city] = 0
    score = sieve(score, size=MIN_PATCH_CELLS)

    polygons: dict[int, list] = {}
    for geom, value in shapes(score, mask=score > 0, transform=transform):
        polygons.setdefault(int(value), []).append(shape(geom))

    features, zones = [], {}
    for level, value, max_hand, max_dist in reversed(BANDS):  # draw order: rendah → tinggi
        merged = unary_union(polygons.get(value, [])).intersection(city).simplify(SIMPLIFY_DEG)
        if merged.is_empty:
            continue
        zones[level] = merged
        gj = mapping(merged)
        features.append({
            "type": "Feature",
            "geometry": {"type": gj["type"], "coordinates": round_coords(gj["coordinates"])},
            "properties": {"level": level, "score": value, "max_hand_m": max_hand, "max_distance_m": max_dist},
        })

    # Honest check: do recorded flood locations actually sit in these zones?
    events = read_json(WEB_DATA / "events.geojson")["features"]
    points = [Point(f["geometry"]["coordinates"]) for f in events if f["properties"]["precision"] == "titik"]
    any_zone = unary_union(list(zones.values())) if zones else None
    inside = sum(1 for p in points if any_zone is not None and any_zone.contains(p))
    zone_share = (any_zone.area / city.area) if any_zone is not None else 0
    hit_share = inside / len(points) if points else 0
    lift = hit_share / zone_share if zone_share else 0  # >1 means better than chance

    write_json(WEB_DATA / "hazard.geojson", {
        "type": "FeatureCollection",
        "metadata": {
            "method": "hand",
            "dem": "Copernicus GLO-30 (ESA), 5x5 minimum-filtered",
            "drainage": "OpenStreetMap rivers + Copernicus water-body mask",
            "note": "Estimasi tanah rendah dekat sungai (HAND), bukan model hidrologi atau prediksi resmi.",
            "validation": {
                "gps_flood_points": len(points),
                "inside_any_zone": inside,
                "city_area_share": round(zone_share, 3),
                "lift": round(lift, 2),
            },
        },
        "features": features,
    })

    # Share of each kelurahan inside each band — feeds the per-kelurahan pages.
    shares = {}
    for f in kel["features"]:
        area = shape(f["geometry"])
        shares[f["properties"]["name"]] = {
            level: round(area.intersection(zone).area / area.area, 3) if area.area else 0
            for level, zone in zones.items()
        }
    write_json(WEB_DATA / "kelurahan_hazard.json", shares)

    km2 = lambda g: g.area * 111_320 * 110_540 / 1e6  # noqa: E731 — fine near the equator
    for level in ("tinggi", "sedang", "rendah"):
        if level in zones:
            log("03", f"{level:7s} {km2(zones[level]):6.1f} km²")
    log("03", f"zones cover {zone_share:.0%} of the city and hold {inside}/{len(points)} "
              f"({hit_share:.0%}) BPBD GPS flood points → lift {lift:.1f}× over chance")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
