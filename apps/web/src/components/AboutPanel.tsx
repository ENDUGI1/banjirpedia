import { useEffect, useRef, useState } from "react";
import type { DataSource } from "../lib/cities/types";
import "./AboutPanel.css";

interface Props {
  cityName: string;
  sources: DataSource[];
}

export default function AboutPanel({ cityName, sources }: Props) {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Return focus to the trigger when the dialog closes.
  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <>
      <button
        ref={triggerRef}
        className="about-btn"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Tentang Banjirpedia dan sumber data"
      >
        <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <path d="M8 7v4.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="8" cy="4.7" r="0.9" fill="currentColor" />
        </svg>
        <span className="about-btn-label">Tentang</span>
      </button>

      {open && (
        <div className="about-scrim" onClick={close}>
          <div
            className="about-modal sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="about-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="about-head">
              <div>
                <p className="label">Tentang proyek</p>
                <h2 id="about-title" className="about-title display">Banjirpedia</h2>
              </div>
              <button ref={closeRef} className="about-close btn-square" onClick={close} aria-label="Tutup">
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              </button>
            </div>

            <p className="about-lead">
              Peta yang menjawab tiga pertanyaan warga {cityName} saat hujan turun:
              <strong> di mana biasanya banjir</strong>, <strong>seberapa rawan lokasimu</strong>,
              dan <strong>apakah sekarang hujan deras</strong>.
            </p>

            <section className="about-sec">
              <h3 className="about-h3 label">Sumber data</h3>
              <ul className="about-sources">
                {sources.map((s) => (
                  <li key={s.name}>
                    <span className="about-src-name">
                      {s.url ? (
                        <a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a>
                      ) : (
                        s.name
                      )}
                    </span>
                    <span className="about-src-role">{s.role}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="about-sec">
              <h3 className="about-h3 label">Batas data</h3>
              <p className="about-note">
                Kejadian 2023–2024 berasal dari <strong>rekap resmi BPBD Kota Samarinda</strong>; tahun lain
                hanya memuat kejadian besar yang diberitakan, jadi peta ini <strong>tidak lengkap</strong>.
                Titik padat adalah koordinat BPBD; titik berongga hanya mewakili kelurahan. Kejadian tanpa
                lokasi yang jelas tidak dipetakan.
              </p>
              <p className="about-note">
                Zona rawan adalah <strong>estimasi tanah rendah dekat sungai</strong> dari elevasi Copernicus
                (HAND), bukan model hidrologi atau prediksi resmi. Genangan akibat drainase tersumbat sering
                terjadi di luar zona ini.
              </p>
            </section>

            <p className="about-credit">
              Proyek portfolio oleh Fauzan ·{" "}
              <a href="https://drezantara.com" target="_blank" rel="noopener noreferrer">drezantara.com</a>
            </p>
          </div>
        </div>
      )}
    </>
  );
}
