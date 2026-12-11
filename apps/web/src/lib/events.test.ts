import { describe, expect, it } from "vitest";
import {
  buildHistogram,
  depthLabel,
  kelurahanHistory,
  monthIndexNow,
  rankKelurahan,
  recencyOf,
  summarizeEvents,
  toMonthIndex,
  type FloodEvent,
} from "./events";

const ev = (
  date: string,
  kelurahan: string,
  opts: Partial<Pick<FloodEvent, "event_id" | "depth_min_cm" | "depth_max_cm">> = {},
): FloodEvent => {
  const [y, m] = date.split("-").map(Number) as [number, number];
  return {
    id: `${date}-${kelurahan}`,
    event_id: opts.event_id ?? date,
    date,
    year: y,
    month: m,
    ym: toMonthIndex(y, m),
    kind: "banjir",
    kelurahan,
    kecamatan: "X",
    precision: "kelurahan",
    place: null,
    depth_min_cm: opts.depth_min_cm ?? null,
    depth_max_cm: opts.depth_max_cm ?? null,
    affected: null,
    event_total: null,
    source: "BPBD Kota Samarinda",
    source_url: "https://example.test",
    note: null,
  };
};

describe("month index", () => {
  it("matches the pipeline's year*12 + month-1", () => {
    expect(toMonthIndex(2024, 1)).toBe(2024 * 12);
    expect(toMonthIndex(2024, 12)).toBe(2024 * 12 + 11);
    expect(monthIndexNow(new Date(2026, 6, 13))).toBe(toMonthIndex(2026, 7));
  });
});

describe("recencyOf", () => {
  const now = toMonthIndex(2026, 7);
  it.each([
    [now, "awas"],
    [now - 12, "awas"],
    [now - 13, "siaga"],
    [now - 36, "siaga"],
    [now - 37, "lama"],
  ])("ym %i → %s", (ym, expected) => {
    expect(recencyOf(ym, now)).toBe(expected);
  });
});

describe("depthLabel", () => {
  it.each([
    [{ depth_min_cm: 30, depth_max_cm: 60 }, "30–60 cm"],
    [{ depth_min_cm: null, depth_max_cm: 170 }, "hingga 170 cm"],
    [{ depth_min_cm: 40, depth_max_cm: 40 }, "40 cm"],
    [{ depth_min_cm: 25, depth_max_cm: null }, "25 cm"],
    [{ depth_min_cm: null, depth_max_cm: null }, null],
  ])("%o → %s", (input, expected) => {
    expect(depthLabel(input)).toBe(expected);
  });
});

describe("buildHistogram", () => {
  it("counts distinct events per month, not map points", () => {
    const min = toMonthIndex(2024, 1);
    const bins = buildHistogram(
      [
        ev("2024-01-05", "A", { event_id: "e1" }),
        ev("2024-01-05", "B", { event_id: "e1" }), // same event, second location
        ev("2024-01-20", "C", { event_id: "e2" }),
        ev("2024-03-01", "A", { event_id: "e3" }),
      ],
      min,
      min + 3,
      min + 3,
    );
    expect(bins.map((b) => b.count)).toEqual([2, 0, 1, 0]);
  });
});

describe("kelurahanHistory", () => {
  const all = [
    ev("2021-02-01", "A", { depth_max_cm: 50 }),
    ev("2024-01-11", "A", { event_id: "big", depth_max_cm: 80 }),
    ev("2024-01-11", "A", { event_id: "big", depth_max_cm: 110 }), // deeper location, same event
    ev("2023-05-01", "B", { depth_max_cm: 90 }),
    ev("2024-02-02", "A"),
  ];
  const h = kelurahanHistory(all, "A", 2020, 2024);

  it("lists each event once, newest first, keeping its deepest location", () => {
    expect(h.events.map((e) => e.date)).toEqual(["2024-02-02", "2024-01-11", "2021-02-01"]);
    expect(h.events[1]?.depth_max_cm).toBe(110);
  });
  it("counts events per year across the full span", () => {
    expect(h.perYear.map((y) => y.count)).toEqual([0, 1, 0, 0, 2]);
  });
  it("ignores unknown depths for the deepest value", () => {
    expect(h.deepestCm).toBe(110);
  });
});

describe("summarizeEvents", () => {
  it("handles empty input", () => {
    expect(summarizeEvents([])).toEqual({ events: 0, locations: 0, kelurahan: 0, fromYear: null, toYear: null });
  });
  it("separates events, locations and kelurahan", () => {
    expect(
      summarizeEvents([
        ev("2020-01-01", "A", { event_id: "e1" }),
        ev("2020-01-01", "B", { event_id: "e1" }),
        ev("2025-01-01", "A", { event_id: "e2" }),
      ]),
    ).toEqual({ events: 2, locations: 3, kelurahan: 2, fromYear: 2020, toYear: 2025 });
  });
});


describe("rankKelurahan", () => {
  it("orders by distinct events, then recency, and links the newest location", () => {
    const rows = [
      ev("2023-01-01", "A", { event_id: "a1" }),
      ev("2023-01-01", "A", { event_id: "a1" }), // same event twice
      ev("2024-05-01", "A", { event_id: "a2" }),
      ev("2022-01-01", "B", { event_id: "b1" }),
      ev("2025-01-01", "C", { event_id: "c1" }),
    ];
    const ranked = rankKelurahan(rows, 3);
    expect(ranked.map((r) => [r.kelurahan, r.events])).toEqual([["A", 2], ["C", 1], ["B", 1]]);
    expect(ranked[0]?.latest.date).toBe("2024-05-01");
  });
});
