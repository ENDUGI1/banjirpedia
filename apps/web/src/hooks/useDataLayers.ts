import type { Map as MapLibreMap, MapMouseEvent } from "maplibre-gl";
import { useEffect, useState } from "react";
import { addDataLayers } from "../lib/map/actions";
import { LAYER } from "../lib/map/layers";
import type { FloodData } from "./useFloodData";
import { useLatest } from "./useLatest";

interface Options {
  map: MapLibreMap | null;
  styleReady: boolean;
  data: FloodData;
  nowYm: number;
  /** Called with the clicked event's id, or null for a click on empty map. */
  onSelect: (id: string | null) => void;
}

/** Puts the flood layers on the map once style + data are both ready. */
export function useDataLayers({ map, styleReady, data, nowYm, onSelect }: Options): boolean {
  const [ready, setReady] = useState(false);
  const onSelectRef = useLatest(onSelect);

  useEffect(() => {
    if (!map || !styleReady || !data.settled || !data.collection) return;
    addDataLayers(map, { events: data.collection, hazard: data.hazard, kelurahan: data.kelurahan, nowYm });
    setReady(true);
  }, [map, styleReady, data.settled, data.collection, data.hazard, data.kelurahan, nowYm]);

  useEffect(() => {
    if (!map) {
      setReady(false);
      return;
    }
    const onClick = (e: MapMouseEvent) => {
      const hit = map.getLayer(LAYER.events)
        ? map.queryRenderedFeatures(e.point, { layers: [LAYER.events] })[0]
        : undefined;
      onSelectRef.current(hit ? String(hit.properties.id) : null);
    };
    map.on("click", onClick);
    return () => {
      map.off("click", onClick);
    };
  }, [map, onSelectRef]);

  return ready;
}
