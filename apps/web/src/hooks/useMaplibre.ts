import maplibregl, { type Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useState, type RefObject } from "react";
import type { CityConfig } from "../lib/cities/types";
import { themeBasemap } from "../lib/map/basemap";
import { FALLBACK_STYLE } from "../lib/map/fallback-style";

const VENDOR_STYLE = "https://tiles.openfreemap.org/styles/dark";
const LOAD_TIMEOUT_MS = 6000;
const STYLE_POLL_MS = 250;

export interface MapHandle {
  map: MapLibreMap | null;
  /** Style parsed and ready for our layers (vendor or fallback). */
  styleReady: boolean;
  /** Running on the self-contained fallback style. */
  degraded: boolean;
}

/**
 * Owns the MapLibre instance for one city: creation, basemap theming, and the
 * fallback to a self-contained style when the vendor basemap can't load.
 */
export function useMaplibre(containerRef: RefObject<HTMLDivElement | null>, city: CityConfig): MapHandle {
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [styleReady, setStyleReady] = useState(false);
  const [degraded, setDegraded] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const instance = new maplibregl.Map({
      container,
      style: VENDOR_STYLE,
      center: city.center,
      zoom: city.zoom,
      maxBounds: city.maxBounds,
      minZoom: 8,
      maxZoom: 17,
      attributionControl: false,
      pitchWithRotate: false,
      dragRotate: false,
    });
    instance.touchZoomRotate.disableRotation();
    instance.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    instance.addControl(new maplibregl.ScaleControl({ unit: "metric", maxWidth: 110 }), "bottom-left");
    // The vendor style carries its own OpenFreeMap / OpenMapTiles / OSM credit.
    instance.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

    let isDegraded = false;

    // Poll rather than trust one event: which event signals readiness differs
    // between the vendor style and the fallback.
    const poll = window.setInterval(() => {
      if (!instance.isStyleLoaded()) return;
      window.clearInterval(poll);
      window.clearTimeout(fallbackTimer);
      if (!isDegraded) themeBasemap(instance);
      setStyleReady(true);
    }, STYLE_POLL_MS);

    const goDegraded = () => {
      if (isDegraded || instance.isStyleLoaded()) return;
      isDegraded = true;
      setDegraded(true);
      instance.setStyle(FALLBACK_STYLE);
    };
    const fallbackTimer = window.setTimeout(goDegraded, LOAD_TIMEOUT_MS);
    instance.on("error", (e) => {
      if (/style|sprite|glyph/i.test(String(e.error?.message ?? ""))) goDegraded();
    });

    setMap(instance);
    if (import.meta.env.DEV) (window as unknown as { __map?: MapLibreMap }).__map = instance;

    return () => {
      window.clearInterval(poll);
      window.clearTimeout(fallbackTimer);
      instance.remove();
      setMap(null);
      setStyleReady(false);
      setDegraded(false);
    };
    // The view config is fixed per city; re-create only when the city changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef, city.id]);

  return { map, styleReady, degraded };
}
