import { useMemo } from "react";
import type { CityConfig } from "../lib/cities/types";
import type { EventCollection, FloodEvent } from "../lib/events";
import type { AreaCollection } from "../lib/geo";
import type { HazardProps, KelurahanProps } from "../lib/locationReport";
import type { RainfallData } from "../lib/rainfall";
import { useJson } from "./useJson";

const EMPTY: EventCollection = { type: "FeatureCollection", features: [] };

export interface FloodData {
  /** null until loaded. */
  collection: EventCollection | null;
  events: FloodEvent[];
  /** Optional layers are null when absent or failed — the events still render. */
  hazard: AreaCollection<HazardProps> | null;
  kelurahan: AreaCollection<KelurahanProps> | null;
  rainfall: RainfallData | null;
  /** True once every requested dataset has either loaded or failed. */
  settled: boolean;
}

const dataUrl = (path?: string) => (path ? `/data/${path}` : null);

export function useFloodData(city: CityConfig): FloodData {
  const events = useJson<EventCollection>(dataUrl(city.layers.events));
  const hazard = useJson<AreaCollection<HazardProps>>(dataUrl(city.layers.hazard));
  const kelurahan = useJson<AreaCollection<KelurahanProps>>(dataUrl(city.layers.kelurahan));
  const rainfall = useJson<RainfallData>(dataUrl(city.layers.rainfall));

  return useMemo(() => {
    const collection = events.status === "ok" ? events.data : events.status === "error" ? EMPTY : null;
    const optional = [hazard, kelurahan, rainfall];
    return {
      collection,
      events: collection?.features.map((f) => f.properties) ?? [],
      hazard: hazard.status === "ok" ? hazard.data : null,
      kelurahan: kelurahan.status === "ok" ? kelurahan.data : null,
      rainfall: rainfall.status === "ok" ? rainfall.data : null,
      settled: collection !== null && optional.every((d) => d.status !== "loading"),
    };
  }, [events, hazard, kelurahan, rainfall]);
}
