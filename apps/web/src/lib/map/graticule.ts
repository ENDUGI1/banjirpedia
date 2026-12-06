/** Pure graticule math for the chart frame: choose a tick step, list ticks. */

/** Cartographically "round" steps, in degrees: 1°, 30′, 15′, 10′, 5′, 2′, 1′, 30″, 15″. */
export const GRATICULE_STEPS = [1, 1 / 2, 1 / 4, 1 / 6, 1 / 12, 1 / 30, 1 / 60, 1 / 120, 1 / 240] as const;

/** Densest round step that keeps the tick count within `maxTicks`. */
export function pickStep(spanDeg: number, maxTicks: number): number {
  let chosen: number = GRATICULE_STEPS[0];
  for (const step of GRATICULE_STEPS) {
    if (spanDeg / step <= maxTicks) chosen = step;
    else break;
  }
  return chosen;
}

/** Multiples of `step` within [min, max], free of float drift. */
export function ticksBetween(min: number, max: number, step: number): number[] {
  const ticks: number[] = [];
  const first = Math.ceil(min / step - 1e-9);
  for (let i = first; i * step <= max + 1e-9; i++) {
    ticks.push(Math.round(i * step * 1e6) / 1e6);
  }
  return ticks;
}

/** Whether labels at this step need seconds to be distinguishable. */
export const needsSeconds = (step: number): boolean => step < 1 / 60 - 1e-9;
