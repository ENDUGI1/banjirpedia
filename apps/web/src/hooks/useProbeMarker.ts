import maplibregl, { type Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useRef } from "react";
import type { LngLat } from "../lib/geo";

const CROSSHAIR = `
<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
  <circle cx="17" cy="17" r="9" fill="none" stroke="currentColor" stroke-width="1.5"/>
  <path d="M17 2v8M17 24v8M2 17h8M24 17h8" stroke="currentColor" stroke-width="1.5"/>
  <circle cx="17" cy="17" r="1.8" fill="currentColor"/>
</svg>`;

/** Shows a crosshair at the checked location; removes it when cleared. */
export function useProbeMarker(map: MapLibreMap | null, probe: LngLat | null): void {
  const markerRef = useRef<maplibregl.Marker | null>(null);

  useEffect(() => {
    if (!map) return;
    if (!probe) {
      markerRef.current?.remove();
      return;
    }
    if (!markerRef.current) {
      const el = document.createElement("div");
      el.className = "probe-marker";
      el.innerHTML = CROSSHAIR;
      markerRef.current = new maplibregl.Marker({ element: el });
    }
    markerRef.current.setLngLat(probe).addTo(map);
  }, [map, probe]);

  useEffect(
    () => () => {
      markerRef.current?.remove();
    },
    [],
  );
}
