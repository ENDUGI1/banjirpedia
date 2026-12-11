import { describe, expect, it } from "vitest";
import { contains, distanceM, featureAt, formatDistance, type AreaCollection } from "./geo";

const square = (x0: number, y0: number, size: number) => [
  [x0, y0],
  [x0 + size, y0],
  [x0 + size, y0 + size],
  [x0, y0 + size],
  [x0, y0],
] as [number, number][];

describe("contains", () => {
  const donut = { type: "Polygon" as const, coordinates: [square(0, 0, 10), square(4, 4, 2)] };

  it("finds points inside the outer ring", () => {
    expect(contains(donut, [1, 1])).toBe(true);
  });
  it("excludes points in a hole", () => {
    expect(contains(donut, [5, 5])).toBe(false);
  });
  it("excludes points outside", () => {
    expect(contains(donut, [11, 5])).toBe(false);
  });
  it("handles multipolygons", () => {
    const multi = { type: "MultiPolygon" as const, coordinates: [[square(0, 0, 1)], [square(5, 5, 1)]] };
    expect(contains(multi, [5.5, 5.5])).toBe(true);
    expect(contains(multi, [3, 3])).toBe(false);
  });
});

describe("featureAt", () => {
  const fc: AreaCollection<{ name: string }> = {
    type: "FeatureCollection",
    features: [
      { type: "Feature", geometry: { type: "Polygon", coordinates: [square(0, 0, 1)] }, properties: { name: "A" } },
      { type: "Feature", geometry: { type: "Polygon", coordinates: [square(1, 0, 1)] }, properties: { name: "B" } },
    ],
  };
  it("returns the containing feature", () => {
    expect(featureAt(fc, [1.5, 0.5])?.properties.name).toBe("B");
  });
  it("returns null outside every feature, or without data", () => {
    expect(featureAt(fc, [9, 9])).toBeNull();
    expect(featureAt(null, [0.5, 0.5])).toBeNull();
  });
});

describe("distanceM", () => {
  it("is ~111 km per degree of latitude", () => {
    expect(distanceM([117, 0], [117, 1])).toBeCloseTo(111_195, -2);
  });
  it("is zero for the same point", () => {
    expect(distanceM([117.15, -0.5], [117.15, -0.5])).toBe(0);
  });
});

describe("formatDistance", () => {
  it.each([
    [42, "40 m"],
    [855, "860 m"],
    [2440, "2,4 km"],
  ])("%d m → %s", (m, expected) => {
    expect(formatDistance(m)).toBe(expected);
  });
});
