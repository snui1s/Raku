import { describe, expect, it } from "vitest";
import { isMac, modLabel, pressed, shortcut } from "./platform";

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36";
const LINUX = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36";
const IPAD = "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";

describe("isMac", () => {
  it("is true for a mac user agent only", () => {
    expect(isMac(MAC)).toBe(true);
    expect(isMac(WIN)).toBe(false);
    expect(isMac(LINUX)).toBe(false);
  });

  it("does not treat an iPad as a mac with a keyboard layout we know", () => {
    expect(isMac(IPAD)).toBe(false);
  });

  it("is false for an empty user agent", () => {
    expect(isMac("")).toBe(false);
  });
});

describe("modLabel", () => {
  it("is ⌘ on a mac and Ctrl elsewhere", () => {
    expect(modLabel(MAC)).toBe("⌘");
    expect(modLabel(WIN)).toBe("Ctrl");
    expect(modLabel(LINUX)).toBe("Ctrl");
  });
});

describe("shortcut", () => {
  it("writes Mod as Ctrl with plus signs on windows and linux", () => {
    expect(shortcut("Mod+K", WIN)).toBe("Ctrl+K");
    expect(shortcut("Mod+Shift+T", LINUX)).toBe("Ctrl+Shift+T");
  });

  it("writes mac shortcuts as symbols with no separators", () => {
    expect(shortcut("Mod+K", MAC)).toBe("⌘K");
    expect(shortcut("Mod+Shift+T", MAC)).toBe("⌘⇧T");
    expect(shortcut("Mod+Alt+Z", MAC)).toBe("⌘⌥Z");
  });

  it("keeps keys that are not modifiers as they are", () => {
    expect(shortcut("Mod+\\", WIN)).toBe("Ctrl+\\");
    expect(shortcut("Mod+\\", MAC)).toBe("⌘\\");
    expect(shortcut("Esc", MAC)).toBe("Esc");
  });

  it("keeps a plus sign key, written as ++", () => {
    expect(shortcut("Mod++", WIN)).toBe("Ctrl++");
    expect(shortcut("Mod++", MAC)).toBe("⌘+");
  });
});

describe("pressed", () => {
  const ev = (key: string, code: string) => ({ key, code });

  it("matches the letter the layout produces, in either case", () => {
    expect(pressed(ev("w", "KeyW"), "w")).toBe(true);
    expect(pressed(ev("W", "KeyW"), "w")).toBe(true);
    // AZERTY: the key marked Z sits where QWERTY has W, and must not count as W
    expect(pressed(ev("z", "KeyW"), "w")).toBe(false);
  });

  it("falls back to the physical key when the layout types another script, such as Thai", () => {
    expect(pressed(ev("ไ", "KeyW"), "w")).toBe(true);
    expect(pressed(ev("ื", "KeyN"), "n")).toBe(true);
    expect(pressed(ev("ด", "KeyF"), "f")).toBe(true);
    expect(pressed(ev("ฃ", "Backslash"), "\\")).toBe(true);
    expect(pressed(ev("จ", "Digit0"), "0")).toBe(true);
    expect(pressed(ev("ข", "Minus"), "-")).toBe(true);
    expect(pressed(ev("ช", "Equal"), "=")).toBe(true);
    expect(pressed(ev("ไ", "KeyW"), "n")).toBe(false);
  });

  it("goes by the place of the key for Shift shortcuts that type punctuation, and leaves Dvorak alone", () => {
    expect(pressed({ key: "(", code: "KeyZ", shiftKey: true }, "z")).toBe(true);
    // Dvorak types a comma where QWERTY has W: Ctrl+, is not Ctrl+W
    expect(pressed(ev(",", "KeyW"), "w")).toBe(false);
  });

  it("does not take a named key for a letter", () => {
    expect(pressed(ev("Escape", "Escape"), "e")).toBe(false);
  });
});
