import { useEffect, useMemo, useRef } from "react";
import {
  depthLabel,
  KIND_LABEL,
  kelurahanHistory,
  recencyOf,
  RECENCY_META,
  type FloodEvent,
} from "../lib/events";
import { formatDateID } from "../lib/format";
import type { EventRain } from "../lib/rainfall";
import LeaderRow from "./ui/LeaderRow";
import { slugify } from "../lib/slug";
import "./DetailPanel.css";

interface Props {
  cityId: string;
  event: FloodEvent;
  allEvents: readonly FloodEvent[];
  /** Rain (ERA5) on the day and the three days to it; null if unknown. */
  rain: EventRain | null;
  fromYear: number;
  toYear: number;
  onClose: () => void;
  onSelect: (id: string) => void;
}

const RECENT_LIMIT = 5;

/** One flood record, then the kelurahan's whole history behind it. */
export default function DetailPanel({ cityId, event, allEvents, rain, fromYear, toYear, onClose, onSelect }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const history = useMemo(
    () => kelurahanHistory(allEvents, event.kelurahan, fromYear, toYear),
    [allEvents, event.kelurahan, fromYear, toYear],
  );
  const recency = RECENCY_META[recencyOf(event.ym)];
  const maxPerYear = Math.max(1, ...history.perYear.map((y) => y.count));

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [event.id, onClose]);

  return (
    <aside className="detail sheet" role="dialog" aria-modal="false" aria-labelledby="detail-title">
      <header className="dt-head">
        <div>
          <p className="label">Kejadian banjir · Kec. {event.kecamatan}</p>
          <h2 id="detail-title" className="dt-title display">
            {event.kelurahan}
          </h2>
        </div>
        <button ref={closeRef} className="btn-square dt-close" onClick={onClose} aria-label="Tutup detail">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        </button>
      </header>

      <dl className="dt-rows">
        <LeaderRow term="Tanggal">{formatDateID(event.date)}</LeaderRow>
        <LeaderRow term="Jenis">{KIND_LABEL[event.kind]}</LeaderRow>
        {event.place && <LeaderRow term="Lokasi">{event.place}</LeaderRow>}
        <LeaderRow term="Tinggi air">
          {depthLabel(event) ? <span className="num">{depthLabel(event)}</span> : <em>tidak tercatat</em>}
        </LeaderRow>
        {event.affected && <LeaderRow term="Terdampak">{event.affected}</LeaderRow>}
        {event.event_total && <LeaderRow term="Total kejadian">{event.event_total}</LeaderRow>}
        {rain && (
          <LeaderRow term="Hujan">
            <span className="num">
              {rain.day_mm} mm · {rain.three_day_mm} mm/3 hari
            </span>
          </LeaderRow>
        )}
        <LeaderRow term="Umur data">
          <span className="dt-recency" style={{ ["--accent" as string]: recency.color }}>
            {recency.label}
          </span>
        </LeaderRow>
        <LeaderRow term="Presisi">{event.precision === "titik" ? "koordinat BPBD" : "area kelurahan"}</LeaderRow>
        <LeaderRow term="Sumber">
          {event.source_url ? (
            <a href={event.source_url} target="_blank" rel="noopener noreferrer">
              {event.source}
              <span aria-hidden="true"> ↗</span>
            </a>
          ) : (
            event.source
          )}
        </LeaderRow>
      </dl>

      {event.note && <p className="dt-note">“{event.note}”</p>}

      <section className="dt-history" aria-labelledby="detail-history">
        <h3 id="detail-history" className="label">
          Riwayat {event.kelurahan}, {fromYear}–{toYear}
        </h3>

        <div className="dt-figs">
          <Figure value={history.events.length} unit="kejadian" />
          <Figure value={history.deepestCm != null ? `${history.deepestCm}` : "–"} unit="cm terdalam" />
          <Figure value={history.latest?.year ?? "–"} unit="terakhir" />
        </div>

        <ol className="dt-years" aria-label="Jumlah kejadian per tahun">
          {history.perYear.map(({ year, count }) => (
            <li key={year} className={year === event.year ? "current" : undefined}>
              <span className="dt-year-count num">{count || ""}</span>
              <span className="dt-year-bar" style={{ height: `${(count / maxPerYear) * 100}%` }} />
              <span className="dt-year-label num">'{String(year).slice(2)}</span>
              <span className="sr-only">
                {year}: {count} kejadian
              </span>
            </li>
          ))}
        </ol>

        <ul className="dt-list">
          {history.events.slice(0, RECENT_LIMIT).map((e) => (
            <li key={e.id}>
              <button
                className={`dt-list-item${e.id === event.id ? " current" : ""}`}
                onClick={() => onSelect(e.id)}
                aria-current={e.id === event.id ? "true" : undefined}
              >
                <span>{formatDateID(e.date)}</span>
                <span className="dt-leader" aria-hidden="true" />
                <span className="num">{depthLabel(e) ?? "–"}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <a className="dt-page-link" href={`/${cityId}/kelurahan/${slugify(event.kelurahan)}`}>
        Halaman lengkap {event.kelurahan} <span aria-hidden="true">→</span>
      </a>

      <p className="dt-foot">
        {event.precision === "titik"
          ? "Titik ini koordinat yang dicatat BPBD Kota Samarinda."
          : `Sumber hanya menyebut kelurahan, jadi titik ini mewakili seluruh ${event.kelurahan} (garis putih), bukan lokasi genangan persisnya.`}
        {rain && " Curah hujan dari reanalisis ERA5 (~25 km), bukan alat ukur di lokasi."}
      </p>
    </aside>
  );
}


function Figure({ value, unit }: { value: number | string; unit: string }) {
  return (
    <p className="dt-fig">
      <span className="num">{value}</span> {unit}
    </p>
  );
}
