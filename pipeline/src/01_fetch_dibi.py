#!/usr/bin/env python3
"""
01 — Fetch historical flood events for Samarinda from DIBI BNPB.

DIBI (Data Informasi Bencana Indonesia, https://dibi.bnpb.go.id) is the national
disaster record. Its public exports are reported at kabupaten/kota granularity
and the schema drifts between years — the classic "messy government data" story.

This script *attempts* the live pull and writes whatever it gets to
    data/raw/dibi_samarinda.json   (gitignored — re-fetchable, not authoritative)

If the source is unreachable or rate-limits (common), it exits 0 with a note so
the pipeline continues: the committed, curated seed in data/seed/ remains the
authoritative input for 02_clean_events.py. Nothing here is invented — when DIBI
responds, its rows are merged in 02 and de-duplicated against the seed.

Usage:  python src/01_fetch_dibi.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import requests

# Windows consoles default to cp1252; keep pipeline output UTF-8 everywhere.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "data" / "raw"

# Kalimantan Timur = province 64, Samarinda = kota 72. DIBI filters on these.
DIBI_ENDPOINT = "https://dibi.bnpb.go.id/xdibi2020/rekap_xdibi"
PARAMS = {
    "th1": "2020",
    "th2": "2026",
    "jn": "1",          # jenis bencana: banjir
    "pr": "64",         # provinsi
    "kb": "72",         # kabupaten/kota
    "list": "1",
}
TIMEOUT = 20


def main() -> int:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    out = RAW_DIR / "dibi_samarinda.json"

    print(f"[01] Requesting DIBI BNPB (banjir, Samarinda 2020–2026)…")
    try:
        resp = requests.get(
            DIBI_ENDPOINT,
            params=PARAMS,
            timeout=TIMEOUT,
            headers={"User-Agent": "banjirpedia-pipeline/0.1 (+portfolio)"},
        )
        resp.raise_for_status()
        # DIBI sometimes returns HTML around the payload; keep the raw body and
        # let 02 attempt structured parsing, so we never silently drop data.
        payload = {"status": "ok", "url": resp.url, "body": resp.text}
        out.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
        print(f"[01] Saved raw response → {out.relative_to(ROOT)} ({len(resp.text)} bytes)")
        return 0
    except requests.RequestException as exc:
        note = {
            "status": "unavailable",
            "reason": str(exc),
            "note": (
                "DIBI unreachable at build time. Pipeline continues on the "
                "committed curated seed (data/seed/). See README §Data limitations."
            ),
        }
        out.write_text(json.dumps(note, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"[01] DIBI unavailable ({exc.__class__.__name__}). "
              f"Wrote note → {out.relative_to(ROOT)}. Continuing on seed.")
        return 0


if __name__ == "__main__":
    sys.exit(main())
