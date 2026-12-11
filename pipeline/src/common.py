"""Shared paths and helpers for the pipeline steps."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import requests

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"  # downloads; gitignored, re-fetchable
SEED = ROOT / "data" / "seed"  # hand-curated inputs, committed
EXTRACTED = ROOT / "data" / "extracted"  # machine-extracted evidence, committed for review
PROCESSED = ROOT / "data" / "processed"  # intermediate outputs, committed
WEB_DATA = ROOT.parent / "apps" / "web" / "public" / "data" / "samarinda"  # served by the app

USER_AGENT = "banjirpedia-pipeline/0.2 (open data portfolio project)"


def utf8_stdout() -> None:
    """Windows consoles default to cp1252; keep output UTF-8."""
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")


def log(step: str, message: str) -> None:
    print(f"[{step}] {message}")


def fetch(url: str, dest: Path, *, params: dict | None = None, data: dict | None = None,
          force: bool = False, timeout: int = 180) -> Path:
    """Download once into `dest` (cached). POST when `data` is given."""
    if dest.exists() and not force:
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    headers = {"User-Agent": USER_AGENT}
    if data is not None:
        resp = requests.post(url, data=data, headers=headers, timeout=timeout)
    else:
        resp = requests.get(url, params=params, headers=headers, timeout=timeout, stream=True)
    resp.raise_for_status()
    with dest.open("wb") as f:
        for chunk in resp.iter_content(chunk_size=1 << 16):
            f.write(chunk)
    return dest


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, obj: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def round_coords(coords: Any, ndigits: int = 5) -> Any:
    """Round nested GeoJSON coordinates (~1 m at 5 decimals) to keep files small."""
    if isinstance(coords, (int, float)):
        return round(coords, ndigits)
    return [round_coords(c, ndigits) for c in coords]
