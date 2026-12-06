import { describe, expect, it } from "vitest";
import { intensityFromCode, pickNearestStep, toWeatherState, unavailableState } from "./bmkg";

describe("intensityFromCode", () => {
  it.each([
    [0, "cerah"],
    [3, "cerah"],
    [45, "cerah"],
    [60, "ringan"],
    [80, "ringan"],
    [61, "sedang"],
    [63, "lebat"],
    [95, "lebat"],
    [97, "lebat"],
  ])("code %i → %s", (code, expected) => {
    expect(intensityFromCode(code)).toBe(expected);
  });
});

describe("pickNearestStep", () => {
  const steps = [
    { local_datetime: "2026-07-13 18:00:00", weather: 1 },
    { local_datetime: "2026-07-13 21:00:00", weather: 60 },
    { local_datetime: "2026-07-14 00:00:00", weather: 63 },
  ];
  it("chooses the step closest to now", () => {
    expect(pickNearestStep(steps, Date.parse("2026-07-13 21:40:00"))?.weather).toBe(60);
  });
  it("falls back to the first step when no timestamp parses", () => {
    expect(pickNearestStep([{ weather: 3 }])?.weather).toBe(3);
  });
  it("returns null for no steps", () => {
    expect(pickNearestStep([])).toBeNull();
  });
});

describe("toWeatherState", () => {
  const now = Date.parse("2026-07-13 21:10:00");
  it("normalises a BMKG payload", () => {
    const state = toWeatherState(
      {
        data: [
          {
            lokasi: { desa: "Teluk Lerong Ilir" },
            cuaca: [[{ local_datetime: "2026-07-13 21:00:00", weather: 61, weather_desc: "Hujan Sedang", t: 25, hu: 92 }]],
          },
        ],
      },
      "Samarinda",
      now,
    );
    expect(state).toMatchObject({
      intensity: "sedang",
      description: "Hujan Sedang",
      tempC: 25,
      humidity: 92,
      area: "Teluk Lerong Ilir",
    });
  });
  it("returns null when there is nothing usable", () => {
    expect(toWeatherState({ data: [] }, "Samarinda", now)).toBeNull();
  });
  it("falls back to the city name for the area", () => {
    expect(toWeatherState({ data: [{ cuaca: [[{ weather: 0 }]] }] }, "Samarinda", now)?.area).toBe("Samarinda");
  });
});

describe("unavailableState", () => {
  it("is flagged and unknown", () => {
    expect(unavailableState("timeout")).toMatchObject({ intensity: "unknown", unavailable: true, description: "timeout" });
  });
});
