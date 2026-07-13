import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import "./Map.css";

export interface MapProps {
  /** [lng, lat] initial center */
  center: [number, number];
  zoom: number;
  /** [[west, south], [east, north]] — pan is clamped to this box */
  maxBounds: [[number, number], [number, number]];
  /** Human label used for the a11y region name, e.g. "Samarinda" */
  label: string;
  styleUrl?: string;
}

// OpenFreeMap's hosted dark style — free, no API token, stable CDN.
const DEFAULT_STYLE = "https://tiles.openfreemap.org/styles/dark";

export default function Map({
  center,
  zoom,
  maxBounds,
  label,
  styleUrl = DEFAULT_STYLE,
}: MapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: styleUrl,
      center,
      zoom,
      maxBounds,
      minZoom: 8,
      maxZoom: 17,
      attributionControl: false,
      // Kaltim sits near the equator; no pitch/rotate keeps it map-like.
      pitchWithRotate: false,
      dragRotate: false,
    });
    mapRef.current = map;

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution:
          '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OSM</a>',
      }),
      "bottom-right",
    );

    map.on("load", () => {
      // Deepen the basemap toward --ink so data layers read clearly.
      if (map.getLayer("background")) {
        map.setPaintProperty("background", "background-color", "#070d12");
      }
    });

    map.on("error", (e) => {
      // A failed style fetch shouldn't leave a blank void.
      if (e?.error && /style|fetch|load/i.test(String(e.error.message ?? ""))) {
        setFailed(true);
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // Config is fixed per page load; re-init only if the city identity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [label]);

  return (
    <div className="map-root">
      <div
        ref={containerRef}
        className="map-canvas"
        role="region"
        aria-label={`Peta banjir ${label}`}
      />
      {failed && (
        <div className="map-error mono" role="alert">
          Gagal memuat basemap. Periksa koneksi lalu muat ulang.
        </div>
      )}
    </div>
  );
}
