/**
 * Recolours the OpenFreeMap (OpenMapTiles schema) dark style into the Muara
 * palette. Declarative: each rule matches layers and supplies paint; add a rule
 * to restyle more, without touching the applier.
 */
import type { LayerSpecification, Map as MapLibreMap } from "maplibre-gl";
import { BASEMAP } from "../theme";

type Paint = Record<string, unknown>;

interface ThemeRule {
  match: (layer: LayerSpecification) => boolean;
  paint: Paint;
}

const sourceLayer = (l: LayerSpecification): string | undefined =>
  "source-layer" in l ? (l["source-layer"] as string | undefined) : undefined;

const is = (type: LayerSpecification["type"], ...layers: string[]) => (l: LayerSpecification) =>
  l.type === type && (layers.length === 0 || layers.includes(sourceLayer(l) ?? ""));

const MAJOR_ROAD = /motorway|trunk|primary/;
const labelPaint = (color: string): Paint => ({
  "text-color": color,
  "text-halo-color": BASEMAP.halo,
  "text-halo-width": 1.4,
});

/** First matching rule wins, so order specific → general. */
const RULES: ThemeRule[] = [
  { match: is("background"), paint: { "background-color": BASEMAP.land } },
  { match: is("raster"), paint: { "raster-opacity": 0.1 } },
  { match: is("fill", "water"), paint: { "fill-color": BASEMAP.water } },
  { match: is("line", "waterway"), paint: { "line-color": BASEMAP.waterway } },
  { match: is("fill", "landcover", "landuse", "park"), paint: { "fill-color": BASEMAP.green, "fill-opacity": 0.55 } },
  { match: is("fill", "building"), paint: { "fill-color": BASEMAP.building, "fill-outline-color": BASEMAP.land } },
  { match: is("fill-extrusion", "building"), paint: { "fill-extrusion-color": BASEMAP.building } },
  {
    match: (l) => is("line", "transportation")(l) && MAJOR_ROAD.test(l.id),
    paint: { "line-color": BASEMAP.roadMajor },
  },
  { match: is("line", "transportation", "aeroway"), paint: { "line-color": BASEMAP.road } },
  { match: is("line", "boundary"), paint: { "line-color": BASEMAP.boundary } },
  { match: is("symbol", "place"), paint: labelPaint(BASEMAP.labelPlace) },
  { match: is("symbol", "water_name", "waterway"), paint: labelPaint(BASEMAP.labelWater) },
  { match: is("symbol"), paint: labelPaint(BASEMAP.labelMinor) },
];

/** Clutter that competes with the flood data — hidden outright. */
const HIDDEN_SOURCE_LAYERS = new Set(["poi", "housenumber", "aerodrome_label", "mountain_peak"]);

export function themeBasemap(map: MapLibreMap): void {
  for (const layer of map.getStyle().layers ?? []) {
    if (HIDDEN_SOURCE_LAYERS.has(sourceLayer(layer) ?? "")) {
      map.setLayoutProperty(layer.id, "visibility", "none");
      continue;
    }
    const rule = RULES.find((r) => r.match(layer));
    if (!rule) continue;
    for (const [prop, value] of Object.entries(rule.paint)) {
      try {
        map.setPaintProperty(layer.id, prop, value);
      } catch {
        // A vendor layer may not support a property; skipping it is harmless.
      }
    }
  }
}
