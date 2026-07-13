import { useEffect, useRef } from "react";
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
  onClose: () => void;
  ready: boolean;
}

export default function DetailPanel({ event, cityName, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const open = event !== null;

  // Move focus into the panel on open; close on Escape.
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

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
            <button
              ref={closeRef}
              className="dp-close"
              onClick={onClose}
              aria-label="Tutup panel detail"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.6" />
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

          <div className="dp-precision" role="note">
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" className="dp-info">
              <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.3" />
              <path d="M8 7v4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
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
