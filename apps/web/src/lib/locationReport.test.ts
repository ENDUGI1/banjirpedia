import { describe, expect, it } from "vitest";
import type { EventCollection, FloodEvent } from "./events";
import { buildLocationReport, hazardAt, nearestEvent, type HazardProps, type KelurahanProps } from "./locationReport";
import type { AreaCollection } from "./geo";

const sq = (x0: number, y0: number, s: number) =>
  [[x0, y0], [x0 + s, y0], [x0 + s, y0 + s], [x0, y0 + s], [x0, y0]] as [number, number][];

const kelurahan: AreaCollection<KelurahanProps> = {
  type: "FeatureCollection",
  features: [{ type: "Feature", geometry: { type: "Polygon", coordinates: [sq(0, 0, 1)] }, properties: { name: "A", kecamatan: "K" } }],
};
// Nested zones: rendah is the big square, tinggi a small one inside it.
const hazard: AreaCollection<HazardProps> = {
  type: "FeatureCollection",
  features: [
    { type: "Feature", geometry: { type: "Polygon", coordinates: [sq(0, 0, 1)] }, properties: { level: "rendah" } },
    { type: "Feature", geometry: { type: "Polygon", coordinates: [sq(0.4, 0.4, 0.2)] }, properties: { level: "tinggi" } },
  ],
};
const ev = (id: string, lng: number, lat: number, date: string): EventCollection["features"][number] => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lng, lat] },
  properties: { id, event_id: id, date, year: Number(date.slice(0, 4)), kelurahan: "A", kecamatan: "K" } as FloodEvent,
});
const events: EventCollection = {
  type: "FeatureCollection",
  features: [ev("near", 0.5, 0.52, "2024-01-01"), ev("far", 0.9, 0.9, "2023-01-01")],
};

describe("hazardAt", () => {
  it("returns the most severe zone containing the point", () => {
    expect(hazardAt(hazard, [0.5, 0.5])).toBe("tinggi");
    expect(hazardAt(hazard, [0.1, 0.1])).toBe("rendah");
  });
  it("is null outside every zone or without data", () => {
    expect(hazardAt(hazard, [5, 5])).toBeNull();
    expect(hazardAt(null, [0.5, 0.5])).toBeNull();
  });
});

describe("nearestEvent", () => {
  it("finds the closest recorded location", () => {
    expect(nearestEvent(events, [0.5, 0.5])?.event.id).toBe("near");
  });
  it("is null with no events", () => {
    expect(nearestEvent(null, [0.5, 0.5])).toBeNull();
  });
});

describe("buildLocationReport", () => {
  it("combines kelurahan, hazard, history and nearest event", () => {
    const r = buildLocationReport([0.5, 0.5], { kelurahan, hazard, events }, { from: 2023, to: 2024 });
    expect(r.kelurahan?.name).toBe("A");
    expect(r.hazard).toBe("tinggi");
    expect(r.history?.events).toHaveLength(2);
    expect(r.nearest?.event.id).toBe("near");
  });
  it("reports an outside point without kelurahan or history", () => {
    const r = buildLocationReport([5, 5], { kelurahan, hazard, events }, { from: 2023, to: 2024 });
    expect(r.kelurahan).toBeNull();
    expect(r.history).toBeNull();
    expect(r.hazard).toBeNull();
  });
});
