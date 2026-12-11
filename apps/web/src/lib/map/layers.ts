/**
 * Data-layer registry. Layer specs are plain data built here; the map code only
 * iterates them. New layers are added to a group, not wired by hand.
 */
import type { ExpressionSpecification, LayerSpecification } from "maplibre-gl";
import { RECENCY_MONTHS } from "../events";
import { PALETTE } from "../theme";

export const SOURCE = { events: "events", hazard: "hazard", kelurahan: "kelurahan" } as const;

export const LAYER = {
  hazardFill: "hazard-fill",
  hazardLine: "hazard-line",
  kelurahanLine: "kelurahan-line",
  kelurahanFocus: "kelurahan-focus",
  eventsRing: "events-ring",
  events: "events-circles",
  selected: "events-selected",
} as const;

/** Layers toggled together by the legend. */
export const LAYER_GROUPS = {
  events: [LAYER.eventsRing, LAYER.events, LAYER.selected],
  hazard: [LAYER.hazardFill, LAYER.hazardLine],
  kelurahan: [LAYER.kelurahanLine],
} as const;

export type LayerGroup = keyof typeof LAYER_GROUPS;

/** Layers the timeline window filters. */
export const TIME_FILTERED = [LAYER.eventsRing, LAYER.events] as const;

export const HAZARD_OPACITY = { tinggi: 0.2, sedang: 0.11, rendah: 0.05 } as const;

export function recencyColor(nowYm: number): ExpressionSpecification {
  const age: ExpressionSpecification = ["-", nowYm, ["get", "ym"]];
  return [
    "case",
    [">", age, RECENCY_MONTHS.siaga], PALETTE.water,
    [">", age, RECENCY_MONTHS.awas], PALETTE.siaga,
    PALETTE.awas,
  ];
}

const isGps: ExpressionSpecification = ["==", ["get", "precision"], "titik"];

/** Marker size follows the recorded maximum depth; unknown depth sits mid-scale. */
const depthRadius = (atZ9: [number, number], atZ14: [number, number], extra = 0): ExpressionSpecification => {
  const depth: ExpressionSpecification = ["coalesce", ["get", "depth_max_cm"], 60];
  return [
    "interpolate", ["linear"], ["zoom"],
    9, ["interpolate", ["linear"], depth, 30, atZ9[0] + extra, 170, atZ9[1] + extra],
    14, ["interpolate", ["linear"], depth, 30, atZ14[0] + extra, 170, atZ14[1] + extra],
  ];
};

export function hazardLayers(): LayerSpecification[] {
  return [
    {
      id: LAYER.hazardFill,
      type: "fill",
      source: SOURCE.hazard,
      paint: {
        "fill-color": PALETTE.water,
        "fill-opacity": [
          "match", ["get", "level"],
          "tinggi", HAZARD_OPACITY.tinggi,
          "sedang", HAZARD_OPACITY.sedang,
          HAZARD_OPACITY.rendah,
        ],
      },
    },
    {
      id: LAYER.hazardLine,
      type: "line",
      source: SOURCE.hazard,
      filter: ["==", ["get", "level"], "tinggi"],
      paint: { "line-color": PALETTE.water, "line-opacity": 0.45, "line-width": 0.6 },
    },
  ];
}

export function kelurahanLayers(): LayerSpecification[] {
  return [
    {
      id: LAYER.kelurahanLine,
      type: "line",
      source: SOURCE.kelurahan,
      paint: { "line-color": PALETTE.silt, "line-opacity": 0.28, "line-width": 0.7, "line-dasharray": [3, 2] },
    },
    {
      // The selected event's kelurahan — shows the area a kelurahan-level point stands for.
      id: LAYER.kelurahanFocus,
      type: "line",
      source: SOURCE.kelurahan,
      filter: ["==", ["get", "name"], ""],
      paint: { "line-color": PALETTE.text, "line-opacity": 0.8, "line-width": 1.4 },
    },
  ];
}

export function eventLayers(nowYm: number): LayerSpecification[] {
  const color = recencyColor(nowYm);
  return [
    {
      // Outer ring on GPS points only: the chart "sounding" mark.
      id: LAYER.eventsRing,
      type: "circle",
      source: SOURCE.events,
      filter: isGps,
      paint: {
        "circle-radius": depthRadius([3, 6.5], [5, 11], 4),
        "circle-color": "transparent",
        "circle-stroke-color": color,
        "circle-stroke-width": 1,
        "circle-stroke-opacity": 0.5,
      },
    },
    {
      // Solid = BPBD GPS point. Hollow = placed by kelurahan only (approximate).
      id: LAYER.events,
      type: "circle",
      source: SOURCE.events,
      paint: {
        "circle-radius": depthRadius([3, 6.5], [5, 11]),
        "circle-color": color,
        "circle-opacity": ["case", isGps, 1, 0.18],
        "circle-stroke-color": ["case", isGps, PALETTE.ink, color],
        "circle-stroke-width": ["case", isGps, 1.5, 2],
      },
    },
    {
      id: LAYER.selected,
      type: "circle",
      source: SOURCE.events,
      filter: ["==", ["get", "id"], ""],
      paint: {
        "circle-radius": depthRadius([3, 6.5], [5, 11], 8),
        "circle-color": "transparent",
        "circle-stroke-color": PALETTE.text,
        "circle-stroke-width": 1.5,
      },
    },
  ];
}

export function timeWindowFilter(startYm: number, endYm: number): ExpressionSpecification {
  return ["all", [">=", ["get", "ym"], startYm], ["<=", ["get", "ym"], endYm]];
}

export function selectedFilter(id: string | null): ExpressionSpecification {
  return ["==", ["get", "id"], id ?? ""];
}

export function kelurahanFilter(name: string | null): ExpressionSpecification {
  return ["==", ["get", "name"], name ?? ""];
}
