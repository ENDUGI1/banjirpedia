#!/usr/bin/env python3
"""
02 — Build events.geojson from the curated, sourced event list.

Input:  data/seed/samarinda_events.csv   one row per flood location, each with a source URL
        ../apps/web/public/data/samarinda/kelurahan.geojson   real boundaries (step 00)

Placement, honestly labelled per point:
  * row has coordinates (from BPBD)  → plotted there, precision "titik"; the kelurahan is
    derived by point-in-polygon, never typed by hand
  * row names only a kelurahan        → plotted inside that kelurahan's real polygon,
    precision "kelurahan" (the UI says so)
Rows that can be neither are rejected, so a typo fails the build instead of the map.
"""

from __future__ import annotations

import csv
from collections import Counter
from datetime import date

from shapely.geometry import Point, shape

from common import SEED, WEB_DATA, log, read_json, utf8_stdout, write_json

SEED_CSV = SEED / "samarinda_events.csv"
SAMARINDA_LAT = (-0.75, -0.25)  # the whole city lies south of the equator in this band
# Boundaries are simplified (~16 m) and OSM leaves seams along rivers, so a point on a
# road can land in a sliver between polygons. Snap to the nearest kelurahan if close.
SNAP_TOLERANCE_DEG = 0.00135  # ≈ 150 m


class RowError(ValueError):
    pass


def load_kelurahan() -> dict[str, dict]:
    fc = read_json(WEB_DATA / "kelurahan.geojson")
    return {
        f["properties"]["name"]: {
            "shape": shape(f["geometry"]),
            "kecamatan": f["properties"]["kecamatan"],
            "label_point": f["properties"]["label_point"],
        }
        for f in fc["features"]
    }


def to_int(value: str) -> int | None:
    value = value.strip()
    return int(value) if value else None


def normalise_lat(lat: float, where: str) -> float:
    """BPBD occasionally drops the minus sign; Samarinda can't be north of the equator."""
    if SAMARINDA_LAT[0] <= -lat <= SAMARINDA_LAT[1]:
        log("02", f"fixed missing minus sign on latitude {lat} ({where})")
        return -lat
    return lat


def locate(row: dict, kelurahan: dict[str, dict], where: str) -> tuple[list[float], str, str]:
    """Return (coordinates, kelurahan name, precision)."""
    if row["lat"].strip():
        lat = normalise_lat(float(row["lat"]), where)
        lon = float(row["lon"])
        point = Point(lon, lat)
        hit = next((name for name, k in kelurahan.items() if k["shape"].contains(point)), None)
        if hit is None:
            distance, nearest = min((k["shape"].distance(point), name) for name, k in kelurahan.items())
            if distance > SNAP_TOLERANCE_DEG:
                raise RowError(f"{where}: ({lat}, {lon}) is outside every Samarinda kelurahan")
            log("02", f"snapped {where} to {nearest} ({distance * 111_000:.0f} m from its boundary)")
            hit = nearest
        stated = row["kelurahan"].strip()
        if stated and stated != hit:
            raise RowError(f"{where}: row says {stated!r} but the coordinates fall in {hit!r}")
        return [round(lon, 6), round(lat, 6)], hit, "titik"

    name = row["kelurahan"].strip()
    if name not in kelurahan:
        raise RowError(f"{where}: unknown kelurahan {name!r} and no coordinates")
    return list(kelurahan[name]["label_point"]), name, "kelurahan"


def build_feature(row: dict, index: int, kelurahan: dict[str, dict]) -> dict:
    where = f"row {index + 2} ({row['event_id']})"
    day = date.fromisoformat(row["date"])
    coords, kel, precision = locate(row, kelurahan, where)
    if row["kind"] not in ("banjir", "genangan"):
        raise RowError(f"{where}: kind must be banjir or genangan, got {row['kind']!r}")
    if not row["source_url"].startswith("https://"):
        raise RowError(f"{where}: every row needs a source URL")
    depth_min, depth_max = to_int(row["depth_min_cm"]), to_int(row["depth_max_cm"])
    return {
        "type": "Feature",
        "geometry": {"type": "Point", "coordinates": coords},
        "properties": {
            "id": f"{row['event_id']}-{index:03d}",
            "event_id": row["event_id"],
            "date": day.isoformat(),
            "year": day.year,
            "month": day.month,
            "ym": day.year * 12 + day.month - 1,
            "kind": row["kind"],
            "kelurahan": kel,
            "kecamatan": kelurahan[kel]["kecamatan"],
            "precision": precision,
            "place": row["place"].strip() or None,
            "depth_min_cm": depth_min,
            "depth_max_cm": depth_max,
            "affected": row["affected"].strip() or None,
            "event_total": row["event_total"].strip() or None,
            "source": row["source"].strip(),
            "source_url": row["source_url"].strip(),
            "note": row["note"].strip() or None,
        },
    }


def main() -> int:
    utf8_stdout()
    kelurahan = load_kelurahan()
    rows = list(csv.DictReader(SEED_CSV.open(encoding="utf-8")))

    features, errors = [], []
    for i, row in enumerate(rows):
        try:
            features.append(build_feature(row, i, kelurahan))
        except (RowError, ValueError) as exc:
            errors.append(str(exc))
    if errors:
        for e in errors:
            log("02", f"ERROR {e}")
        return 1

    features.sort(key=lambda f: (f["properties"]["date"], f["properties"]["id"]))
    props = [f["properties"] for f in features]
    events = {p["event_id"] for p in props}
    by_source = Counter("BPBD" if p["source"].startswith("BPBD") else "berita" for p in props)
    write_json(WEB_DATA / "events.geojson", {
        "type": "FeatureCollection",
        "metadata": {
            "city": "samarinda",
            "events": len(events),
            "locations": len(features),
            "first_date": props[0]["date"],
            "last_date": props[-1]["date"],
            "sources": sorted({p["source"] for p in props}),
        },
        "features": features,
    })
    precision = Counter(p["precision"] for p in props)
    log("02", f"{len(events)} events, {len(features)} locations ({dict(precision)}; {dict(by_source)})"
              f" {props[0]['date']} → {props[-1]['date']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
