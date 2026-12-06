/** The only place that mutates data layers on a live map. All guards live here. */
import type { GeoJSONSourceSpecification, Map as MapLibreMap } from "maplibre-gl";
import type { EventCollection } from "../events";
import {
  eventLayers,
  hazardLayers,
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
  /** null when the city has no hazard layer. */
  hazard: GeoJSONSourceSpecification["data"] | null;
  nowYm: number;
}

export const hasDataLayers = (map: MapLibreMap): boolean => Boolean(map.getSource(SOURCE.events));

/** Adds sources + layers (hazard beneath events). Idempotent. */
export function addDataLayers(map: MapLibreMap, input: DataLayerInput): void {
  if (hasDataLayers(map)) return;
  if (input.hazard) {
    map.addSource(SOURCE.hazard, { type: "geojson", data: input.hazard });
    for (const layer of hazardLayers()) map.addLayer(layer);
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

export function highlightEvent(map: MapLibreMap, id: string | null): void {
  if (map.getLayer(LAYER.selected)) map.setFilter(LAYER.selected, selectedFilter(id));
}
