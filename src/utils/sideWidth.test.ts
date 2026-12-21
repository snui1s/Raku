import { describe, expect, it } from "vitest";
import { SIDE_WIDTH_DEFAULT, SIDE_WIDTH_MAX, SIDE_WIDTH_MIN, clampSideWidth, parseSideWidth } from "./sideWidth";

describe("clampSideWidth", () => {
  it("keeps a width inside the limits, rounded to a quarter rem", () => {
    expect(clampSideWidth(20)).toBe(20);
    expect(clampSideWidth(20.1)).toBe(20);
    expect(clampSideWidth(20.2)).toBe(20.25);
  });

  it("does not go past the limits", () => {
    expect(clampSideWidth(1)).toBe(SIDE_WIDTH_MIN);
    expect(clampSideWidth(500)).toBe(SIDE_WIDTH_MAX);
    expect(clampSideWidth(-5)).toBe(SIDE_WIDTH_MIN);
  });

  it("gives the default for something that is not a number", () => {
    for (const bad of [NaN, Infinity, -Infinity]) expect(clampSideWidth(bad)).toBe(SIDE_WIDTH_DEFAULT);
  });

  it("has a default that is inside the limits", () => {
    expect(SIDE_WIDTH_DEFAULT).toBeGreaterThanOrEqual(SIDE_WIDTH_MIN);
    expect(SIDE_WIDTH_DEFAULT).toBeLessThanOrEqual(SIDE_WIDTH_MAX);
  });
});

describe("parseSideWidth", () => {
  it("reads a saved width", () => {
    expect(parseSideWidth("22")).toBe(22);
    expect(parseSideWidth("22.5")).toBe(22.5);
  });

  it("uses the default when nothing usable was saved", () => {
    for (const bad of [null, undefined, "", "abc", "NaN", "{}", "Infinity"]) {
      expect(parseSideWidth(bad)).toBe(SIDE_WIDTH_DEFAULT);
    }
  });

  it("repairs a saved width that is out of range", () => {
    expect(parseSideWidth("2")).toBe(SIDE_WIDTH_MIN);
    expect(parseSideWidth("900")).toBe(SIDE_WIDTH_MAX);
  });
});
