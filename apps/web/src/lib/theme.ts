/**
 * Design tokens for code that can't read CSS custom properties (MapLibre paint
 * expressions, canvas). Mirrors :root in styles/global.css — keep in sync.
 */
export const PALETTE = {
  ink: "#070d12",
  inkRaised: "#0a141b",
  panel: "#0d1820",
  line: "#1c2b36",
  silt: "#9c8a66",
  water: "#4aa8c0",
  siaga: "#e8a33d",
  awas: "#e4572e",
  text: "#e6edf0",
  textDim: "#8ea0aa",
} as const;

/** Basemap colours: the Mahakam at night — deep teal water, silt-thin roads. */
export const BASEMAP = {
  land: "#080f14",
  water: "#0b2029",
  waterway: "#123441",
  green: "#0a1712",
  building: "#0e1820",
  road: "#1a2933",
  roadMajor: "#26394a",
  boundary: "#2c3d4a",
  labelPlace: "#9c8a66",
  labelMinor: "#5f6e78",
  labelWater: "#3f8296",
  halo: "#070d12",
} as const;
