import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import "./Map.css";
import type { CityConfig } from "../lib/cities/types";
import { buildHistogram, monthIndexNow, summarizeEvents } from "../lib/events";
import { highlightEvent, setGroupVisible, setTimeWindow } from "../lib/map/actions";
import type { LayerGroup } from "../lib/map/layers";
import { monthlyTotals } from "../lib/rainfall";
import { INTENSITY_META } from "../lib/weather/meta";
import { useDataLayers } from "../hooks/useDataLayers";
import { useFloodData } from "../hooks/useFloodData";
import { useMaplibre } from "../hooks/useMaplibre";
import { useWeather } from "../hooks/useWeather";
import Cartouche from "./Cartouche";
import ChartFrame from "./ChartFrame";
import DetailPanel from "./DetailPanel";
import Timeline from "./Timeline";

const FIRST_YEAR = 2020;
const MIN_YM = FIRST_YEAR * 12;

/** Composition root: wires hooks to presentational components. No map logic here. */
export default function MapApp({ city }: { city: CityConfig }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const nowYm = useMemo(() => monthIndexNow(), []);
  const { map, styleReady, degraded } = useMaplibre(containerRef, city);
  const data = useFloodData(city);
  const weather = useWeather(city.id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [visible, setVisible] = useState<Record<LayerGroup, boolean>>({
    events: true,
    hazard: true,
    kelurahan: true,
  });

  const ready = useDataLayers({ map, styleReady, data, nowYm, onSelect: setSelectedId });

  const byId = useMemo(() => new Map(data.events.map((e) => [e.id, e])), [data.events]);
  const selected = selectedId ? byId.get(selectedId) ?? null : null;
  const summary = useMemo(() => summarizeEvents(data.events), [data.events]);
  const bins = useMemo(() => buildHistogram(data.events, MIN_YM, nowYm, nowYm), [data.events, nowYm]);
  const rain = useMemo(() => monthlyTotals(data.rainfall, MIN_YM, nowYm), [data.rainfall, nowYm]);

  useEffect(() => {
    if (!map || !ready) return;
    (Object.keys(visible) as LayerGroup[]).forEach((g) => setGroupVisible(map, g, visible[g]));
  }, [map, ready, visible]);

  useEffect(() => {
    if (map && ready) highlightEvent(map, selected?.id ?? null, selected?.kelurahan ?? null);
  }, [map, ready, selected]);

  const applyRange = useCallback((s: number, e: number) => map && setTimeWindow(map, s, e), [map]);
  const toggle = useCallback((g: LayerGroup) => setVisible((v) => ({ ...v, [g]: !v[g] })), []);
  const close = useCallback(() => setSelectedId(null), []);

  return (
    <div className="map-root">
      <div ref={containerRef} className="map-canvas" role="region" aria-label={`Peta banjir ${city.name}`} />
      <div
        className="map-tint"
        style={{ background: weather ? INTENSITY_META[weather.intensity].tint : "transparent" }}
        aria-hidden="true"
      />
      <ChartFrame map={map} />
      <Cartouche
        city={city}
        summary={summary}
        weather={weather}
        visible={visible}
        onToggle={toggle}
        hasHazard={Boolean(data.hazard)}
        hasKelurahan={Boolean(data.kelurahan)}
        degraded={degraded}
      />
      {selected && (
        <DetailPanel
          event={selected}
          allEvents={data.events}
          rain={data.rainfall?.events[selected.event_id] ?? null}
          fromYear={FIRST_YEAR}
          toYear={Math.floor(nowYm / 12)}
          onClose={close}
          onSelect={setSelectedId}
        />
      )}
      {bins.length > 0 && <Timeline bins={bins} rain={rain} minYm={MIN_YM} maxYm={nowYm} ready={ready} onRange={applyRange} />}
    </div>
  );
}
