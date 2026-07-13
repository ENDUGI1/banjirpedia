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
  },

  // BMKG adm4 (kelurahan) code — Samarinda Ulu / Teluk Lerong Ilir, central and
  // near the Karang Mumus, so the badge reflects rain over the city core.
  bmkgAdmCode: "64.72.03.1001",

  dataSources: [
    {
      name: "DIBI BNPB",
      role: "Riwayat kejadian banjir per kabupaten/kota sejak 2020",
      url: "https://dibi.bnpb.go.id",
    },
    {
      name: "DEMNAS (BIG)",
      role: "Model elevasi nasional ~8 m untuk heuristik zona rendah",
      url: "https://tanahair.indonesia.go.id/demnas",
    },
    {
      name: "BMKG",
      role: "Prakiraan cuaca per wilayah administrasi, diperbarui tiap 30 menit",
      url: "https://data.bmkg.go.id",
    },
  ],
};
