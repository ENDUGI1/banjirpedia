import type { CityConfig } from "./types";

export const samarinda: CityConfig = {
  id: "samarinda",
  name: "Samarinda",
  province: "Kalimantan Timur",
  status: "live",

  center: [117.14, -0.5],
  zoom: 11,
  // Pan clamped to East Kalimantan.
  maxBounds: [
    [115.0, -2.9],
    [119.3, 1.9],
  ],

  riskProfile: "riverine_inundation",
  rivers: ["Karang Mumus", "Mahakam"],

  layers: {
    events: "samarinda/events.geojson",
    hazard: "samarinda/hazard.geojson",
    kelurahan: "samarinda/kelurahan.geojson",
    rainfall: "samarinda/rainfall.json",
  },

  // BMKG adm4 (kelurahan) code — Samarinda Ulu / Teluk Lerong Ilir, central and
  // near the Karang Mumus, so the badge reflects rain over the city core.
  bmkgAdmCode: "64.72.03.1001",

  dataSources: [
    {
      name: "BPBD Kota Samarinda",
      role: "Rekap resmi kejadian banjir 2023–2024, sebagian lengkap dengan koordinat",
      url: "https://bpbd.samarindakota.go.id",
    },
    {
      name: "Berita lokal",
      role: "Kejadian besar 2020–2022 dan 2025–2026 (Kompas, ANTARA, Kaltimtoday, dll.)",
    },
    {
      name: "OpenStreetMap",
      role: "Batas 59 kelurahan dan alur Sungai Karang Mumus & Mahakam",
      url: "https://www.openstreetmap.org/copyright",
    },
    {
      name: "Copernicus DEM",
      role: "Elevasi 30 m (ESA) untuk estimasi zona rendah dekat sungai",
      url: "https://spacedata.copernicus.eu/collections/copernicus-digital-elevation-model",
    },
    {
      name: "Open-Meteo",
      role: "Riwayat curah hujan harian sejak 2020 (reanalisis ERA5)",
      url: "https://open-meteo.com",
    },
    {
      name: "BMKG",
      role: "Prakiraan cuaca kelurahan, diperbarui tiap 30 menit",
      url: "https://data.bmkg.go.id",
    },
  ],
};
