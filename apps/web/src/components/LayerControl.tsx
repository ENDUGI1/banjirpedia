import { useState } from "react";
import { RECENCY } from "../lib/events";
import "./LayerControl.css";

interface Props {
  showEvents: boolean;
  showHazard: boolean;
  hasHazard: boolean;
  onToggleEvents: () => void;
  onToggleHazard: () => void;
}

const RECENCY_LEGEND = [
  { color: RECENCY.awasColor, label: "12 bulan terakhir" },
  { color: RECENCY.siagaColor, label: "1–3 tahun terakhir" },
  { color: RECENCY.oldColor, label: "lebih lama" },
];

const HAZARD_LEGEND = [
  { opacity: 0.28, label: "tinggi" },
  { opacity: 0.16, label: "sedang" },
  { opacity: 0.08, label: "rendah" },
];

export default function LayerControl({
  showEvents,
  showHazard,
  hasHazard,
  onToggleEvents,
  onToggleHazard,
}: Props) {
  const [open, setOpen] = useState(() =>
    typeof window === "undefined" ? true : !window.matchMedia("(max-width: 720px)").matches,
  );

  return (
    <div className={`layer-control${open ? " open" : ""}`}>
      <button
        className="lc-toggle mono"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 2 14 5 8 8 2 5z" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <path d="M2 8l6 3 6-3M2 11l6 3 6-3" fill="none" stroke="currentColor" strokeWidth="1.2" />
        </svg>
        <span>LAPISAN</span>
        <svg className="lc-chev" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      </button>

      {open && (
        <div className="lc-body">
          <div className="lc-layer">
            <button
              className="lc-switch"
              role="switch"
              aria-checked={showEvents}
              onClick={onToggleEvents}
            >
              <span className="lc-track" aria-hidden="true">
                <span className="lc-knob" />
              </span>
              <span className="lc-name">Titik banjir</span>
            </button>
            {showEvents && (
              <ul className="lc-legend">
                {RECENCY_LEGEND.map((r) => (
                  <li key={r.label}>
                    <span className="lc-dot" style={{ background: r.color }} aria-hidden="true" />
                    <span className="mono">{r.label}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {hasHazard && (
            <div className="lc-layer">
              <button
                className="lc-switch"
                role="switch"
                aria-checked={showHazard}
                onClick={onToggleHazard}
              >
                <span className="lc-track" aria-hidden="true">
                  <span className="lc-knob" />
                </span>
                <span className="lc-name">Zona rawan genangan</span>
              </button>
              {showHazard && (
                <>
                  <ul className="lc-legend">
                    {HAZARD_LEGEND.map((h) => (
                      <li key={h.label}>
                        <span
                          className="lc-swatch"
                          style={{ background: `rgba(74,168,192,${h.opacity})` }}
                          aria-hidden="true"
                        />
                        <span className="mono">{h.label}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="lc-note">
                    Estimasi zona rendah dekat sungai — bukan prediksi resmi.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
