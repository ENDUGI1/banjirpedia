/**
 * City registry types. Every city is one config object; the UI, legend copy,
 * and data bindings are derived from it. Adding a city = adding one file.
 */

export type RiskProfileId = "riverine_inundation" | "flash_flood_landslide";

/**
 * A risk profile drives the language the UI uses. Samarinda floods because
 * rivers back up (riverine); Balikpapan's danger is sudden runoff on slopes
 * (flash flood + landslide). Same map, different story.
 */
export interface RiskProfile {
  id: RiskProfileId;
  /** e.g. "Banjir luapan sungai" */
  label: string;
  /** One-line framing shown under the city name / in the about panel. */
  tagline: string;
  /** Honest legend line for the hazard layer — never overclaims. */
  hazardLegend: string;
}

export interface DataSource {
  /** e.g. "BPBD Kota Samarinda", "OpenStreetMap", "BMKG" */
  name: string;
  /** What we take from it, in plain Indonesian. */
  role: string;
  url?: string;
}

export type CityStatus = "live" | "coming_soon";

export interface CityConfig {
  /** URL slug, e.g. "samarinda". */
  id: string;
  name: string;
  province: string;
  status: CityStatus;

  /** [lng, lat] initial map center. */
  center: [number, number];
  zoom: number;
  /** [[west, south], [east, north]] — pan clamp, province-wide. */
  maxBounds: [[number, number], [number, number]];

  riskProfile: RiskProfileId;
  /** Named rivers/creeks that drive the hazard heuristic, for legend + copy. */
  rivers: string[];

  /** Paths (relative to /data) of processed layers. Absent until a pipeline run. */
  layers: {
    events?: string;
    hazard?: string;
    kelurahan?: string;
    rainfall?: string;
  };

  /** BMKG administrative area code (adm4/kotkab) used by the weather proxy. */
  bmkgAdmCode?: string;

  dataSources: DataSource[];
}
