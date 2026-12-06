/**
 * Data-layer registry. Layer specs are plain data built here; the map code only
 * iterates them. New layers are added to a group, not wired by hand.
 */
import type { ExpressionSpecification, LayerSpecification } from "maplibre-gl";
import { RECENCY_MONTHS } from "../events";
import { PALETTE } from "../theme";

export const SOURCE = { events: "events", hazard: "hazard" } as const;

export const LAYER = {
  hazardFill: "hazard-fill",
  hazardLine: "hazard-line",
  eventsRing: "events-ring",
  events: "events-circles",
  selected: "events-selected",
} as const;

/** Layers toggled together by the legend. */
export const LAYER_GROUPS = {
  events: [LAYER.eventsRing, LAYER.events, LAYER.selected],
  hazard: [LAYER.hazardFill, LAYER.hazardLine],
} as const;

export type LayerGroup = keyof typeof LAYER_GROUPS;

/** Layers the timeline window filters. */
export const TIME_FILTERED = [LAYER.eventsRing, LAYER.events] as const;

export const HAZARD_OPACITY = { tinggi: 0.3, sedang: 0.17, rendah: 0.08 } as const;

export function recencyColor(nowYm: number): ExpressionSpecification {
  const age: ExpressionSpecification = ["-", nowYm, ["get", "ym"]];
  return [
    "case",
    [">", age, RECENCY_MONTHS.siaga], PALETTE.water,
    [">", age, RECENCY_MONTHS.awas], PALETTE.siaga,
    PALETTE.awas,
  ];
}

/** Marker size follows recorded depth; unknown depth sits mid-scale. */
const depthRadius = (atZ9: [number, number], atZ14: [number, number], extra = 0): ExpressionSpecification => {
  const depth: ExpressionSpecification = ["coalesce", ["get", "depth_cm"], 70];
  return [
    "interpolate", ["linear"], ["zoom"],
    9, ["interpolate", ["linear"], depth, 40, atZ9[0] + extra, 120, atZ9[1] + extra],
    14, ["interpolate", ["linear"], depth, 40, atZ14[0] + extra, 120, atZ14[1] + extra],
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
      paint: { "line-color": PALETTE.water, "line-opacity": 0.4, "line-width": 0.7, "line-dasharray": [2, 2] },
    },
  ];
}

export function eventLayers(nowYm: number): LayerSpecification[] {
  const color = recencyColor(nowYm);
  return [
    {
      // Thin outer ring: turns each dot into a chart "sounding" mark.
      id: LAYER.eventsRing,
      type: "circle",
      source: SOURCE.events,
      paint: {
        "circle-radius": depthRadius([3, 6], [5.5, 11], 4),
        "circle-color": "transparent",
        "circle-stroke-color": color,
        "circle-stroke-width": 1,
        "circle-stroke-opacity": 0.55,
      },
    },
    {
      id: LAYER.events,
      type: "circle",
      source: SOURCE.events,
      paint: {
        "circle-radius": depthRadius([3, 6], [5.5, 11]),
        "circle-color": color,
        "circle-stroke-color": PALETTE.ink,
        "circle-stroke-width": 1.5,
      },
    },
    {
      id: LAYER.selected,
      type: "circle",
      source: SOURCE.events,
      filter: ["==", ["get", "id"], ""],
      paint: {
        "circle-radius": depthRadius([3, 6], [5.5, 11], 9),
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
