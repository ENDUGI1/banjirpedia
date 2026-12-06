export type RainIntensity = "cerah" | "ringan" | "sedang" | "lebat" | "unknown";

export interface WeatherState {
  intensity: RainIntensity;
  /** BMKG's own wording, e.g. "Hujan Ringan". */
  description: string;
  tempC: number | null;
  humidity: number | null;
  /** Local time of the forecast step shown. */
  time: string | null;
  area: string | null;
  updatedAt: string;
  /** True when BMKG couldn't be reached; the UI shows a muted state. */
  unavailable?: boolean;
}
