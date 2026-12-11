import { describe, expect, it } from "vitest";
import { monthlyTotals, type RainfallData } from "./rainfall";

const data: RainfallData = {
  source: "test",
  last_day: "2024-02-29",
  months: [
    { ym: 100, total_mm: 210.5, max_day_mm: 60, wet_days: 18 },
    { ym: 101, total_mm: 95, max_day_mm: 30, wet_days: 9 },
  ],
  events: {},
};

describe("monthlyTotals", () => {
  it("aligns totals to the window and marks missing months null", () => {
    expect(monthlyTotals(data, 99, 102)).toEqual([null, 210.5, 95, null]);
  });
  it("returns all-null when there is no data", () => {
    expect(monthlyTotals(null, 1, 3)).toEqual([null, null, null]);
  });
});
