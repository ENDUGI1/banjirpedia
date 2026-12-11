import { describe, expect, it } from "vitest";
import { EMPTY_VIEW, parseView, serializeView, type ViewState } from "./urlState";

describe("url state", () => {
  const view: ViewState = {
    event: "2023-12-16-078",
    probe: [117.18533, -0.47312],
    range: [2023 * 12, 2024 * 12 + 11],
    hidden: ["hazard"],
  };

  it("round-trips a full view", () => {
    expect(parseView(serializeView(view))).toEqual(view);
  });

  it("writes nothing for the default view", () => {
    expect(serializeView(EMPTY_VIEW)).toBe("");
    expect(parseView("")).toEqual(EMPTY_VIEW);
  });

  it("uses readable params", () => {
    expect(serializeView(view)).toBe("?e=2023-12-16-078&p=-0.47312%2C117.18533&t=2023-01.2024-12&off=hazard");
  });

  it("drops malformed or hostile values instead of failing", () => {
    expect(parseView("?e=<script>&p=abc&t=2024-13.2020-01&off=events,nope")).toEqual({
      event: null,
      probe: null,
      range: null,
      hidden: ["events"],
    });
  });

  it("rejects reversed ranges", () => {
    expect(parseView("?t=2025-01.2024-01").range).toBeNull();
  });
});
