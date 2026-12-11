import type { Map as MapLibreMap, MapMouseEvent } from "maplibre-gl";
import { useEffect, useState } from "react";
import { LAYER } from "../lib/map/layers";

export interface PointerState {
  lngLat: [number, number] | null;
  /** Id of the flood event under the cursor, if any. */
  hoveredId: string | null;
}

/** Cursor position + hovered event, throttled to one update per frame. Read-only: no side effects. */
export function usePointer(map: MapLibreMap | null): PointerState {
  const [state, setState] = useState<PointerState>({ lngLat: null, hoveredId: null });

  useEffect(() => {
    if (!map) return;
    let frame = 0;
    let last: MapMouseEvent | null = null;

    const flush = () => {
      frame = 0;
      if (!last) return;
      const hit = map.getLayer(LAYER.events)
        ? map.queryRenderedFeatures(last.point, { layers: [LAYER.events] })[0]
        : undefined;
      setState({ lngLat: [last.lngLat.lng, last.lngLat.lat], hoveredId: hit ? String(hit.properties.id) : null });
    };
    const onMove = (e: MapMouseEvent) => {
      last = e;
      if (!frame) frame = requestAnimationFrame(flush);
    };
    const onOut = () => setState({ lngLat: null, hoveredId: null });

    map.on("mousemove", onMove);
    map.on("mouseout", onOut);
    return () => {
      cancelAnimationFrame(frame);
      map.off("mousemove", onMove);
      map.off("mouseout", onOut);
    };
  }, [map]);

  return state;
}
