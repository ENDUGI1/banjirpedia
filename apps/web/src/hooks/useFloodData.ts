import type { GeoJSONSourceSpecification } from "maplibre-gl";
import { useMemo } from "react";
import type { CityConfig } from "../lib/cities/types";
import type { EventCollection, FloodEvent } from "../lib/events";
import { useJson } from "./useJson";

const EMPTY: EventCollection = { type: "FeatureCollection", features: [] };

export interface FloodData {
  /** null until loaded. */
  collection: EventCollection | null;
  events: FloodEvent[];
  /** null if the city has no hazard layer (or it failed — events still render). */
  hazard: GeoJSONSourceSpecification["data"] | null;
  /** True once every requested layer has either loaded or failed. */
  settled: boolean;
}

const dataUrl = (path?: string) => (path ? `/data/${path}` : null);

export function useFloodData(city: CityConfig): FloodData {
  const events = useJson<EventCollection>(dataUrl(city.layers.events));
  const hazard = useJson<GeoJSONSourceSpecification["data"]>(dataUrl(city.layers.hazard));

  return useMemo(() => {
    const collection = events.status === "ok" ? events.data : events.status === "error" ? EMPTY : null;
    const hazardSettled = hazard.status !== "loading";
    return {
      collection,
      events: collection?.features.map((f) => f.properties) ?? [],
      hazard: hazard.status === "ok" ? hazard.data : null,
      settled: collection !== null && hazardSettled,
    };
  }, [events, hazard]);
}
