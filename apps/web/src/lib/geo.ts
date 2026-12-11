/**
 * Small, dependency-free geometry for the client: point-in-polygon and distances
 * on the GeoJSON this app ships. Pure functions — the location check runs
 * entirely in the browser, so a user's position never leaves their device.
 */

export type LngLat = [number, number];
type Ring = LngLat[];

export interface PolygonGeometry {
  type: "Polygon";
  coordinates: Ring[];
}
export interface MultiPolygonGeometry {
  type: "MultiPolygon";
  coordinates: Ring[][];
}
export type AreaGeometry = PolygonGeometry | MultiPolygonGeometry;

export interface AreaFeature<P> {
  type: "Feature";
  geometry: AreaGeometry;
  properties: P;
}
export interface AreaCollection<P> {
  type: "FeatureCollection";
  features: AreaFeature<P>[];
}

/** Even-odd ray casting against one ring. */
function inRing([x, y]: LngLat, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Inside the outer ring and outside every hole. */
function inPolygon(point: LngLat, rings: Ring[]): boolean {
  const [outer, ...holes] = rings;
  return !!outer && inRing(point, outer) && !holes.some((h) => inRing(point, h));
}

export function contains(geometry: AreaGeometry, point: LngLat): boolean {
  return geometry.type === "Polygon"
    ? inPolygon(point, geometry.coordinates)
    : geometry.coordinates.some((poly) => inPolygon(point, poly));
}

/** First feature whose area contains the point, if any. */
export function featureAt<P>(collection: AreaCollection<P> | null, point: LngLat): AreaFeature<P> | null {
  return collection?.features.find((f) => contains(f.geometry, point)) ?? null;
}

const EARTH_RADIUS_M = 6_371_008.8;

/** Great-circle distance in metres. */
export function distanceM([lon1, lat1]: LngLat, [lon2, lat2]: LngLat): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

/** "850 m" / "2,4 km" — Indonesian decimal comma. */
export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}
