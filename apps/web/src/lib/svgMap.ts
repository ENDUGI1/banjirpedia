/**
 * Projects GeoJSON into SVG coordinates for small static maps rendered at build
 * time — no tiles, no JavaScript. Equirectangular with a cos(latitude) x-scale,
 * which is plenty at kelurahan scale on the equator.
 */
import type { AreaGeometry, LngLat } from "./geo";

export interface Frame {
  width: number;
  height: number;
  project: (p: LngLat) => [number, number];
}

function rings(geometry: AreaGeometry): LngLat[][] {
  return geometry.type === "Polygon" ? geometry.coordinates : geometry.coordinates.flat();
}

/**
 * A projection that fits `geometry` inside `maxWidth` × `maxHeight` (plus `pad`),
 * keeping its proportions. Sizing the SVG to the shape — rather than shrinking a
 * fixed-width SVG with CSS — keeps marker sizes true on screen.
 */
export function fitFrame(geometry: AreaGeometry, maxWidth: number, maxHeight = Infinity, pad = 12): Frame {
  const pts = rings(geometry).flat();
  const lons = pts.map((p) => p[0]);
  const lats = pts.map((p) => p[1]);
  const [minLon, maxLon, minLat, maxLat] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)];
  const kx = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const spanX = Math.max((maxLon - minLon) * kx, 1e-9);
  const spanY = Math.max(maxLat - minLat, 1e-9);
  const scale = Math.min((maxWidth - pad * 2) / spanX, (maxHeight - pad * 2) / spanY);
  return {
    width: Math.round(spanX * scale + pad * 2),
    height: Math.round(spanY * scale + pad * 2),
    project: ([lon, lat]) => [pad + (lon - minLon) * kx * scale, pad + (maxLat - lat) * scale],
  };
}

export function areaPath(geometry: AreaGeometry, frame: Frame): string {
  return rings(geometry)
    .map(
      (ring) =>
        ring
          .map((p, i) => {
            const [x, y] = frame.project(p);
            return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
          })
          .join("") + "Z",
    )
    .join("");
}
