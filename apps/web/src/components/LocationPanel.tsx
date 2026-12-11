import { useEffect, useRef } from "react";
import { depthLabel } from "../lib/events";
import { formatDateID, formatDMS } from "../lib/format";
import { formatDistance } from "../lib/geo";
import type { HazardLevel, LocationReport } from "../lib/locationReport";
import { HAZARD_OPACITY } from "../lib/map/layers";
import LeaderRow from "./ui/LeaderRow";
import { slugify } from "../lib/slug";
import "./DetailPanel.css";
import "./LocationPanel.css";

interface Props {
  cityId: string;
  report: LocationReport;
  onClose: () => void;
  onOpenEvent: (id: string) => void;
}

const HAZARD_LABEL: Record<HazardLevel, string> = {
  tinggi: "Rawan tinggi",
  sedang: "Rawan sedang",
  rendah: "Rawan rendah",
};

/** Plain-language reading of the report — what it suggests, and what it doesn't. */
function reading(r: LocationReport): string {
  if (!r.kelurahan) return "Titik ini di luar batas Kota Samarinda, jadi tidak ada data untuk dibandingkan.";
  const count = r.history?.events.length ?? 0;
  const low = r.hazard === "tinggi" || r.hazard === "sedang";
  if (low && count > 0)
    return `Titik ini berada di tanah rendah dekat sungai, dan ${r.kelurahan.name} punya ${count} catatan banjir. Tanyakan ke warga sekitar kapan terakhir air masuk rumah.`;
  if (low) return "Titik ini berada di tanah rendah dekat sungai, meski belum ada catatan banjir di kelurahan ini dalam data kami.";
  if (count > 0)
    return `Titik ini tidak termasuk tanah rendah dekat sungai, tapi ${r.kelurahan.name} punya ${count} catatan banjir — sering kali genangan akibat drainase, yang tidak terlihat dari kontur tanah.`;
  return "Tidak ada catatan banjir di kelurahan ini dan titiknya bukan tanah rendah dekat sungai. Itu bukan jaminan aman: data kami belum lengkap.";
}

/** Answers "seberapa rawan lokasi saya?" for one point, from data already on the page. */
export default function LocationPanel({ cityId, report, onClose, onOpenEvent }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [lng, lat] = report.point;
  const history = report.history;

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [report.point, onClose]);

  return (
    <aside className="detail sheet location" role="dialog" aria-modal="false" aria-labelledby="location-title">
      <header className="dt-head">
        <div>
          <p className="label num">
            Cek lokasi · {formatDMS(lat, "lat", true)} {formatDMS(lng, "lng", true)}
          </p>
          <h2 id="location-title" className="dt-title display">
            {report.kelurahan?.name ?? "Di luar Samarinda"}
          </h2>
        </div>
        <button ref={closeRef} className="btn-square dt-close" onClick={onClose} aria-label="Tutup cek lokasi">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        </button>
      </header>

      <p className="loc-reading">{reading(report)}</p>

      <dl className="dt-rows">
        {report.kelurahan && <LeaderRow term="Kecamatan">{report.kelurahan.kecamatan}</LeaderRow>}
        <LeaderRow term="Zona estimasi">
          {report.hazard ? (
            <span className="loc-zone">
              <span
                className="loc-swatch"
                style={{ background: `rgba(74,168,192,${HAZARD_OPACITY[report.hazard] * 2.2})` }}
                aria-hidden="true"
              />
              {HAZARD_LABEL[report.hazard]}
            </span>
          ) : (
            <em>di luar zona</em>
          )}
        </LeaderRow>
        {history && (
          <>
            <LeaderRow term="Catatan banjir">
              <span className="num">{history.events.length}</span> kejadian sejak 2020
            </LeaderRow>
            {history.latest && <LeaderRow term="Terakhir">{formatDateID(history.latest.date)}</LeaderRow>}
            {history.deepestCm != null && (
              <LeaderRow term="Terdalam">
                <span className="num">{history.deepestCm} cm</span>
              </LeaderRow>
            )}
          </>
        )}
      </dl>

      {report.nearest && (
        <section className="dt-history" aria-labelledby="location-nearest">
          <h3 id="location-nearest" className="label">
            Kejadian tercatat terdekat
          </h3>
          <button className="loc-nearest" onClick={() => onOpenEvent(report.nearest!.event.id)}>
            <span className="num loc-distance">{formatDistance(report.nearest.distanceM)}</span>
            <span>
              {report.nearest.event.kelurahan} · {formatDateID(report.nearest.event.date)}
              {depthLabel(report.nearest.event) ? ` · ${depthLabel(report.nearest.event)}` : ""}
            </span>
            <span className="loc-open" aria-hidden="true">
              →
            </span>
          </button>
          {report.nearest.event.precision === "kelurahan" && (
            <p className="loc-note">Jarak ke titik perkiraan kelurahan, bukan lokasi genangan persisnya.</p>
          )}
        </section>
      )}

      {report.kelurahan && (
        <a className="dt-page-link" href={`/${cityId}/kelurahan/${slugify(report.kelurahan.name)}`}>
          Riwayat lengkap {report.kelurahan.name} <span aria-hidden="true">→</span>
        </a>
      )}

      <p className="dt-foot">
        Berdasarkan catatan yang tersedia dan estimasi elevasi — bukan jaminan aman atau rawan. Lokasi ini
        dihitung di perangkatmu dan tidak dikirim ke server mana pun.
      </p>
    </aside>
  );
}
