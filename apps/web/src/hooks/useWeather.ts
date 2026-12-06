import { useEffect, useState } from "react";
import { fetchWeather, WEATHER_REFRESH_MS } from "../lib/weather/client";
import type { WeatherState } from "../lib/weather/types";

/** Current weather for a city, refreshed on the proxy's 30-minute cadence. */
export function useWeather(cityId: string): WeatherState | null {
  const [weather, setWeather] = useState<WeatherState | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () => fetchWeather(cityId).then((w) => alive && setWeather(w));
    load();
    const timer = window.setInterval(load, WEATHER_REFRESH_MS);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [cityId]);

  return weather;
}
