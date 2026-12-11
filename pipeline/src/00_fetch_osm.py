#!/usr/bin/env python3
"""
00 — Real geography from OpenStreetMap (Overpass API).

  * the 59 kelurahan of Samarinda (admin_level 7), with their kecamatan (level 6)
  * named rivers (waterway=river) inside the city

Outputs:
  ../apps/web/public/data/samarinda/kelurahan.geojson   boundaries, served + used for geocoding
  data/processed/rivers.geojson                          river centrelines for the hazard step

© OpenStreetMap contributors, ODbL.
"""

from __future__ import annotations

from shapely.geometry import LineString, MultiPolygon, Polygon, mapping, shape
from shapely.ops import linemerge, polygonize, unary_union

import requests

from common import PROCESSED, RAW, WEB_DATA, fetch, log, read_json, round_coords, utf8_stdout, write_json

# Public Overpass instances; busy ones return 429/502, so try them in turn.
OVERPASS_MIRRORS = (
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
)
CITY_AREA = 'area["name"="Samarinda"]["admin_level"="5"]->.city;'
SIMPLIFY_DEG = 0.00015  # ~16 m — plenty for a city-scale map

ADMIN_QUERY = f"""[out:json][timeout:120];{CITY_AREA}
rel(area.city)["boundary"="administrative"]["admin_level"~"^(6|7)$"];
out geom;"""

RIVER_QUERY = f"""[out:json][timeout:120];{CITY_AREA}
way(area.city)["waterway"="river"];
out geom;"""


def overpass(query: str, cache_name: str) -> dict:
    last_error: Exception | None = None
    for url in OVERPASS_MIRRORS:
        try:
            return read_json(fetch(url, RAW / cache_name, data={"data": query}))
        except requests.RequestException as exc:
            log("00", f"{url} failed ({exc.__class__.__name__}); trying next mirror")
            last_error = exc
    raise RuntimeError("all Overpass mirrors failed") from last_error


def member_lines(relation: dict) -> list[LineString]:
    lines = []
    for m in relation.get("members", []):
        if m.get("type") == "way" and m.get("role") in ("outer", "") and m.get("geometry"):
            pts = [(p["lon"], p["lat"]) for p in m["geometry"]]
            if len(pts) >= 2:
                lines.append(LineString(pts))
    return lines


def relation_polygon(relation: dict) -> Polygon | MultiPolygon | None:
    """Assemble a boundary relation's outer ways into a (multi)polygon."""
    polys = list(polygonize(unary_union(member_lines(relation))))
    if not polys:
        return None
    merged = unary_union(polys)
    return merged if merged.is_valid else merged.buffer(0)


def main() -> int:
    utf8_stdout()
    admin = overpass(ADMIN_QUERY, "osm_admin.json")
    rivers = overpass(RIVER_QUERY, "osm_rivers.json")

    kecamatan: list[tuple[str, Polygon | MultiPolygon]] = []
    kelurahan: list[tuple[dict, Polygon | MultiPolygon]] = []
    for rel in admin["elements"]:
        geom = relation_polygon(rel)
        if geom is None:
            log("00", f"WARN no polygon for {rel['tags'].get('name')} (rel {rel['id']})")
            continue
        if rel["tags"].get("admin_level") == "6":
            kecamatan.append((rel["tags"]["name"], geom))
        else:
            kelurahan.append((rel, geom))

    features = []
    for rel, geom in sorted(kelurahan, key=lambda item: item[0]["tags"]["name"]):
        point = geom.representative_point()
        kec = next((name for name, poly in kecamatan if poly.contains(point)), None)
        simple = geom.simplify(SIMPLIFY_DEG, preserve_topology=True)
        gj = mapping(simple)
        features.append({
            "type": "Feature",
            "geometry": {"type": gj["type"], "coordinates": round_coords(gj["coordinates"])},
            "properties": {
                "name": rel["tags"]["name"],
                "kecamatan": (kec or "").replace("Kecamatan ", ""),
                "osm_id": rel["id"],
                "label_point": [round(point.x, 5), round(point.y, 5)],
            },
        })
    write_json(WEB_DATA / "kelurahan.geojson", {
        "type": "FeatureCollection",
        "metadata": {"source": "OpenStreetMap contributors (ODbL)", "count": len(features)},
        "features": features,
    })

    by_name: dict[str, list[LineString]] = {}
    for way in rivers["elements"]:
        name = way.get("tags", {}).get("name", "(tanpa nama)")
        pts = [(p["lon"], p["lat"]) for p in way.get("geometry", [])]
        if len(pts) >= 2:
            by_name.setdefault(name, []).append(LineString(pts))
    river_features = [
        {"type": "Feature", "properties": {"name": name},
         "geometry": {**mapping(linemerge(lines)), "coordinates": round_coords(mapping(linemerge(lines))["coordinates"])}}
        for name, lines in sorted(by_name.items())
    ]
    write_json(PROCESSED / "rivers.geojson", {"type": "FeatureCollection", "features": river_features})

    missing_kec = [f["properties"]["name"] for f in features if not f["properties"]["kecamatan"]]
    log("00", f"{len(features)} kelurahan in {len(kecamatan)} kecamatan → {WEB_DATA.name}/kelurahan.geojson")
    if missing_kec:
        log("00", f"WARN no kecamatan for: {', '.join(missing_kec)}")
    log("00", f"{len(river_features)} named rivers: {', '.join(sorted(by_name))[:300]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
