import { PALETTE } from "../theme";
import type { RainIntensity } from "./types";

/** Presentation per intensity: label, accent, and the map wash. */
export const INTENSITY_META: Record<RainIntensity, { label: string; color: string; tint: string }> = {
  cerah: { label: "Tidak hujan", color: PALETTE.silt, tint: "transparent" },
  ringan: { label: "Hujan ringan", color: PALETTE.water, tint: "rgba(74,168,192,0.06)" },
  sedang: { label: "Hujan sedang", color: PALETTE.siaga, tint: "rgba(232,163,61,0.07)" },
  lebat: { label: "Hujan lebat", color: PALETTE.awas, tint: "rgba(228,87,46,0.09)" },
  unknown: { label: "Cuaca tak tersedia", color: PALETTE.textDim, tint: "transparent" },
};
