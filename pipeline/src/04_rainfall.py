#!/usr/bin/env python3
"""
04 — Rainfall history for Samarinda from the Open-Meteo archive (free, no key).

Open-Meteo's archive is ERA5 reanalysis: a ~25 km grid, so it describes rain over
the city and its upstream catchment, not one street's rain gauge. That is the right
scale for "was it a very wet week?", and the wrong one for exact millimetres.

Output: ../apps/web/public/data/samarinda/rainfall.json
  months: monthly totals (feeds the timeline)
  events: rain on the flood day and the three days up to it, per recorded event
"""

from __future__ import annotations

from collections import defaultdict
from datetime import date, timedelta

from common import RAW, WEB_DATA, fetch, log, read_json, utf8_stdout, write_json

ARCHIVE = "https://archive-api.open-meteo.com/v1/archive"
CENTRE = (-0.49, 117.15)  # central Samarinda
START = date(2020, 1, 1)
ARCHIVE_LAG_DAYS = 6  # the archive trails real time by about five days


def main() -> int:
    utf8_stdout()
    end = date.today() - timedelta(days=ARCHIVE_LAG_DAYS)
    raw = fetch(
        ARCHIVE,
        RAW / f"openmeteo_{START.isoformat()}_{end.isoformat()}.json",
        params={
            "latitude": CENTRE[0],
            "longitude": CENTRE[1],
            "start_date": START.isoformat(),
            "end_date": end.isoformat(),
            "daily": "precipitation_sum",
            "timezone": "Asia/Makassar",
        },
    )
    daily = read_json(raw)["daily"]
    rain = {date.fromisoformat(d): (mm or 0.0) for d, mm in zip(daily["time"], daily["precipitation_sum"])}

    months: dict[int, dict] = defaultdict(lambda: {"total_mm": 0.0, "max_day_mm": 0.0, "wet_days": 0})
    for day, mm in rain.items():
        m = months[day.year * 12 + day.month - 1]
        m["total_mm"] += mm
        m["max_day_mm"] = max(m["max_day_mm"], mm)
        m["wet_days"] += mm >= 1.0

    events = {}
    for f in read_json(WEB_DATA / "events.geojson")["features"]:
        p = f["properties"]
        day = date.fromisoformat(p["date"])
        if p["event_id"] in events or day not in rain:
            continue
        window = [rain.get(day - timedelta(days=k), 0.0) for k in range(3)]
        events[p["event_id"]] = {"day_mm": round(rain[day], 1), "three_day_mm": round(sum(window), 1)}

    write_json(WEB_DATA / "rainfall.json", {
        "source": "Open-Meteo Historical Weather API (ERA5 reanalysis, ~25 km)",
        "location": {"lat": CENTRE[0], "lon": CENTRE[1]},
        "first_day": START.isoformat(),
        "last_day": end.isoformat(),
        "months": [
            {"ym": ym, "total_mm": round(v["total_mm"], 1), "max_day_mm": round(v["max_day_mm"], 1), "wet_days": v["wet_days"]}
            for ym, v in sorted(months.items())
        ],
        "events": events,
    })
    wettest = max(months.items(), key=lambda kv: kv[1]["total_mm"])
    log("04", f"{len(rain)} days ({START} → {end}); wettest month {wettest[0] // 12}-{wettest[0] % 12 + 1:02d} "
              f"{wettest[1]['total_mm']:.0f} mm; rain matched to {len(events)} events")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
