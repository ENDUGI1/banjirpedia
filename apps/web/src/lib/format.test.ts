import { describe, expect, it } from "vitest";
import { formatDateID, formatDMS, labelYm } from "./format";

describe("formatDateID", () => {
  it("formats ISO dates in Indonesian", () => {
    expect(formatDateID("2024-03-15")).toBe("15 Maret 2024");
    expect(formatDateID("2025-11-24")).toBe("24 November 2025");
  });
  it("returns malformed input unchanged", () => {
    expect(formatDateID("2024-13-01")).toBe("2024-13-01");
    expect(formatDateID("nope")).toBe("nope");
  });
});

describe("labelYm", () => {
  it("renders short month + year", () => {
    expect(labelYm(2020 * 12)).toBe("Jan 2020");
    expect(labelYm(2026 * 12 + 6)).toBe("Jul 2026");
  });
});

describe("formatDMS", () => {
  it("prints chart-margin style degrees and minutes", () => {
    expect(formatDMS(117 + 10 / 60, "lng")).toBe("117°10′E");
    expect(formatDMS(-0.5, "lat")).toBe("0°30′S");
  });
  it("rounds minutes rather than truncating", () => {
    expect(formatDMS(117 + 9.99 / 60, "lng")).toBe("117°10′E");
  });
  it("carries rounding into the degree", () => {
    expect(formatDMS(116.9999, "lng")).toBe("117°00′E");
  });
  it("adds seconds on request", () => {
    expect(formatDMS(-(0 + 29 / 60 + 45 / 3600), "lat", true)).toBe("0°29′45″S");
  });
});
