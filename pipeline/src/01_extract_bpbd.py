#!/usr/bin/env python3
"""
01 — Extract flood rows from BPBD Kota Samarinda's official yearly recap PDFs.

BPBD publishes "Rekapitulasi Kejadian Bencana" tables per month. This step
downloads them and writes every flood / inundation row, verbatim, to
data/extracted/bpbd_flood_rows.csv. That file is *evidence*: a person reads it
and transcribes located events into data/seed/samarinda_events.csv. The
locations in the table are free text, so turning them into map points is a
deliberate human step, not something this script guesses.
"""

from __future__ import annotations

import csv
import re

import pdfplumber

from common import EXTRACTED, RAW, fetch, log, utf8_stdout

BPBD_RECAPS = (
    "https://bpbd.samarindakota.go.id/storage/Unduhan/2025-12/13/5219d41a-d84e-11f0-8666-88d7f6ae79f3.pdf",
    "https://bpbd.samarindakota.go.id/storage/Unduhan/2025-12/13/de205c18-d84e-11f0-aec5-88d7f6ae79f3.pdf",
)
FLOOD = re.compile(r"banjir|genangan", re.I)
YEAR = re.compile(r"TAHUN\s+(\d{4})")


def flood_rows(pdf_path):
    """Yield (year, page, cells) for table rows whose type column mentions a flood."""
    with pdfplumber.open(pdf_path) as pdf:
        year = None
        for page_no, page in enumerate(pdf.pages, 1):
            match = YEAR.search((page.extract_text() or "")[:300])
            year = match.group(1) if match else year
            for table in page.extract_tables():
                for raw in table:
                    cells = [(c or "").replace("\n", " ").strip() for c in raw]
                    if len(cells) < 5 or cells[0].lower().startswith("rekapitulasi"):
                        continue
                    if FLOOD.search(" ".join(cells[2:4])):
                        yield year, page_no, cells


def main() -> int:
    utf8_stdout()
    EXTRACTED.mkdir(parents=True, exist_ok=True)
    out = EXTRACTED / "bpbd_flood_rows.csv"
    total = 0
    with out.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["source_url", "year", "page", "date", "time", "type", "location", "details"])
        for url in BPBD_RECAPS:
            pdf = fetch(url, RAW / "bpbd" / url.rsplit("/", 1)[-1])
            count = 0
            years = set()
            for year, page, c in flood_rows(pdf):
                years.add(year)
                details = " / ".join(x for x in c[5:] if x and x != "-")
                writer.writerow([url, year, page, c[1], c[2], c[3], c[4], details])
                count += 1
            total += count
            log("01", f"{url.rsplit('/', 1)[-1][:8]}… covers {sorted(y for y in years if y)} → {count} flood rows")
    log("01", f"{total} rows → {out.relative_to(EXTRACTED.parents[1])}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
