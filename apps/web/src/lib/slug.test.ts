import { describe, expect, it } from "vitest";
import { slugify } from "./slug";
import { areaPath, fitFrame } from "./svgMap";

describe("slugify", () => {
  it.each([
    ["Sungai Pinang Dalam", "sungai-pinang-dalam"],
    ["Budaya Pampang", "budaya-pampang"],
    ["  Baqa ", "baqa"],
    ["Sempaja Timur (lama)", "sempaja-timur-lama"],
  ])("%s → %s", (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });
});

describe("svg map", () => {
  const square = {
    type: "Polygon" as const,
    coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]] as [number, number][]],
  };
  it("fits the shape inside the padded box with north up", () => {
    const f = fitFrame(square, 120, Infinity, 10);
    expect(f.project([0, 1])).toEqual([10, 10]); // north-west corner at top-left
    const [x, y] = f.project([1, 0]);
    expect(x).toBeCloseTo(110);
    expect(y).toBeCloseTo(f.height - 10);
  });
  it("respects a height limit while keeping proportions", () => {
    const tall = { type: "Polygon" as const, coordinates: [[[0, 0], [1, 0], [1, 4], [0, 4], [0, 0]] as [number, number][]] };
    const f = fitFrame(tall, 400, 200, 0);
    expect(f.height).toBe(200);
    expect(f.width).toBe(50);
  });
  it("draws closed rings", () => {
    expect(areaPath(square, fitFrame(square, 120))).toMatch(/^M.*Z$/);
  });
});
