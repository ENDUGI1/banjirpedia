/**
 * Build-time loader for a city's committed data (used by the static kelurahan
 * pages). Server-only: reads from public/ with fs, never shipped to the browser.
 */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { CityConfig } from "../cities/types";
import type { EventCollection } from "../events";
import type { AreaCollection } from "../geo";
import type { KelurahanProps } from "../locationReport";
import type { RainfallData } from "../rainfall";

export type HazardShares = Record<string, Partial<Record<"tinggi" | "sedang" | "rendah", number>>>;

export interface CityData {
  events: EventCollection;
  kelurahan: AreaCollection<KelurahanProps & { label_point: [number, number] }>;
  hazardShares: HazardShares;
  rainfall: RainfallData | null;
}

const DATA_DIR = join(process.cwd(), "public", "data");

function read<T>(path: string | undefined): T | null {
  if (!path) return null;
  const file = join(DATA_DIR, path);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf-8")) as T) : null;
}

export function loadCityData(city: CityConfig): CityData | null {
  const events = read<EventCollection>(city.layers.events);
  const kelurahan = read<CityData["kelurahan"]>(city.layers.kelurahan);
  if (!events || !kelurahan) return null;
  const dir = city.layers.kelurahan!.split("/")[0];
  return {
    events,
    kelurahan,
    hazardShares: read<HazardShares>(`${dir}/kelurahan_hazard.json`) ?? {},
    rainfall: read<RainfallData>(city.layers.rainfall),
  };
}
