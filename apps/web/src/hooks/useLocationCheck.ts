import { useCallback, useEffect, useState } from "react";
import type { LngLat } from "../lib/geo";

export interface LocationCheck {
  probe: LngLat | null;
  picking: boolean;
  status: string | null;
  /** Ask the browser for the device position. */
  locate: () => void;
  /** Toggle "click the map to choose a point". */
  togglePick: () => void;
  /** Use a map click as the point (only while picking). */
  pickAt: (lngLat: LngLat) => void;
  clear: () => void;
}

const GEO_ERRORS: Record<number, string> = {
  1: "Izin lokasi ditolak. Pakai “Pilih di peta”.",
  2: "Lokasi tidak bisa ditentukan. Pakai “Pilih di peta”.",
  3: "GPS terlalu lama merespons. Coba lagi atau pilih di peta.",
};

/** State for "check my location": GPS or map pick. The point stays in the browser. */
export function useLocationCheck(initial: LngLat | null): LocationCheck {
  const [probe, setProbe] = useState<LngLat | null>(initial);
  const [picking, setPicking] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const locate = useCallback(() => {
    setPicking(false);
    if (!("geolocation" in navigator)) {
      setStatus("Browser ini tidak mendukung GPS. Pakai “Pilih di peta”.");
      return;
    }
    setStatus("Mencari lokasimu…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setProbe([pos.coords.longitude, pos.coords.latitude]);
        setStatus(pos.coords.accuracy > 200 ? `Akurasi GPS sekitar ${Math.round(pos.coords.accuracy)} m.` : null);
      },
      (err) => setStatus(GEO_ERRORS[err.code] ?? "Lokasi tidak tersedia."),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  }, []);

  const togglePick = useCallback(() => {
    setStatus(null);
    setPicking((p) => !p);
  }, []);

  const pickAt = useCallback((lngLat: LngLat) => {
    setProbe(lngLat);
    setPicking(false);
  }, []);

  const clear = useCallback(() => {
    setProbe(null);
    setStatus(null);
  }, []);

  // Escape cancels pick mode.
  useEffect(() => {
    if (!picking) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPicking(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [picking]);

  return { probe, picking, status, locate, togglePick, pickAt, clear };
}
