import { describe, it, expect } from "vitest";
import {
  DEFAULT_SETTINGS,
  DENSITIES,
  ZOOM_MAX,
  ZOOM_MIN,
  clampZoom,
  sanitizeSettings,
} from "./settings";

describe("clampZoom", () => {
  it("clamps to the allowed range and rounds", () => {
    expect(clampZoom(10)).toBe(ZOOM_MIN);
    expect(clampZoom(999)).toBe(ZOOM_MAX);
    expect(clampZoom(112.6)).toBe(113);
  });
});

describe("sanitizeSettings", () => {
  it("returns defaults for missing or corrupted input", () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings("nope")).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings({})).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps valid values", () => {
    const s = sanitizeSettings({ paperZoom: 150, paperWidth: "wide", lineHeight: 2.1, reduceMotion: true, autosaveDelay: 5000 });
    expect(s.paperZoom).toBe(150);
    expect(s.paperWidth).toBe("wide");
    expect(s.lineHeight).toBe(2.1);
    expect(s.reduceMotion).toBe(true);
    expect(s.autosaveDelay).toBe(5000);
  });

  it("drops the spell check setting that older versions saved", () => {
    const s = sanitizeSettings({ spellcheck: true, paperWidth: "wide" });
    expect("spellcheck" in s).toBe(false);
    expect(s.paperWidth).toBe("wide");
  });

  it("repairs out-of-range or wrong-typed fields individually", () => {
    const s = sanitizeSettings({ paperZoom: 5000, paperWidth: "huge", lineHeight: 7, reduceMotion: "yes", autosaveDelay: 1, showNoteInfo: false });
    expect(s.paperZoom).toBe(ZOOM_MAX);
    expect(s.paperWidth).toBe(DEFAULT_SETTINGS.paperWidth);
    expect(s.lineHeight).toBe(DEFAULT_SETTINGS.lineHeight);
    expect(s.reduceMotion).toBe(DEFAULT_SETTINGS.reduceMotion);
    expect(s.autosaveDelay).toBe(DEFAULT_SETTINGS.autosaveDelay);
    expect(s.showNoteInfo).toBe(false);
  });

  it("shows line numbers by default, and keeps a valid gutter", () => {
    expect(DEFAULT_SETTINGS.gutter).toBe("numbers");
    expect(sanitizeSettings({ gutter: "dashes" }).gutter).toBe("dashes");
    expect(sanitizeSettings({ gutter: "off" }).gutter).toBe("off");
  });

  it("repairs a gutter that is not one of the choices", () => {
    for (const bad of ["dots", 3, null, undefined, true]) {
      expect(sanitizeSettings({ gutter: bad }).gutter).toBe(DEFAULT_SETTINGS.gutter);
    }
  });

  it("starts comfortable, and keeps a valid density", () => {
    expect(DEFAULT_SETTINGS.density).toBe("comfortable");
    expect(sanitizeSettings({ density: "compact" }).density).toBe("compact");
    expect(sanitizeSettings({ density: "comfortable" }).density).toBe("comfortable");
  });

  it("repairs a density that is not one of the choices", () => {
    for (const bad of ["tight", 1, null, undefined, false]) {
      expect(sanitizeSettings({ density: bad }).density).toBe(DEFAULT_SETTINGS.density);
    }
  });

  it("gives each density a row height and a font size", () => {
    expect(DENSITIES.map((d) => d.id)).toEqual(["comfortable", "compact"]);
    for (const d of DENSITIES) {
      expect(d.row).toMatch(/rem$/);
      expect(d.fs).toMatch(/rem$/);
    }
    expect(parseFloat(DENSITIES[1].row)).toBeLessThan(parseFloat(DENSITIES[0].row));
  });

  it("rejects NaN zoom", () => {
    expect(sanitizeSettings({ paperZoom: NaN }).paperZoom).toBe(100);
  });
});

describe("uiScale", () => {
  it("defaults to 100 and snaps/clamps stored values", () => {
    expect(sanitizeSettings({}).uiScale).toBe(100);
    expect(sanitizeSettings({ uiScale: 25 }).uiScale).toBe(50);
    expect(sanitizeSettings({ uiScale: 999 }).uiScale).toBe(150);
    expect(sanitizeSettings({ uiScale: 77 }).uiScale).toBe(75);
    expect(sanitizeSettings({ uiScale: NaN }).uiScale).toBe(100);
  });
});
