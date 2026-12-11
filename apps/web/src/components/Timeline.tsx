import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RECENCY_META, type MonthBin } from "../lib/events";
import { labelYm } from "../lib/format";
import { useLatest } from "../hooks/useLatest";
import "./Timeline.css";

interface Props {
  bins: MonthBin[];
  /** Monthly rainfall (mm), aligned to bins; null where unknown. */
  rain: (number | null)[];
  minYm: number;
  maxYm: number;
  ready: boolean;
  /** Live window changes (every frame while dragging/playing) — drives the map filter. */
  onRange: (startYm: number, endYm: number) => void;
  /** Settled window changes (drag end, key press, play stop) — e.g. for the URL. */
  onCommit?: (startYm: number, endYm: number) => void;
  /** Window to open on (e.g. from a shared link); skips the intro sweep. */
  initialRange?: [number, number] | null;
}

const SWEEP_MS = 900;
const PLAY_WINDOW = 12; // months
const PLAY_STEP_MS = 110;

type Handle = "start" | "end";

/**
 * Signature element. Drag positions live in refs and go straight to the DOM +
 * map filter — never through React state per frame — so scrubbing stays 60 fps.
 */
export default function Timeline({ bins, rain, minYm, maxYm, ready, onRange, onCommit, initialRange }: Props) {
  const n = maxYm - minYm + 1;
  const maxCount = useMemo(() => Math.max(1, ...bins.map((b) => b.count)), [bins]);
  const prefix = useMemo(() => {
    const p = [0];
    for (const b of bins) p.push(p[p.length - 1]! + b.count);
    return p;
  }, [bins]);

  const startRef = useRef(minYm);
  const endRef = useRef(maxYm);
  const [range, setRange] = useState<[number, number]>([minYm, maxYm]);
  const [playing, setPlaying] = useState(false);
  const playTimer = useRef<number | null>(null);

  const trackRef = useRef<HTMLDivElement>(null);
  const bandRef = useRef<HTMLDivElement>(null);
  const startHandleRef = useRef<HTMLButtonElement>(null);
  const endHandleRef = useRef<HTMLButtonElement>(null);
  const clipRef = useRef<SVGRectElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);

  const pct = useCallback((ym: number) => ((ym - minYm) / (n - 1)) * 100, [minYm, n]);
  const countIn = useCallback(
    (start: number, end: number) => prefix[end - minYm + 1]! - prefix[start - minYm]!,
    [prefix, minYm],
  );

  /** Push a window to the DOM and the map. No React render. */
  const paint = useCallback(
    (start: number, end: number) => {
      startRef.current = start;
      endRef.current = end;
      const s = pct(start);
      const e = pct(end);
      startHandleRef.current?.style.setProperty("left", `${s}%`);
      endHandleRef.current?.style.setProperty("left", `${e}%`);
      bandRef.current?.style.setProperty("left", `${s}%`);
      bandRef.current?.style.setProperty("width", `${e - s}%`);
      clipRef.current?.setAttribute("x", String(start - minYm));
      clipRef.current?.setAttribute("width", String(end - start + 1));
      if (readoutRef.current) readoutRef.current.textContent = `${labelYm(start)} – ${labelYm(end)}`;
      if (countRef.current) countRef.current.textContent = String(countIn(start, end));
      onRange(start, end);
    },
    [pct, minYm, countIn, onRange],
  );

  const onCommitRef = useLatest(onCommit);
  const initialRangeRef = useRef(initialRange);

  const commit = useCallback(() => {
    setRange([startRef.current, endRef.current]);
    onCommitRef.current?.(startRef.current, endRef.current);
  }, [onCommitRef]);

  const stopPlaying = useCallback(() => {
    if (playTimer.current !== null) window.clearInterval(playTimer.current);
    playTimer.current = null;
    setPlaying(false);
  }, []);

  useEffect(() => stopPlaying, [stopPlaying]);

  // Load orchestration: events appear oldest → newest, then settle on full range.
  useEffect(() => {
    if (!ready) return;
    const initial = initialRangeRef.current;
    if (initial) {
      const start = clamp(initial[0], minYm, maxYm);
      paint(start, clamp(initial[1], start, maxYm));
      commit();
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      paint(minYm, maxYm);
      commit();
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / SWEEP_MS);
      paint(minYm, Math.round(minYm + p * (maxYm - minYm)));
      if (p < 1) raf = requestAnimationFrame(tick);
      else commit();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, minYm, maxYm, paint, commit]);

  const togglePlay = () => {
    if (playing) {
      stopPlaying();
      commit();
      return;
    }
    let start = minYm;
    setPlaying(true);
    paint(start, start + PLAY_WINDOW - 1);
    playTimer.current = window.setInterval(() => {
      start += 1;
      if (start + PLAY_WINDOW - 1 > maxYm) {
        stopPlaying();
        paint(minYm, maxYm);
        commit();
        return;
      }
      paint(start, start + PLAY_WINDOW - 1);
    }, PLAY_STEP_MS);
  };

  const showAll = () => {
    stopPlaying();
    paint(minYm, maxYm);
    commit();
  };

  const startDrag = (which: Handle) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    stopPlaying();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const rect = trackRef.current!.getBoundingClientRect();
    const move = (ev: PointerEvent) => {
      const frac = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width));
      const ym = Math.round(minYm + frac * (n - 1));
      if (which === "start") paint(Math.min(ym, endRef.current), endRef.current);
      else paint(startRef.current, Math.max(ym, startRef.current));
    };
    const up = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      commit();
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  };

  const onKey = (which: Handle) => (e: React.KeyboardEvent) => {
    const big = e.shiftKey || e.key === "PageUp" || e.key === "PageDown";
    const deltas: Record<string, number> = {
      ArrowLeft: -1, ArrowDown: -1, PageDown: -12,
      ArrowRight: 1, ArrowUp: 1, PageUp: 12,
      Home: -Infinity, End: Infinity,
    };
    let delta = deltas[e.key];
    if (delta === undefined) return;
    if (big && Math.abs(delta) === 1) delta *= 12;
    e.preventDefault();
    stopPlaying();
    if (which === "start") paint(clamp(startRef.current + delta, minYm, endRef.current), endRef.current);
    else paint(startRef.current, clamp(endRef.current + delta, startRef.current, maxYm));
    commit();
  };

  const years = useMemo(() => {
    const out: { year: number; left: number }[] = [];
    for (let y = Math.ceil(minYm / 12); y * 12 <= maxYm; y++) out.push({ year: y, left: pct(y * 12) });
    return out;
  }, [minYm, maxYm, pct]);

  const isFull = range[0] === minYm && range[1] === maxYm;

  return (
    <section className="timeline" aria-label="Lini masa kejadian banjir">
      <div className="tl-meta">
        <p className="label">Lini masa kejadian</p>
        <p className="tl-readout num">
          <span ref={readoutRef}>{`${labelYm(range[0])} – ${labelYm(range[1])}`}</span>
        </p>
        <p className="tl-count">
          <span ref={countRef} className="num">
            {countIn(range[0], range[1])}
          </span>{" "}
          kejadian dalam rentang
        </p>
        <p className="tl-key">
          <span className="tl-key-bar" aria-hidden="true" /> kejadian/bulan
          <span className="tl-key-rain" aria-hidden="true" /> curah hujan
        </p>
        <div className="tl-actions">
          <button className="btn-square tl-btn" onClick={togglePlay} aria-pressed={playing}>
            {playing ? (
              <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">
                <path d="M2.5 1.5v8M8.5 1.5v8" stroke="currentColor" strokeWidth="2" />
              </svg>
            ) : (
              <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">
                <path d="M2.5 1.2 9.5 5.5l-7 4.3z" fill="currentColor" />
              </svg>
            )}
            <span>{playing ? "Jeda" : "Putar"}</span>
          </button>
          <button className="btn-square tl-btn" onClick={showAll} disabled={isFull && !playing}>
            <span>Semua</span>
          </button>
        </div>
      </div>

      <div className="tl-track" ref={trackRef}>
        <svg className="tl-hist" viewBox={`0 0 ${n} 100`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <clipPath id="tl-window">
              <rect ref={clipRef} x={0} y={0} width={n} height={100} />
            </clipPath>
          </defs>
          <g className="tl-ticks">
            {bins.map((b, i) => (
              <line key={b.ym} x1={i + 0.5} x2={i + 0.5} y1={b.ym % 12 === 0 ? 88 : 95} y2={100} />
            ))}
          </g>
          <RainArea rain={rain} />
          <Bars bins={bins} maxCount={maxCount} className="tl-bars-dim" />
          <Bars bins={bins} maxCount={maxCount} className="tl-bars-live" clip="url(#tl-window)" />
        </svg>

        <div className="tl-band" ref={bandRef} aria-hidden="true" />

        {years.map((y) => (
          <span key={y.year} className="tl-year num" style={{ left: `${y.left}%` }}>
            {y.year}
          </span>
        ))}

        {(["start", "end"] as const).map((which) => {
          const value = which === "start" ? range[0] : range[1];
          return (
            <button
              key={which}
              ref={which === "start" ? startHandleRef : endHandleRef}
              className={`tl-handle tl-handle-${which}`}
              style={{ left: `${pct(value)}%` }}
              role="slider"
              aria-label={which === "start" ? "Awal periode" : "Akhir periode"}
              aria-valuemin={minYm}
              aria-valuemax={maxYm}
              aria-valuenow={value}
              aria-valuetext={labelYm(value)}
              onPointerDown={startDrag(which)}
              onKeyDown={onKey(which)}
            />
          );
        })}
      </div>
    </section>
  );
}

function Bars({ bins, maxCount, className, clip }: { bins: MonthBin[]; maxCount: number; className: string; clip?: string }) {
  return (
    <g className={className} clipPath={clip}>
      {bins.map((b, i) =>
        b.count === 0 ? null : (
          <rect
            key={b.ym}
            x={i + 0.16}
            width={0.68}
            y={86 - (b.count / maxCount) * 80}
            height={(b.count / maxCount) * 80}
            fill={RECENCY_META[b.recency].color}
          />
        ),
      )}
    </g>
  );
}

/** Stepped area of monthly rainfall, scaled to its own maximum, behind the bars. */
function RainArea({ rain }: { rain: (number | null)[] }) {
  const max = Math.max(1, ...rain.map((v) => v ?? 0));
  let d = "";
  let open = false;
  rain.forEach((mm, i) => {
    if (mm == null) {
      if (open) d += ` L${i} 86 Z`;
      open = false;
      return;
    }
    const y = 86 - (mm / max) * 80;
    d += open ? ` L${i} ${y.toFixed(2)}` : ` M${i} 86 L${i} ${y.toFixed(2)}`;
    d += ` L${i + 1} ${y.toFixed(2)}`;
    open = true;
  });
  if (open) d += ` L${rain.length} 86 Z`;
  return <path className="tl-rain" d={d.trim()} />;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
