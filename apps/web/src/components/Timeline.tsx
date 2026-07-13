import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { labelYm, type MonthBin } from "../lib/events";
import "./Timeline.css";

interface Props {
  bins: MonthBin[];
  minYm: number;
  maxYm: number;
  ready: boolean;
  onRange: (startYm: number, endYm: number) => void;
}

const SWEEP_MS = 850;

export default function Timeline({ bins, minYm, maxYm, ready, onRange }: Props) {
  const n = maxYm - minYm + 1;
  const maxCount = useMemo(() => Math.max(1, ...bins.map((b) => b.count)), [bins]);

  // Prefix sums for O(1) "events in [start,end]" during drag.
  const prefix = useMemo(() => {
    const p = new Array(bins.length + 1).fill(0);
    for (let i = 0; i < bins.length; i++) p[i + 1] = p[i] + bins[i]!.count;
    return p;
  }, [bins]);

  // Live values live in refs (no re-render on drag); state mirrors for aria + labels.
  const startRef = useRef(minYm);
  const endRef = useRef(maxYm);
  const [range, setRange] = useState<[number, number]>([minYm, maxYm]);

  const trackRef = useRef<HTMLDivElement>(null);
  const bandRef = useRef<HTMLDivElement>(null);
  const thumbStartRef = useRef<HTMLButtonElement>(null);
  const thumbEndRef = useRef<HTMLButtonElement>(null);
  const clipRef = useRef<SVGRectElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);

  const pct = useCallback((ym: number) => ((ym - minYm) / (n - 1)) * 100, [minYm, n]);

  // Push current start/end into the DOM + the map. Never triggers a React render.
  const paint = useCallback(
    (start: number, end: number) => {
      const sPct = pct(start);
      const ePct = pct(end);
      if (thumbStartRef.current) thumbStartRef.current.style.left = `${sPct}%`;
      if (thumbEndRef.current) thumbEndRef.current.style.left = `${ePct}%`;
      if (bandRef.current) {
        bandRef.current.style.left = `${sPct}%`;
        bandRef.current.style.width = `${ePct - sPct}%`;
      }
      if (clipRef.current) {
        clipRef.current.setAttribute("x", String(start - minYm));
        clipRef.current.setAttribute("width", String(end - start + 1));
      }
      const startIdx = start - minYm;
      const endIdx = end - minYm;
      if (readoutRef.current) readoutRef.current.textContent = `${labelYm(start)} – ${labelYm(end)}`;
      if (countRef.current) countRef.current.textContent = String(prefix[endIdx + 1]! - prefix[startIdx]!);
      onRange(start, end);
    },
    [pct, minYm, prefix, onRange],
  );

  // Load orchestration: reveal events oldest → newest, then settle on full range.
  useEffect(() => {
    if (!ready) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    startRef.current = minYm;
    if (reduce) {
      endRef.current = maxYm;
      paint(minYm, maxYm);
      setRange([minYm, maxYm]);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / SWEEP_MS);
      const end = Math.round(minYm + p * (maxYm - minYm));
      endRef.current = end;
      paint(minYm, end);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setRange([minYm, maxYm]);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, minYm, maxYm, paint]);

  // Pointer drag for a thumb.
  const startDrag = useCallback(
    (which: "start" | "end") => (e: React.PointerEvent) => {
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      const rect = trackRef.current!.getBoundingClientRect();
      const move = (ev: PointerEvent) => {
        const frac = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width));
        let ym = Math.round(minYm + frac * (n - 1));
        if (which === "start") {
          ym = Math.min(ym, endRef.current);
          startRef.current = ym;
        } else {
          ym = Math.max(ym, startRef.current);
          endRef.current = ym;
        }
        paint(startRef.current, endRef.current);
      };
      const up = (ev: PointerEvent) => {
        (e.target as HTMLElement).releasePointerCapture?.(ev.pointerId);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        setRange([startRef.current, endRef.current]);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    },
    [minYm, n, paint],
  );

  // Keyboard support on each thumb.
  const onKey = useCallback(
    (which: "start" | "end") => (e: React.KeyboardEvent) => {
      const step = e.shiftKey || e.key === "PageUp" || e.key === "PageDown" ? 12 : 1;
      let delta = 0;
      if (e.key === "ArrowLeft" || e.key === "ArrowDown" || e.key === "PageDown") delta = -step;
      else if (e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "PageUp") delta = step;
      else if (e.key === "Home") delta = -9999;
      else if (e.key === "End") delta = 9999;
      else return;
      e.preventDefault();
      if (which === "start") {
        startRef.current = clamp(startRef.current + delta, minYm, endRef.current);
      } else {
        endRef.current = clamp(endRef.current + delta, startRef.current, maxYm);
      }
      paint(startRef.current, endRef.current);
      setRange([startRef.current, endRef.current]);
    },
    [minYm, maxYm, paint],
  );

  // Year ticks (Jan of each year in range).
  const yearTicks = useMemo(() => {
    const startYear = Math.floor(minYm / 12);
    const endYear = Math.floor(maxYm / 12);
    const ticks: { year: number; left: number }[] = [];
    for (let y = startYear; y <= endYear; y++) ticks.push({ year: y, left: pct(y * 12) });
    return ticks;
  }, [minYm, maxYm, pct]);

  const initialCount = prefix[range[1] - minYm + 1]! - prefix[range[0] - minYm]!;

  return (
    <section className="timeline" aria-label="Lini masa kejadian banjir">
      <div className="tl-head mono">
        <span className="tl-label">LINI MASA</span>
        <span className="tl-readout">
          <span ref={readoutRef}>{`${labelYm(range[0])} – ${labelYm(range[1])}`}</span>
          <span className="tl-count">
            · <span ref={countRef}>{initialCount}</span> kejadian
          </span>
        </span>
      </div>

      <div className="tl-track" ref={trackRef}>
        <svg
          className="tl-hist"
          viewBox={`0 0 ${n} 100`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <clipPath id="tl-range-clip">
              <rect ref={clipRef} x={0} y={0} width={n} height={100} />
            </clipPath>
          </defs>
          <g className="tl-bars-base">
            {bins.map((b, i) => (
              <rect
                key={b.ym}
                x={i + 0.15}
                width={0.7}
                y={100 - barH(b.count, maxCount)}
                height={barH(b.count, maxCount)}
              />
            ))}
          </g>
          <g className="tl-bars-active" clipPath="url(#tl-range-clip)">
            {bins.map((b, i) => (
              <rect
                key={b.ym}
                x={i + 0.15}
                width={0.7}
                y={100 - barH(b.count, maxCount)}
                height={barH(b.count, maxCount)}
              />
            ))}
          </g>
        </svg>

        <div className="tl-band" ref={bandRef} aria-hidden="true" />

        {yearTicks.map((t) => (
          <span key={t.year} className="tl-year mono" style={{ left: `${t.left}%` }}>
            {t.year}
          </span>
        ))}

        <button
          ref={thumbStartRef}
          className="tl-thumb"
          style={{ left: `${pct(range[0])}%` }}
          role="slider"
          tabIndex={0}
          aria-label="Awal periode"
          aria-valuemin={minYm}
          aria-valuemax={maxYm}
          aria-valuenow={range[0]}
          aria-valuetext={labelYm(range[0])}
          onPointerDown={startDrag("start")}
          onKeyDown={onKey("start")}
        />
        <button
          ref={thumbEndRef}
          className="tl-thumb"
          style={{ left: `${pct(range[1])}%` }}
          role="slider"
          tabIndex={0}
          aria-label="Akhir periode"
          aria-valuemin={minYm}
          aria-valuemax={maxYm}
          aria-valuenow={range[1]}
          aria-valuetext={labelYm(range[1])}
          onPointerDown={startDrag("end")}
          onKeyDown={onKey("end")}
        />
      </div>
    </section>
  );
}

function barH(count: number, maxCount: number): number {
  if (count === 0) return 2; // a visible floor so empty months still read as a baseline
  return 8 + (count / maxCount) * 88;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
