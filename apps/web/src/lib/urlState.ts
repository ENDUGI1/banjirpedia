/**
 * Shareable view state in the query string, e.g.
 *   /samarinda?e=2023-12-16-078&p=-0.47312,117.18533&t=2023-01.2024-12&off=hazard
 * Pure parse/serialize; the component decides when to write.
 */
import type { LngLat } from "./geo";
import type { LayerGroup } from "./map/layers";

export interface ViewState {
  /** Selected event location id. */
  event: string | null;
  /** Checked location. */
  probe: LngLat | null;
  /** Timeline window as month indices, null = everything. */
  range: [number, number] | null;
  /** Layer groups switched off. */
  hidden: LayerGroup[];
}

export const EMPTY_VIEW: ViewState = { event: null, probe: null, range: null, hidden: [] };

const GROUPS: readonly LayerGroup[] = ["events", "hazard", "kelurahan"];
const ID = /^[\w-]{1,64}$/;

const ymToText = (ym: number) => `${Math.floor(ym / 12)}-${String((ym % 12) + 1).padStart(2, "0")}`;

function textToYm(text: string): number | null {
  const m = /^(\d{4})-(\d{2})$/.exec(text);
  if (!m) return null;
  const month = Number(m[2]);
  return month >= 1 && month <= 12 ? Number(m[1]) * 12 + month - 1 : null;
}

export function parseView(search: string): ViewState {
  const q = new URLSearchParams(search);

  const event = q.get("e");
  const [lat, lon] = (q.get("p") ?? "").split(",").map(Number);
  const probe: LngLat | null =
    lat != null && lon != null && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
      ? [lon, lat]
      : null;

  const [from, to] = (q.get("t") ?? "").split(".").map(textToYm);
  const range: [number, number] | null = from != null && to != null && from <= to ? [from, to] : null;

  const hidden = (q.get("off") ?? "")
    .split(",")
    .filter((g): g is LayerGroup => (GROUPS as readonly string[]).includes(g));

  return { event: event && ID.test(event) ? event : null, probe, range, hidden };
}

/** Only non-default values are written, so a plain view keeps a clean URL. */
export function serializeView(view: ViewState): string {
  const q = new URLSearchParams();
  if (view.event) q.set("e", view.event);
  if (view.probe) q.set("p", `${view.probe[1].toFixed(5)},${view.probe[0].toFixed(5)}`);
  if (view.range) q.set("t", `${ymToText(view.range[0])}.${ymToText(view.range[1])}`);
  if (view.hidden.length) q.set("off", view.hidden.join(","));
  const s = q.toString();
  return s ? `?${s}` : "";
}
