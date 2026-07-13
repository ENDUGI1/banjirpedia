import type { CityConfig, RiskProfile, RiskProfileId } from "./types";
import { samarinda } from "./samarinda";
import { balikpapan } from "./balikpapan";

export type { CityConfig, RiskProfile, RiskProfileId, DataSource, CityStatus } from "./types";

/** The registry. Insertion order = switcher order. */
export const CITIES: readonly CityConfig[] = [samarinda, balikpapan];

const BY_ID = new Map(CITIES.map((c) => [c.id, c]));

export function getCity(id: string): CityConfig | undefined {
  return BY_ID.get(id);
}

export function listCities(): readonly CityConfig[] {
  return CITIES;
}

/** Risk-profile copy, centralized so legend + tagline stay consistent. */
export const RISK_PROFILES: Record<RiskProfileId, RiskProfile> = {
  riverine_inundation: {
    id: "riverine_inundation",
    label: "Banjir luapan sungai",
    tagline: "Genangan saat sungai meluap dan drainase penuh",
    hazardLegend: "Estimasi zona rendah dekat sungai — bukan prediksi resmi",
  },
  flash_flood_landslide: {
    id: "flash_flood_landslide",
    label: "Banjir bandang & longsor",
    tagline: "Air datang cepat di lereng dan cekungan saat hujan deras",
    hazardLegend: "Estimasi lereng & cekungan rawan — bukan prediksi resmi",
  },
};

export function riskProfileOf(city: CityConfig): RiskProfile {
  return RISK_PROFILES[city.riskProfile];
}
