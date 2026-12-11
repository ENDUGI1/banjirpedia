import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import "./Map.css";
import type { CityConfig } from "../lib/cities/types";
import { buildHistogram, monthIndexNow, rankKelurahan, summarizeEvents } from "../lib/events";
import { buildLocationReport } from "../lib/locationReport";
import { focusPoint, highlightEvent, setCursor, setGroupVisible, setTimeWindow } from "../lib/map/actions";
import { formatDateID, formatDMS } from "../lib/format";
import type { LayerGroup } from "../lib/map/layers";
import { monthlyTotals } from "../lib/rainfall";
import { parseView, serializeView } from "../lib/urlState";
import { INTENSITY_META } from "../lib/weather/meta";
import { useDataLayers } from "../hooks/useDataLayers";
import { useFloodData } from "../hooks/useFloodData";
import { useLocationCheck } from "../hooks/useLocationCheck";
import { useMaplibre } from "../hooks/useMaplibre";
import { usePointer } from "../hooks/usePointer";
import { useProbeMarker } from "../hooks/useProbeMarker";
import { useWeather } from "../hooks/useWeather";
import Cartouche from "./Cartouche";
import ChartFrame from "./ChartFrame";
import DetailPanel from "./DetailPanel";
import LocationPanel from "./LocationPanel";
import Timeline from "./Timeline";

const FIRST_YEAR = 2020;
const MIN_YM = FIRST_YEAR * 12;
const ALL_GROUPS: LayerGroup[] = ["events", "hazard", "kelurahan"];

/** Composition root: wires hooks to presentational components. No map logic here. */
export default function MapApp({ city }: { city: CityConfig }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const nowYm = useMemo(() => monthIndexNow(), []);
  // A shared link's view, read once; afterwards the URL follows the state.
  const initialView = useMemo(() => parseView(window.location.search), []);

  const { map, styleReady, degraded } = useMaplibre(containerRef, city);
  const data = useFloodData(city);
  const weather = useWeather(city.id);
  const location = useLocationCheck(initialView.probe);

  const [selectedId, setSelectedId] = useState<string | null>(initialView.event);
  const [range, setRange] = useState<[number, number] | null>(initialView.range);
  const [visible, setVisible] = useState<Record<LayerGroup, boolean>>(() =>
    Object.fromEntries(ALL_GROUPS.map((g) => [g, !initialView.hidden.includes(g)])) as Record<LayerGroup, boolean>,
  );

  const byId = useMemo(() => new Map(data.collection?.features.map((f) => [f.properties.id, f]) ?? []), [data.collection]);
  const selected = selectedId ? byId.get(selectedId)?.properties ?? null : null;
  const summary = useMemo(() => summarizeEvents(data.events), [data.events]);
  const ranking = useMemo(() => rankKelurahan(data.events, 5), [data.events]);
  const bins = useMemo(() => buildHistogram(data.events, MIN_YM, nowYm, nowYm), [data.events, nowYm]);
  const rain = useMemo(() => monthlyTotals(data.rainfall, MIN_YM, nowYm), [data.rainfall, nowYm]);
  const report = useMemo(
    () =>
      location.probe
        ? buildLocationReport(
            location.probe,
            { kelurahan: data.kelurahan, hazard: data.hazard, events: data.collection },
            { from: FIRST_YEAR, to: Math.floor(nowYm / 12) },
          )
        : null,
    [location.probe, data.kelurahan, data.hazard, data.collection, nowYm],
  );

  const onMapClick = useCallback(
    ({ id, lngLat }: { id: string | null; lngLat: [number, number] }) => {
      if (location.picking) {
        setSelectedId(null);
        location.pickAt(lngLat);
      } else {
        setSelectedId(id);
      }
    },
    [location],
  );
  const ready = useDataLayers({ map, styleReady, data, nowYm, onMapClick });
  useProbeMarker(map, location.probe);
  const pointer = usePointer(map);
  const hovered = pointer.hoveredId ? byId.get(pointer.hoveredId)?.properties ?? null : null;

  /** Open an event from outside the map (ranking, nearest, history) and bring it into view. */
  const openEvent = useCallback(
    (id: string) => {
      setSelectedId(id);
      const feature = byId.get(id);
      if (map && feature) focusPoint(map, feature.geometry.coordinates);
    },
    [byId, map],
  );

  // A new checked location takes the right-hand panel and the view.
  useEffect(() => {
    if (!location.probe) return;
    setSelectedId(null);
    if (map) focusPoint(map, location.probe, 14);
  }, [location.probe, map]);

  useEffect(() => {
    if (map) setCursor(map, location.picking ? "crosshair" : hovered ? "pointer" : "");
  }, [map, location.picking, hovered]);

  useEffect(() => {
    if (!map || !ready) return;
    ALL_GROUPS.forEach((g) => setGroupVisible(map, g, visible[g]));
  }, [map, ready, visible]);

  useEffect(() => {
    if (map && ready) highlightEvent(map, selected?.id ?? null, selected?.kelurahan ?? report?.kelurahan?.name ?? null);
  }, [map, ready, selected, report]);

  // Keep the URL shareable. replaceState: no history entry per click.
  useEffect(() => {
    if (!data.collection) return; // wait, so a shared event id isn't wiped before it resolves
    const query = serializeView({
      event: selected?.id ?? null,
      probe: location.probe,
      range,
      hidden: ALL_GROUPS.filter((g) => !visible[g]),
    });
    window.history.replaceState(null, "", `${window.location.pathname}${query}`);
  }, [data.collection, selected, location.probe, range, visible]);

  const applyRange = useCallback((s: number, e: number) => map && setTimeWindow(map, s, e), [map]);
  const commitRange = useCallback(
    (s: number, e: number) => setRange(s === MIN_YM && e === nowYm ? null : [s, e]),
    [nowYm],
  );
  const toggle = useCallback((g: LayerGroup) => setVisible((v) => ({ ...v, [g]: !v[g] })), []);
  const closeEvent = useCallback(() => setSelectedId(null), []);

  return (
    <div className="map-root">
      <div ref={containerRef} className="map-canvas" role="region" aria-label={`Peta banjir ${city.name}`} />
      <div
        className="map-tint"
        style={{ background: weather ? INTENSITY_META[weather.intensity].tint : "transparent" }}
        aria-hidden="true"
      />
      <ChartFrame map={map} />
      {pointer.lngLat && (
        <p className="coord-readout num" aria-hidden="true">
          {hovered
            ? `${hovered.kelurahan} · ${formatDateID(hovered.date)}`
            : `${formatDMS(pointer.lngLat[1], "lat", true)}  ${formatDMS(pointer.lngLat[0], "lng", true)}`}
        </p>
      )}
      <Cartouche
        city={city}
        summary={summary}
        weather={weather}
        visible={visible}
        onToggle={toggle}
        hasHazard={Boolean(data.hazard)}
        hasKelurahan={Boolean(data.kelurahan)}
        degraded={degraded}
        ranking={ranking}
        onOpenEvent={openEvent}
        onLocate={location.locate}
        onPick={location.togglePick}
        picking={location.picking}
        locateStatus={location.status}
      />
      {selected ? (
        <DetailPanel
          cityId={city.id}
          event={selected}
          allEvents={data.events}
          rain={data.rainfall?.events[selected.event_id] ?? null}
          fromYear={FIRST_YEAR}
          toYear={Math.floor(nowYm / 12)}
          onClose={closeEvent}
          onSelect={openEvent}
        />
      ) : (
        report && <LocationPanel cityId={city.id} report={report} onClose={location.clear} onOpenEvent={openEvent} />
      )}
      {bins.length > 0 && (
        <Timeline
          bins={bins}
          rain={rain}
          minYm={MIN_YM}
          maxYm={nowYm}
          ready={ready}
          onRange={applyRange}
          onCommit={commitRange}
          initialRange={initialView.range}
        />
      )}
    </div>
  );
}
