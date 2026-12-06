import type { Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useState } from "react";
import { formatDMS } from "../lib/format";
import { needsSeconds, pickStep, ticksBetween } from "../lib/map/graticule";
import "./ChartFrame.css";

interface Tick {
  value: number;
  /** Position along the edge, in px from the frame's outer corner. */
  pos: number;
  /** Global tick index — keeps the alternating pattern stable while panning. */
  index: number;
}

interface Graticule {
  step: number;
  width: number;
  height: number;
  lng: Tick[];
  lat: Tick[];
}

const LABEL_SPACING_X = 96;
const LABEL_SPACING_Y = 84;

/**
 * Graduated chart border: alternating segments between two rules, ticks at
 * round lat/lon intervals, labels in the margin. Purely decorative for AT.
 */
export default function ChartFrame({ map }: { map: MapLibreMap | null }) {
  const [grid, setGrid] = useState<Graticule | null>(null);

  useEffect(() => {
    if (!map) return;
    let frame = 0;
    const compute = () => {
      frame = 0;
      setGrid(measure(map));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(compute);
    };
    schedule();
    map.on("move", schedule);
    map.on("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      map.off("move", schedule);
      map.off("resize", schedule);
    };
  }, [map]);

  return (
    <div className="chart-frame" aria-hidden="true">
      <div className="cf-outer">
        {grid && (
          <>
            <Band edge="top" ticks={grid.lng} length={grid.width} />
            <Band edge="bottom" ticks={grid.lng} length={grid.width} />
            <Band edge="left" ticks={grid.lat} length={grid.height} />
            <Band edge="right" ticks={grid.lat} length={grid.height} />
            <Labels grid={grid} />
          </>
        )}
        <div className="cf-inner" />
      </div>
    </div>
  );
}

function Band({ edge, ticks, length }: { edge: "top" | "bottom" | "left" | "right"; ticks: Tick[]; length: number }) {
  const horizontal = edge === "top" || edge === "bottom";
  // Segment boundaries: frame start, every tick, frame end.
  const stops = [0, ...ticks.map((t) => t.pos), length];
  const firstIndex = (ticks[0]?.index ?? 0) - 1;
  return (
    <div className={`cf-band cf-${edge}`}>
      {stops.slice(0, -1).map((start, i) => {
        const filled = (firstIndex + i) % 2 === 0;
        if (!filled) return null;
        const size = stops[i + 1]! - start;
        const style = horizontal ? { left: start, width: size } : { top: start, height: size };
        return <span key={i} className="cf-seg" style={style} />;
      })}
    </div>
  );
}

function Labels({ grid }: { grid: Graticule }) {
  const seconds = needsSeconds(grid.step);
  const lngEvery = Math.max(1, Math.ceil(LABEL_SPACING_X / spacing(grid.lng)));
  const latEvery = Math.max(1, Math.ceil(LABEL_SPACING_Y / spacing(grid.lat)));
  const edgeMargin = 30;
  return (
    <>
      {grid.lng
        .filter((t) => t.index % lngEvery === 0 && t.pos > edgeMargin && t.pos < grid.width - edgeMargin)
        .map((t) => (
          <span key={`x${t.index}`} className="cf-label cf-label-x num" style={{ left: t.pos }}>
            {formatDMS(t.value, "lng", seconds)}
          </span>
        ))}
      {grid.lat
        .filter((t) => t.index % latEvery === 0 && t.pos > edgeMargin && t.pos < grid.height - edgeMargin)
        .map((t) => (
          <span key={`y${t.index}`} className="cf-label cf-label-y num" style={{ top: t.pos }}>
            {formatDMS(t.value, "lat", seconds)}
          </span>
        ))}
    </>
  );
}

function spacing(ticks: Tick[]): number {
  return ticks.length > 1 ? Math.abs(ticks[1]!.pos - ticks[0]!.pos) : Infinity;
}

/** Reads the frame's geometry off the map and lays ticks along its edges. */
function measure(map: MapLibreMap): Graticule {
  const canvas = map.getContainer();
  const gutter = parseFloat(getComputedStyle(canvas).getPropertyValue("--gutter")) || 0;
  const width = canvas.clientWidth - gutter * 2;
  const height = canvas.clientHeight - gutter * 2;

  const topLeft = map.unproject([gutter, gutter]);
  const bottomRight = map.unproject([gutter + width, gutter + height]);
  const lngSpan = bottomRight.lng - topLeft.lng;
  const latSpan = topLeft.lat - bottomRight.lat;
  // Segments read best at ~8–14 per edge.
  const step = pickStep(Math.max(lngSpan / (width / 70), latSpan / (height / 70)), 1);

  const lng = ticksBetween(topLeft.lng, bottomRight.lng, step).map((value) => ({
    value,
    pos: map.project([value, topLeft.lat]).x - gutter,
    index: Math.round(value / step),
  }));
  const lat = ticksBetween(bottomRight.lat, topLeft.lat, step)
    .reverse()
    .map((value) => ({
      value,
      pos: map.project([topLeft.lng, value]).y - gutter,
      index: Math.round(value / step),
    }));
  return { step, width, height, lng, lat };
}
