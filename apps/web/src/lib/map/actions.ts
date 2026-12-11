/** The only place that mutates data layers on a live map. All guards live here. */
import type { GeoJSONSourceSpecification, Map as MapLibreMap } from "maplibre-gl";
import type { EventCollection } from "../events";
import {
  eventLayers,
  hazardLayers,
  kelurahanFilter,
  kelurahanLayers,
  LAYER,
  LAYER_GROUPS,
  SOURCE,
  TIME_FILTERED,
  selectedFilter,
  timeWindowFilter,
  type LayerGroup,
} from "./layers";

export interface DataLayerInput {
  events: EventCollection;
  /** null when the city has no such layer (or it failed to load). */
  hazard: GeoJSONSourceSpecification["data"] | null;
  kelurahan: GeoJSONSourceSpecification["data"] | null;
  nowYm: number;
}

export const hasDataLayers = (map: MapLibreMap): boolean => Boolean(map.getSource(SOURCE.events));

/** Adds sources + layers, bottom to top: hazard, kelurahan, events. Idempotent. */
export function addDataLayers(map: MapLibreMap, input: DataLayerInput): void {
  if (hasDataLayers(map)) return;
  if (input.hazard) {
    map.addSource(SOURCE.hazard, { type: "geojson", data: input.hazard });
    for (const layer of hazardLayers()) map.addLayer(layer);
  }
  if (input.kelurahan) {
    map.addSource(SOURCE.kelurahan, { type: "geojson", data: input.kelurahan });
    for (const layer of kelurahanLayers()) map.addLayer(layer);
  }
  map.addSource(SOURCE.events, { type: "geojson", data: input.events });
  for (const layer of eventLayers(input.nowYm)) map.addLayer(layer);
}

export function setGroupVisible(map: MapLibreMap, group: LayerGroup, visible: boolean): void {
  for (const id of LAYER_GROUPS[group]) {
    if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
  }
}

export function setTimeWindow(map: MapLibreMap, startYm: number, endYm: number): void {
  const filter = timeWindowFilter(startYm, endYm);
  for (const id of TIME_FILTERED) if (map.getLayer(id)) map.setFilter(id, filter);
}

/** Ring the selected point and outline the kelurahan it belongs to. */
export function highlightEvent(map: MapLibreMap, id: string | null, kelurahan: string | null): void {
  if (map.getLayer(LAYER.selected)) map.setFilter(LAYER.selected, selectedFilter(id));
  if (map.getLayer(LAYER.kelurahanFocus)) map.setFilter(LAYER.kelurahanFocus, kelurahanFilter(kelurahan));
}

/** Bring a point into view; never zooms out, and respects reduced motion. */
export function focusPoint(map: MapLibreMap, center: [number, number], minZoom = 13): void {
  const zoom = Math.max(map.getZoom(), minZoom);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) map.jumpTo({ center, zoom });
  else map.easeTo({ center, zoom, duration: 700 });
}

export type MapCursor = "crosshair" | "pointer" | "";

export function setCursor(map: MapLibreMap, cursor: MapCursor): void {
  map.getCanvas().style.cursor = cursor;
}
