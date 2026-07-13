import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import "./Map.css";
import type { CityConfig } from "../lib/cities/types";
import DetailPanel from "./DetailPanel";
import Timeline from "./Timeline";
import LayerControl from "./LayerControl";
import {
  buildHistogram,
  monthIndexNow,
  RECENCY,
  type FloodEvent,
} from "../lib/events";
import { getWeather, INTENSITY_META, WEATHER_REFRESH_MS } from "../lib/weather";

export interface MapAppProps {
  city: CityConfig;
}

const DEFAULT_STYLE = "https://tiles.openfreemap.org/styles/dark";
// If the vendor basemap can't load (bad network during a storm is exactly when
// people open this), fall back to a self-contained dark style so the flood data
// still renders. No external fetches, no glyphs — our layers need neither.
const FALLBACK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: "background", type: "background", paint: { "background-color": "#070d12" } }],
};
const LOAD_TIMEOUT_MS = 5000;
const EVENTS_SRC = "events";
const EVENTS_LAYER = "events-circles";
const SELECTED_LAYER = "events-selected";
const HAZARD_SRC = "hazard";
const HAZARD_FILL = "hazard-fill";
const HAZARD_LINE = "hazard-line";
const MIN_YM = 2020 * 12; // Jan 2020 — start of the historical window

export default function MapApp({ city }: MapAppProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const geojsonRef = useRef<EventsFC | null>(null);
  const hazardRef = useRef<unknown | null>(null);
  const addDataRef = useRef<() => void>(() => {});
  const dataAddedRef = useRef(false);
  const degradedRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [degraded, setDegraded] = useState(false);
  const [selected, setSelected] = useState<FloodEvent | null>(null);
  const [geojson, setGeojson] = useState<EventsFC | null>(null);
  const [showEvents, setShowEvents] = useState(true);
  const [showHazard, setShowHazard] = useState(true);
  const [rainTint, setRainTint] = useState("transparent");

  const eventsUrl = city.layers.events ? `/data/${city.layers.events}` : null;
  const hazardUrl = city.layers.hazard ? `/data/${city.layers.hazard}` : null;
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

  // Fetch events once (via fetch, then handed to MapLibre as inline data so the
  // layer doesn't depend on MapLibre's own network stack).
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

  // Fetch hazard zones the same way (inline data, resilient to a flaky basemap).
  useEffect(() => {
    if (!hazardUrl) return;
    let alive = true;
    fetch(hazardUrl)
      .then((r) => r.json())
      .then((fc) => {
        if (alive) hazardRef.current = fc;
      })
      .catch(() => {
        // Don't let a hazard failure block the event points: proceed with none.
        if (alive) hazardRef.current = { type: "FeatureCollection", features: [] };
      })
      .finally(() => alive && addDataRef.current());
    return () => {
      alive = false;
    };
    // addDataRef is stable; hazardUrl is the real dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hazardUrl]);

  // Add our data layers on top of whatever basemap is present. Idempotent, and
  // callable from several map events since we can't rely on a single "load".
  const addData = useCallback(() => {
    const map = mapRef.current;
    if (!map || dataAddedRef.current || !map.isStyleLoaded()) return;
    const gj = geojsonRef.current;
    if (!gj) return;
    // If this city has hazard zones, wait until they've been fetched too.
    if (hazardUrl && !hazardRef.current) return;

    if (map.getLayer("background")) {
      map.setPaintProperty("background", "background-color", "#070d12");
    }

    // Hazard zones sit beneath the event points. Water-toned fills, opacity by level.
    if (hazardUrl && hazardRef.current && !map.getSource(HAZARD_SRC)) {
      map.addSource(HAZARD_SRC, {
        type: "geojson",
        data: hazardRef.current as maplibregl.GeoJSONSourceSpecification["data"],
      });
      map.addLayer({
        id: HAZARD_FILL,
        type: "fill",
        source: HAZARD_SRC,
        paint: {
          "fill-color": "#4aa8c0",
          "fill-opacity": [
            "match", ["get", "level"],
            "tinggi", 0.28, "sedang", 0.16, "rendah", 0.08, 0.1,
          ],
        },
      });
      map.addLayer({
        id: HAZARD_LINE,
        type: "line",
        source: HAZARD_SRC,
        paint: { "line-color": "#4aa8c0", "line-opacity": 0.35, "line-width": 0.6 },
      });
    }

    map.addSource(EVENTS_SRC, { type: "geojson", data: gj });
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

    // Ring drawn around the currently-selected point (filter set by an effect).
    map.addLayer({
      id: SELECTED_LAYER,
      type: "circle",
      source: EVENTS_SRC,
      filter: ["==", ["get", "id"], "__none__"],
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 11, 14, 19],
        "circle-color": "rgba(230,237,240,0.08)",
        "circle-stroke-color": "#e6edf0",
        "circle-stroke-width": 2,
      },
    });

    map.on("mouseenter", EVENTS_LAYER, () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", EVENTS_LAYER, () => (map.getCanvas().style.cursor = ""));
    map.on("click", EVENTS_LAYER, (e) => {
      const f = e.features?.[0];
      if (f) setSelected(f.properties as unknown as FloodEvent);
    });

    dataAddedRef.current = true;
    setReady(true);
  }, [recencyColor, hazardUrl]);

  // Keep the latest events + addData in refs and (re)attempt when they land.
  useEffect(() => {
    geojsonRef.current = geojson;
    addDataRef.current = addData;
    addData();
  }, [geojson, addData]);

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
    if (import.meta.env.DEV) (window as unknown as { __map?: maplibregl.Map }).__map = map;

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution:
          '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OSM</a>',
      }),
      "bottom-right",
    );

    map.on("load", () => addDataRef.current());

    // Resilience: swap to the self-contained style if the vendor one can't load —
    // either on an explicit style error, or if it simply never finishes in time.
    const goDegraded = () => {
      if (degradedRef.current || dataAddedRef.current || map.isStyleLoaded()) return;
      degradedRef.current = true;
      setDegraded(true);
      map.setStyle(FALLBACK_STYLE);
    };
    const fallbackTimer = window.setTimeout(goDegraded, LOAD_TIMEOUT_MS);
    map.on("error", (e) => {
      if (e?.error && /style|sprite|glyph/i.test(String(e.error.message ?? ""))) goDegraded();
    });

    // Bulletproof trigger: poll until the style is ready and data is added, rather
    // than depending on exactly which map event fires (varies by basemap/fallback).
    let attempts = 0;
    const poll = window.setInterval(() => {
      if (dataAddedRef.current || attempts++ > 90) {
        window.clearInterval(poll);
        return;
      }
      addDataRef.current();
    }, 350);

    return () => {
      window.clearTimeout(fallbackTimer);
      window.clearInterval(poll);
      map.remove();
      mapRef.current = null;
      dataAddedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city.id]);

  // Layer visibility toggles.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getLayer(EVENTS_LAYER)) return;
    map.setLayoutProperty(EVENTS_LAYER, "visibility", showEvents ? "visible" : "none");
  }, [showEvents, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getLayer(HAZARD_FILL)) return;
    const v = showHazard ? "visible" : "none";
    map.setLayoutProperty(HAZARD_FILL, "visibility", v);
    map.setLayoutProperty(HAZARD_LINE, "visibility", v);
  }, [showHazard, ready]);

  // Ring the selected point on the map so the panel and the dot are linked.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getLayer(SELECTED_LAYER)) return;
    map.setFilter(SELECTED_LAYER, ["==", ["get", "id"], selected?.id ?? "__none__"]);
  }, [selected, ready]);

  const resetView = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const opts = { center: city.center, zoom: city.zoom };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) map.jumpTo(opts);
    else map.easeTo({ ...opts, duration: 500 });
  }, [city.center, city.zoom]);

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

  // Current-rain map tint — a subtle wash that deepens with intensity.
  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    const load = () => {
      getWeather(city.id, controller.signal)
        .then((w) => alive && setRainTint(INTENSITY_META[w.intensity].tint))
        .catch(() => {});
    };
    load();
    const id = window.setInterval(load, WEATHER_REFRESH_MS);
    return () => {
      alive = false;
      controller.abort();
      window.clearInterval(id);
    };
  }, [city.id]);

  const handleClose = useCallback(() => setSelected(null), []);

  return (
    <div className="map-root">
      <div className="map-tint" style={{ background: rainTint }} aria-hidden="true" />
      <div
        ref={containerRef}
        className="map-canvas"
        role="region"
        aria-label={`Peta banjir ${city.name}`}
      />
      {ready && (
        <button className="map-reset" onClick={resetView} aria-label="Kembalikan tampilan peta">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M3.5 8a4.5 4.5 0 1 1 1.4 3.25"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path d="M3.2 5v2.6h2.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
      {degraded && (
        <div className="map-degraded mono" role="status">
          Peta dasar tak termuat — mode ringan. Data banjir tetap tampil.
        </div>
      )}
      <LayerControl
        showEvents={showEvents}
        showHazard={showHazard}
        hasHazard={Boolean(hazardUrl)}
        onToggleEvents={() => setShowEvents((v) => !v)}
        onToggleHazard={() => setShowHazard((v) => !v)}
      />
      <DetailPanel
        event={selected}
        cityName={city.name}
        allEvents={events ?? []}
        onClose={handleClose}
      />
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
