import { describe, expect, it } from "vitest";
import {
  BODY_FONT_SIZE,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  baseFontSize,
  clampFontSize,
  fontSizeCss,
  parseFontSize,
} from "./fontSize";

describe("clampFontSize", () => {
  it("keeps a size between the limits, in whole pixels", () => {
    expect(clampFontSize(18)).toBe(18);
    expect(clampFontSize(18.4)).toBe(18);
    expect(clampFontSize(2)).toBe(FONT_SIZE_MIN);
    expect(clampFontSize(500)).toBe(FONT_SIZE_MAX);
  });

  it("has limits of 8 and 96", () => {
    expect(FONT_SIZE_MIN).toBe(8);
    expect(FONT_SIZE_MAX).toBe(96);
  });
});

describe("parseFontSize", () => {
  it("reads a size in px, a bare number and the zoomed form the editor writes", () => {
    expect(parseFontSize("18px")).toBe(18);
    expect(parseFontSize("18")).toBe(18);
    expect(parseFontSize(" 30 ")).toBe(30);
    expect(parseFontSize("calc(18px * var(--zoom, 1))")).toBe(18);
  });

  it("gives null for anything it cannot read", () => {
    for (const bad of ["", "big", "1.2em", null, undefined, "px", "-4"]) {
      expect(parseFontSize(bad)).toBeNull();
    }
  });
});

describe("baseFontSize", () => {
  it("is the body size for a paragraph and the heading size for a heading", () => {
    expect(BODY_FONT_SIZE).toBe(17);
    expect(baseFontSize("paragraph")).toBe(17);
    expect(baseFontSize("heading", 1)).toBe(32);
    expect(baseFontSize("heading", 2)).toBe(24);
    expect(baseFontSize("heading", 3)).toBe(20);
    expect(baseFontSize("heading", 4)).toBe(18);
  });
});

describe("fontSizeCss", () => {
  it("scales with the paper zoom, like the rest of the note", () => {
    expect(fontSizeCss(18)).toBe("calc(18px * var(--zoom, 1))");
  });
});
