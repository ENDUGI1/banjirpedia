import { useEffect, useMemo, useRef } from "react";
import {
  formatDateID,
  recencyOf,
  RECENCY_LABEL,
  RECENCY_COLOR,
  type FloodEvent,
} from "../lib/events";
import "./DetailPanel.css";

export type { FloodEvent } from "../lib/events";

interface Props {
  event: FloodEvent | null;
  cityName: string;
  allEvents: FloodEvent[];
  onClose: () => void;
}

const FIRST_YEAR = 2020;

export default function DetailPanel({ event, cityName, allEvents, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const open = event !== null;

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Everything ever recorded for this kelurahan — the panel's "history".
  const history = useMemo(() => {
    if (!event) return [] as FloodEvent[];
    return allEvents
      .filter((e) => e.kelurahan === event.kelurahan)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [event, allEvents]);

  const stats = useMemo(() => {
    const lastYear = new Date().getFullYear();
    const years = Array.from({ length: lastYear - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);
    const perYear = years.map((y) => ({
      year: y,
      count: history.filter((e) => e.year === y).length,
    }));
    const depths = history.map((e) => e.depth_cm).filter((d): d is number => d != null);
    return {
      total: history.length,
      perYear,
      maxPerYear: Math.max(1, ...perYear.map((p) => p.count)),
      deepest: depths.length ? Math.max(...depths) : null,
      latest: history[0]?.date ?? null,
    };
  }, [history]);

  const recency = event ? recencyOf(event.ym) : "lama";

  return (
    <aside
      className={`detail-panel${open ? " open" : ""}`}
      role="dialog"
      aria-modal="false"
      aria-hidden={!open}
      aria-label={event ? `Detail kejadian banjir ${event.kelurahan}` : undefined}
    >
      {event && (
        <div className="dp-inner">
          <div className="dp-head">
            <div>
              <p className="dp-kicker mono">KEJADIAN BANJIR</p>
              <h2 className="dp-title">{event.kelurahan}</h2>
              <p className="dp-sub mono">
                Kec. {event.kecamatan} · {cityName}
              </p>
            </div>
            <button ref={closeRef} className="dp-close" onClick={onClose} aria-label="Tutup panel detail">
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </button>
          </div>

          <div className="dp-recency">
            <span className="dp-dot" style={{ background: RECENCY_COLOR[recency] }} aria-hidden="true" />
            <span className="mono">{RECENCY_LABEL[recency]}</span>
          </div>

          <dl className="dp-grid">
            <div className="dp-cell">
              <dt className="mono">Tanggal</dt>
              <dd>{formatDateID(event.date)}</dd>
            </div>
            <div className="dp-cell">
              <dt className="mono">Kedalaman</dt>
              <dd>
                {event.depth_cm != null ? (
                  <span className="mono dp-depth">{event.depth_cm} cm</span>
                ) : (
                  <span className="dp-muted">tidak tercatat</span>
                )}
              </dd>
            </div>
          </dl>

          {event.note && <p className="dp-note">{event.note}</p>}

          {/* Kelurahan history — the story behind this one point. */}
          <section className="dp-history" aria-label={`Riwayat banjir ${event.kelurahan}`}>
            <h3 className="dp-h3 mono">RIWAYAT KELURAHAN</h3>
            <div className="dp-stats">
              <div>
                <span className="dp-stat-num mono">{stats.total}</span>
                <span className="dp-stat-lbl">kejadian tercatat</span>
              </div>
              <div>
                <span className="dp-stat-num mono">
                  {stats.deepest != null ? `${stats.deepest}` : "–"}
                  {stats.deepest != null && <span className="dp-unit"> cm</span>}
                </span>
                <span className="dp-stat-lbl">terdalam</span>
              </div>
              <div>
                <span className="dp-stat-num mono">
                  {stats.latest ? stats.latest.slice(0, 4) : "–"}
                </span>
                <span className="dp-stat-lbl">terakhir</span>
              </div>
            </div>

            <div className="dp-spark" role="img" aria-label={`Kejadian per tahun di ${event.kelurahan}`}>
              {stats.perYear.map((p) => (
                <div key={p.year} className="dp-spark-col">
                  <div className="dp-spark-bar-wrap">
                    <div
                      className={`dp-spark-bar${p.year === event.year ? " current" : ""}`}
                      style={{ height: `${(p.count / stats.maxPerYear) * 100}%` }}
                      title={`${p.year}: ${p.count} kejadian`}
                    />
                  </div>
                  <span className="dp-spark-year mono">{`'${String(p.year).slice(2)}`}</span>
                </div>
              ))}
            </div>
          </section>

          <div className="dp-precision" role="note">
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" className="dp-info">
              <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.3" />
              <path d="M8 7v4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="8" cy="4.6" r="0.9" fill="currentColor" />
            </svg>
            <span>
              Titik adalah <strong>centroid kelurahan</strong>, bukan koordinat GPS presisi.
            </span>
          </div>

          <div className="dp-source">
            <span className="dp-source-label mono">Sumber</span>
            {event.source_url ? (
              <a href={event.source_url} target="_blank" rel="noopener noreferrer">
                {event.source}
              </a>
            ) : (
              <span>{event.source}</span>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
