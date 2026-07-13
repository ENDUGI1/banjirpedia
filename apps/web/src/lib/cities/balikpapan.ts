import type { CityConfig } from "./types";

/**
 * Fase 2 stub. Present in the registry so the architecture is multi-city from
 * the start and the switcher can link here — but no processed layers yet, so
 * the page renders a "coming soon" that explains the different risk profile.
 */
export const balikpapan: CityConfig = {
  id: "balikpapan",
  name: "Balikpapan",
  province: "Kalimantan Timur",
  status: "coming_soon",

  center: [116.85, -1.25],
  zoom: 12,
  maxBounds: [
    [115.0, -2.9],
    [119.3, 1.9],
  ],

  // Berbeda dari Samarinda: Balikpapan berbukit, risikonya banjir bandang
  // dan longsor, bukan luapan sungai. Legend & copy menyesuaikan.
  riskProfile: "flash_flood_landslide",
  rivers: ["Klandasan", "Ampal"],

  layers: {},

  bmkgAdmCode: "64.71.01.1001",

  dataSources: [
    {
      name: "DIBI BNPB",
      role: "Riwayat kejadian banjir & longsor per kabupaten/kota",
      url: "https://dibi.bnpb.go.id",
    },
    {
      name: "DEMNAS (BIG)",
      role: "Elevasi & kemiringan lereng untuk heuristik risiko",
      url: "https://tanahair.indonesia.go.id/demnas",
    },
    {
      name: "BMKG",
      role: "Prakiraan cuaca per wilayah administrasi",
      url: "https://data.bmkg.go.id",
    },
  ],
};
