import type { StyleSpecification } from "maplibre-gl";
import { BASEMAP } from "../theme";

/**
 * Self-contained style used when the vendor basemap can't load (bad network is
 * exactly when people open a flood map). No external fetches, no glyphs —
 * our data layers need neither.
 */
export const FALLBACK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: "background", type: "background", paint: { "background-color": BASEMAP.land } }],
};
