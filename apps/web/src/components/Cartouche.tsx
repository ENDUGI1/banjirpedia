import { useId, useState } from "react";
import { riskProfileOf } from "../lib/cities";
import type { CityConfig } from "../lib/cities/types";
import { RECENCY_META, RECENCY_ORDER, type EventSummary } from "../lib/events";
import { HAZARD_OPACITY, type LayerGroup } from "../lib/map/layers";
import { INTENSITY_META } from "../lib/weather/meta";
import type { WeatherState } from "../lib/weather/types";
import "./Cartouche.css";

interface Props {
  city: CityConfig;
  summary: EventSummary;
  weather: WeatherState | null;
  visible: Record<LayerGroup, boolean>;
  onToggle: (group: LayerGroup) => void;
  hasHazard: boolean;
  hasKelurahan: boolean;
  degraded: boolean;
}

const startsOpen = () =>
  typeof window === "undefined" || !window.matchMedia("(max-width: 720px)").matches;

/** The chart's title block: what this map is, what's on it, and where it came from. */
export default function Cartouche({
  city,
  summary,
  weather,
  visible,
  onToggle,
  hasHazard,
  hasKelurahan,
  degraded,
}: Props) {
  const [open, setOpen] = useState(startsOpen);
  const bodyId = useId();
  const profile = riskProfileOf(city);

  return (
    <section className={`cartouche sheet${open ? " open" : ""}`} aria-labelledby={`${bodyId}-title`}>
      <header className="ct-head">
        <div>
          <p className="label">Peta riwayat banjir · {city.province}</p>
          <h1 id={`${bodyId}-title`} className="ct-title display">
            {city.name}
          </h1>
        </div>
        <button
          className="btn-square ct-collapse"
          aria-expanded={open}
          aria-controls={bodyId}
          aria-label={open ? "Ringkas panel" : "Buka legenda dan cuaca"}
          onClick={() => setOpen((v) => !v)}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        </button>
      </header>

      <p className="ct-profile">
        <span className="ct-profile-name">{profile.label}.</span> {profile.tagline}.
      </p>

      <dl className="ct-stats">
        <Stat value={summary.events} unit="kejadian tercatat" />
        <Stat value={summary.kelurahan} unit="kelurahan terdampak" />
        <Stat value={summary.fromYear ?? "–"} unit="data sejak" />
      </dl>

      <div id={bodyId} className="ct-body" hidden={!open}>
        <WeatherLine weather={weather} />

        <fieldset className="ct-legend">
          <legend className="label">Legenda</legend>

          <LegendToggle checked={visible.events} onChange={() => onToggle("events")} label="Titik banjir">
            <ul className="ct-keys">
              {RECENCY_ORDER.map((r) => (
                <li key={r}>
                  <span className="ct-dot" style={{ background: RECENCY_META[r].color }} aria-hidden="true" />
                  {RECENCY_META[r].label}
                </li>
              ))}
              <li className="ct-keys-sep">
                <span className="ct-mark solid" aria-hidden="true" />
                koordinat BPBD
              </li>
              <li>
                <span className="ct-mark hollow" aria-hidden="true" />
                area kelurahan (perkiraan)
              </li>
              <li className="ct-keys-note">Ukuran titik = tinggi air maksimum</li>
            </ul>
          </LegendToggle>

          {hasHazard && (
            <LegendToggle checked={visible.hazard} onChange={() => onToggle("hazard")} label="Zona rawan genangan">
              <ul className="ct-keys ct-keys-inline">
                {(Object.keys(HAZARD_OPACITY) as (keyof typeof HAZARD_OPACITY)[]).map((level) => (
                  <li key={level}>
                    <span
                      className="ct-swatch"
                      style={{ background: `rgba(74,168,192,${HAZARD_OPACITY[level] * 1.6})` }}
                      aria-hidden="true"
                    />
                    {level}
                  </li>
                ))}
              </ul>
              <p className="ct-caveat">
                Tanah rendah dekat sungai {city.rivers.join(" & ")} menurut elevasi Copernicus (HAND) — estimasi,
                bukan prediksi resmi.
              </p>
            </LegendToggle>
          )}

          {hasKelurahan && (
            <LegendToggle checked={visible.kelurahan} onChange={() => onToggle("kelurahan")} label="Batas kelurahan">
              <p className="ct-caveat">59 kelurahan dari OpenStreetMap.</p>
            </LegendToggle>
          )}
        </fieldset>

        <p className="ct-sources">
          Sumber: {city.dataSources.map((s) => s.name).join(" · ")}
        </p>
        {degraded && (
          <p className="ct-degraded" role="status">
            Peta dasar gagal dimuat — mode ringan. Data banjir tetap tampil.
          </p>
        )}
      </div>
    </section>
  );
}

function Stat({ value, unit }: { value: number | string; unit: string }) {
  return (
    <div className="ct-stat">
      <dt className="sr-only">{unit}</dt>
      <dd>
        <span className="ct-stat-value num">{value}</span>
        <span className="ct-stat-unit" aria-hidden="true">{unit}</span>
      </dd>
    </div>
  );
}

function LegendToggle({
  checked,
  onChange,
  label,
  children,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`ct-layer${checked ? "" : " off"}`}>
      <label className="ct-check">
        <input type="checkbox" checked={checked} onChange={onChange} />
        <span className="ct-box" aria-hidden="true" />
        <span className="ct-layer-name">{label}</span>
      </label>
      {children}
    </div>
  );
}

function WeatherLine({ weather }: { weather: WeatherState | null }) {
  if (!weather) {
    return <div className="ct-weather loading">Memuat cuaca BMKG…</div>;
  }
  const meta = INTENSITY_META[weather.intensity];
  const details = [
    weather.tempC != null ? `${Math.round(weather.tempC)}°C` : null,
    weather.humidity != null ? `RH ${weather.humidity}%` : null,
  ].filter(Boolean);
  const time = weather.time?.slice(11, 16);

  return (
    <div className="ct-weather" style={{ ["--accent" as string]: meta.color }}>
      <p className="label">Cuaca kini{weather.area ? ` · ${weather.area}` : ""}</p>
      <p className="ct-weather-main">
        <strong>{meta.label}</strong>
        {details.length > 0 && <span className="num">{details.join(" · ")}</span>}
      </p>
      {!weather.unavailable && (
        <p className="ct-weather-meta">
          BMKG: {weather.description}
          {time ? ` · prakiraan ${time} WITA` : ""}
        </p>
      )}
    </div>
  );
}
