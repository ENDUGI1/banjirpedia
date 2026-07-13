import { useEffect, useState } from "react";
import {
  getWeather,
  INTENSITY_META,
  WEATHER_REFRESH_MS,
  type WeatherState,
} from "../lib/weather";
import "./RainBadge.css";

interface Props {
  cityId: string;
}

export default function RainBadge({ cityId }: Props) {
  const [weather, setWeather] = useState<WeatherState | null>(null);

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    const load = () => {
      getWeather(cityId, controller.signal)
        .then((w) => alive && setWeather(w))
        .catch((e) => {
          if (alive && e?.name !== "AbortError") {
            setWeather((prev) => prev ?? { ...OFFLINE });
          }
        });
    };
    load();
    const id = window.setInterval(load, WEATHER_REFRESH_MS);
    return () => {
      alive = false;
      controller.abort();
      window.clearInterval(id);
    };
  }, [cityId]);

  if (!weather) {
    return <div className="rain-badge loading mono" aria-hidden="true" />;
  }

  const meta = INTENSITY_META[weather.intensity];
  const raining = weather.intensity !== "cerah" && weather.intensity !== "unknown";

  return (
    <div
      className="rain-badge mono"
      style={{ ["--badge" as string]: meta.color }}
      role="status"
      aria-label={`Cuaca ${weather.area ?? ""}: ${meta.label}${
        weather.tempC != null ? `, ${weather.tempC} derajat` : ""
      }`}
    >
      <WeatherIcon raining={raining} unavailable={weather.unavailable} />
      <span className="rb-label">{meta.label}</span>
      {weather.tempC != null && <span className="rb-temp">{Math.round(weather.tempC)}°</span>}
    </div>
  );
}

function WeatherIcon({ raining, unavailable }: { raining: boolean; unavailable?: boolean }) {
  if (unavailable) {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" className="rb-icon">
        <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <path d="M8 5v4.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="8" cy="11.4" r="0.8" fill="currentColor" />
      </svg>
    );
  }
  if (!raining) {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" className="rb-icon">
        <circle cx="8" cy="8" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.3" />
        <g stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
          <path d="M8 1.5v1.8M8 12.7v1.8M1.5 8h1.8M12.7 8h1.8M3.4 3.4l1.3 1.3M11.3 11.3l1.3 1.3M12.6 3.4l-1.3 1.3M4.7 11.3l-1.3 1.3" />
        </g>
      </svg>
    );
  }
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" className="rb-icon">
      <path
        d="M4.5 9.5a2.6 2.6 0 0 1 .2-5.1 3.3 3.3 0 0 1 6.3.6 2.3 2.3 0 0 1-.4 4.5z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <g stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
        <path d="M6 11l-.8 2M9 11l-.8 2M11.8 11.4l-.7 1.8" />
      </g>
    </svg>
  );
}

const OFFLINE: WeatherState = {
  intensity: "unknown",
  description: "offline",
  tempC: null,
  humidity: null,
  time: null,
  area: null,
  updatedAt: new Date().toISOString(),
  unavailable: true,
};
