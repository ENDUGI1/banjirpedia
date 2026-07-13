#!/usr/bin/env python3
"""
02 — Normalise raw + curated flood records into events.geojson.

Inputs (in priority order):
  1. data/seed/samarinda_events_seed.csv   — curated from DIBI + local news
  2. data/raw/dibi_samarinda.json          — live DIBI pull (best-effort, optional)

For each record we resolve the named kelurahan to its administrative centroid
and stamp `precision: "kelurahan"` — the honest signal that the point is a
labelled centroid, not a GPS fix. Records whose kelurahan we can't place are
dropped with a warning rather than guessed.

Output:
  ../apps/web/public/data/samarinda/events.geojson   (served statically + committed)

Usage:  python src/02_clean_events.py
"""

from __future__ import annotations

import csv
import json
import sys
from datetime import date, datetime
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kelurahan_samarinda as kel  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
SEED = ROOT / "data" / "seed" / "samarinda_events_seed.csv"
RAW = ROOT / "data" / "raw" / "dibi_samarinda.json"
OUT = ROOT.parent / "apps" / "web" / "public" / "data" / "samarinda" / "events.geojson"


def _month_index(d: date) -> int:
    """Monotonic month index (year*12 + month-1) — the timeline filters on this."""
    return d.year * 12 + (d.month - 1)


def _parse_seed() -> list[dict]:
    rows: list[dict] = []
    with SEED.open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            r["_origin"] = "seed"
            rows.append(r)
    return rows


def _parse_raw_dibi() -> list[dict]:
    """Best-effort merge of a live DIBI pull. Returns [] when unavailable.

    DIBI's export is not a stable schema; we only accept rows we can map to the
    seed's columns. When the body isn't structured JSON we skip it rather than
    scrape unreliable HTML — the seed stays authoritative.
    """
    if not RAW.exists():
        return []
    try:
        payload = json.loads(RAW.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return []
    if payload.get("status") != "ok":
        return []
    body = payload.get("body", "")
    try:
        data = json.loads(body)
    except (json.JSONDecodeError, TypeError):
        print("[02] DIBI raw present but not structured JSON — skipping (seed is authoritative).")
        return []
    records = data if isinstance(data, list) else data.get("data", [])
    rows: list[dict] = []
    for rec in records:
        kelurahan = (rec.get("kelurahan") or rec.get("desa") or "").strip()
        tanggal = (rec.get("tanggal") or rec.get("kejadian") or "").strip()
        if not (kelurahan and tanggal):
            continue
        rows.append({
            "date": tanggal[:10],
            "kelurahan": kelurahan,
            "depth_cm": rec.get("tma") or "",
            "source": "DIBI BNPB",
            "source_url": "https://dibi.bnpb.go.id",
            "note": "",
            "_origin": "dibi",
        })
    if rows:
        print(f"[02] Merged {len(rows)} live DIBI rows.")
    return rows


def _feature(row: dict) -> dict | None:
    name = (row.get("kelurahan") or "").strip()
    placed = kel.centroid(name)
    if placed is None:
        print(f"[02] WARN unknown kelurahan '{name}' ({row.get('date')}) — dropped.")
        return None
    lng, lat, kecamatan = placed

    try:
        d = datetime.strptime(row["date"].strip(), "%Y-%m-%d").date()
    except (ValueError, KeyError):
        print(f"[02] WARN bad date '{row.get('date')}' for {name} — dropped.")
        return None

    depth_raw = str(row.get("depth_cm") or "").strip()
    depth = int(depth_raw) if depth_raw.isdigit() else None
    source_url = (row.get("source_url") or "").strip() or None
    note = (row.get("note") or "").strip() or None

    fid = f"smd-{d.isoformat()}-{name.lower().replace(' ', '-')}"
    return {
        "type": "Feature",
        "geometry": {"type": "Point", "coordinates": [round(lng, 5), round(lat, 5)]},
        "properties": {
            "id": fid,
            "date": d.isoformat(),
            "year": d.year,
            "month": d.month,
            "ym": _month_index(d),
            "kelurahan": name,
            "kecamatan": kecamatan,
            "depth_cm": depth,
            "precision": "kelurahan",
            "source": (row.get("source") or "DIBI BNPB").strip(),
            "source_url": source_url,
            "note": note,
        },
    }


def main() -> int:
    rows = _parse_seed() + _parse_raw_dibi()

    features: list[dict] = []
    seen: set[tuple[str, str]] = set()
    for row in rows:
        key = (row.get("date", "").strip(), (row.get("kelurahan") or "").strip().lower())
        if key in seen:
            continue
        seen.add(key)
        feat = _feature(row)
        if feat:
            features.append(feat)

    features.sort(key=lambda f: f["properties"]["date"])

    fc = {
        "type": "FeatureCollection",
        "metadata": {
            "city": "samarinda",
            "generated_at": datetime.now().astimezone().isoformat(timespec="seconds"),
            "count": len(features),
            "precision_note": (
                "Titik adalah centroid kelurahan (precision: kelurahan), "
                "bukan koordinat GPS presisi. Sumber: DIBI BNPB + kurasi berita lokal."
            ),
            "sources": ["DIBI BNPB", "Kaltim Post", "Tribun Kaltim", "Antara Kaltim"],
        },
        "features": features,
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(fc, ensure_ascii=False, indent=1), encoding="utf-8")
    span = ""
    if features:
        span = f" ({features[0]['properties']['date']} → {features[-1]['properties']['date']})"
    print(f"[02] Wrote {len(features)} events → {OUT.relative_to(ROOT.parent)}{span}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
