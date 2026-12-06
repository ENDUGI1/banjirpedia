import { describe, expect, it } from "vitest";
import { needsSeconds, pickStep, ticksBetween } from "./graticule";

describe("pickStep", () => {
  it("picks the densest round step within the tick budget", () => {
    expect(pickStep(1, 4)).toBe(1 / 4); // 15′ → 4 ticks
    expect(pickStep(0.2, 6)).toBe(1 / 30); // 2′ → 6 ticks
  });
  it("falls back to 1° for huge spans", () => {
    expect(pickStep(40, 4)).toBe(1);
  });
});

describe("ticksBetween", () => {
  it("lists exact multiples without float drift", () => {
    expect(ticksBetween(117.01, 117.26, 1 / 12)).toEqual([117.083333, 117.166667, 117.25]);
  });
  it("includes endpoints that land on a tick", () => {
    expect(ticksBetween(-0.5, -0.25, 0.25)).toEqual([-0.5, -0.25]);
  });
});

describe("needsSeconds", () => {
  it("is true only below one minute", () => {
    expect(needsSeconds(1 / 60)).toBe(false);
    expect(needsSeconds(1 / 120)).toBe(true);
  });
});
