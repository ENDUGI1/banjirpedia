import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import "./Map.css";
import type { CityConfig } from "../lib/cities/types";
import DetailPanel from "./DetailPanel";
import Timeline from "./Timeline";
import {
  buildHistogram,
  monthIndexNow,
  RECENCY,
  type FloodEvent,
} from "../lib/events";

export interface MapAppProps {
  city: CityConfig;
}

const DEFAULT_STYLE = "https://tiles.openfreemap.org/styles/dark";
const EVENTS_SRC = "events";
const EVENTS_LAYER = "events-circles";
const MIN_YM = 2020 * 12; // Jan 2020 — start of the historical window

export default function MapApp({ city }: MapAppProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<FloodEvent | null>(null);
  const [geojson, setGeojson] = useState<EventsFC | null>(null);

  const eventsUrl = city.layers.events ? `/data/${city.layers.events}` : null;
  const maxYm = useMemo(() => monthIndexNow(), []);
  const events = useMemo<FloodEvent[] | null>(
    () => (geojson ? geojson.features.map((f) => f.properties) : null),
    [geojson],
  );

  const recencyColor = useMemo(() => {
    const now = monthIndexNow();
    return [
      "case",
      [">", ["-", now, ["get", "ym"]], RECENCY.siagaMaxMonths], RECENCY.oldColor,
      [">", ["-", now, ["get", "ym"]], RECENCY.awasMaxMonths], RECENCY.siagaColor,
      RECENCY.awasColor,
    ] as maplibregl.ExpressionSpecification;
  }, []);

  const histogram = useMemo(
    () => (events ? buildHistogram(events, MIN_YM, maxYm) : []),
    [events, maxYm],
  );

  // Fetch events once.
  useEffect(() => {
    if (!eventsUrl) return;
    let alive = true;
    fetch(eventsUrl)
      .then((r) => r.json())
      .then((fc: EventsFC) => {
        if (alive) setGeojson(fc);
      })
      .catch(() => alive && setGeojson({ type: "FeatureCollection", features: [] }));
    return () => {
      alive = false;
    };
  }, [eventsUrl]);

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: DEFAULT_STYLE,
      center: city.center,
      zoom: city.zoom,
      maxBounds: city.maxBounds,
      minZoom: 8,
      maxZoom: 17,
      attributionControl: false,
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
      if (map.getLayer("background")) {
        map.setPaintProperty("background", "background-color", "#070d12");
      }
      setMapLoaded(true);
    });
    map.on("error", (e) => {
      if (e?.error && /style|fetch|load/i.test(String(e.error.message ?? ""))) setFailed(true);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [city.id, city.center, city.zoom, city.maxBounds]);

  // Add the events source + layer once both the map and data are ready.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded || !geojson || map.getSource(EVENTS_SRC)) return;

    map.addSource(EVENTS_SRC, { type: "geojson", data: geojson });
    map.addLayer({
      id: EVENTS_LAYER,
      type: "circle",
      source: EVENTS_SRC,
      paint: {
        "circle-radius": [
          "interpolate", ["linear"], ["zoom"],
          9, ["interpolate", ["linear"], ["coalesce", ["get", "depth_cm"], 45], 40, 3.5, 120, 6.5],
          14, ["interpolate", ["linear"], ["coalesce", ["get", "depth_cm"], 45], 40, 6, 120, 12],
        ],
        "circle-color": recencyColor,
        "circle-opacity": 0.82,
        "circle-stroke-width": 1,
        "circle-stroke-color": "#070d12",
      },
    });

    map.on("mouseenter", EVENTS_LAYER, () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", EVENTS_LAYER, () => (map.getCanvas().style.cursor = ""));
    map.on("click", EVENTS_LAYER, (e) => {
      const f = e.features?.[0];
      if (f) setSelected(f.properties as unknown as FloodEvent);
    });

    setReady(true);
  }, [mapLoaded, geojson, recencyColor]);

  // Timeline drives the visible period via setFilter — no React re-render per frame.
  const applyRange = useCallback((startYm: number, endYm: number) => {
    const map = mapRef.current;
    if (!map || !map.getLayer(EVENTS_LAYER)) return;
    map.setFilter(EVENTS_LAYER, [
      "all",
      [">=", ["get", "ym"], startYm],
      ["<=", ["get", "ym"], endYm],
    ]);
  }, []);

  const handleClose = useCallback(() => setSelected(null), []);

  return (
    <div className="map-root">
      <div
        ref={containerRef}
        className="map-canvas"
        role="region"
        aria-label={`Peta banjir ${city.name}`}
      />
      {failed && (
        <div className="map-error mono" role="alert">
          Gagal memuat basemap. Periksa koneksi lalu muat ulang.
        </div>
      )}
      <DetailPanel event={selected} cityName={city.name} onClose={handleClose} ready={ready} />
      {histogram.length > 0 && (
        <Timeline
          bins={histogram}
          minYm={MIN_YM}
          maxYm={maxYm}
          ready={ready}
          onRange={applyRange}
        />
      )}
    </div>
  );
}

interface EventFeature {
  type: "Feature";
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: FloodEvent;
}
interface EventsFC {
  type: "FeatureCollection";
  features: EventFeature[];
}
