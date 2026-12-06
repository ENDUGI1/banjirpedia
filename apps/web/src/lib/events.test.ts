import { describe, expect, it } from "vitest";
import {
  buildHistogram,
  kelurahanHistory,
  monthIndexNow,
  recencyOf,
  summarizeEvents,
  toMonthIndex,
  type FloodEvent,
} from "./events";

const ev = (date: string, kelurahan: string, depth: number | null = null): FloodEvent => {
  const [y, m] = date.split("-").map(Number) as [number, number];
  return {
    id: `${date}-${kelurahan}`,
    date,
    year: y,
    month: m,
    ym: toMonthIndex(y, m),
    kelurahan,
    kecamatan: "X",
    depth_cm: depth,
    precision: "kelurahan",
    source: "DIBI BNPB",
    source_url: null,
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
    [toMonthIndex(2026, 7), "awas"],
    [now - 12, "awas"],
    [now - 13, "siaga"],
    [now - 36, "siaga"],
    [now - 37, "lama"],
  ])("ym %i → %s", (ym, expected) => {
    expect(recencyOf(ym, now)).toBe(expected);
  });
});

describe("buildHistogram", () => {
  it("emits one bin per month, including empty ones", () => {
    const min = toMonthIndex(2024, 1);
    const bins = buildHistogram([ev("2024-01-05", "A"), ev("2024-01-20", "B"), ev("2024-03-01", "A")], min, min + 3, min + 3);
    expect(bins.map((b) => b.count)).toEqual([2, 0, 1, 0]);
    expect(bins.every((b) => b.recency === "awas")).toBe(true);
  });
});

describe("kelurahanHistory", () => {
  const all = [ev("2021-02-01", "A", 50), ev("2024-01-11", "A", 110), ev("2023-05-01", "B", 90), ev("2024-02-02", "A")];
  const h = kelurahanHistory(all, "A", 2020, 2024);

  it("keeps only the kelurahan, newest first", () => {
    expect(h.events.map((e) => e.date)).toEqual(["2024-02-02", "2024-01-11", "2021-02-01"]);
    expect(h.latest?.date).toBe("2024-02-02");
  });
  it("counts per year across the full span", () => {
    expect(h.perYear).toEqual([
      { year: 2020, count: 0 },
      { year: 2021, count: 1 },
      { year: 2022, count: 0 },
      { year: 2023, count: 0 },
      { year: 2024, count: 2 },
    ]);
  });
  it("ignores unknown depths for the deepest value", () => {
    expect(h.deepestCm).toBe(110);
  });
});

describe("summarizeEvents", () => {
  it("handles empty input", () => {
    expect(summarizeEvents([])).toEqual({ count: 0, kelurahan: 0, fromYear: null, toYear: null });
  });
  it("counts unique kelurahan and the year span", () => {
    expect(summarizeEvents([ev("2020-01-01", "A"), ev("2025-01-01", "B"), ev("2022-01-01", "A")])).toEqual({
      count: 3,
      kelurahan: 2,
      fromYear: 2020,
      toYear: 2025,
    });
  });
});
