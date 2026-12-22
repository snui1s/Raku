// What the keyboard shortcuts are called on this computer (⌘ on a mac, Ctrl elsewhere).
// The key handlers already accept both Ctrl and ⌘, this only changes the words shown to the user.

const userAgent = (): string => (typeof navigator === "undefined" ? "" : navigator.userAgent);

/** True on macOS. iPads are left out on purpose: their user agent has "like Mac OS X" but not "Macintosh". */
export const isMac = (ua: string = userAgent()): boolean => /Macintosh/.test(ua);

export const modLabel = (ua: string = userAgent()): "Ctrl" | "⌘" => (isMac(ua) ? "⌘" : "Ctrl");

const MAC_KEYS: Record<string, string> = { Mod: "⌘", Shift: "⇧", Alt: "⌥", Ctrl: "⌃" };
const OTHER_KEYS: Record<string, string> = { Mod: "Ctrl" };

const splitKeys = (keys: string): string[] => {
  if (keys === "+") return ["+"];
  // "Mod++" means Mod and the plus key
  if (keys.endsWith("++")) return [...keys.slice(0, -2).split("+"), "+"];
  return keys.split("+");
};

const CODES: Record<string, string> = { "\\": "Backslash", "-": "Minus", "=": "Equal", "0": "Digit0" };

/**
 * Was this key event the shortcut key `key`? The character the layout types decides, so AZERTY and
 * Dvorak keep their own letters. A layout for another script (Thai, say) types no Latin letter even with
 * Ctrl held, so for those the place of the key on the keyboard decides.
 */
export function pressed(e: { key: string; code: string; shiftKey?: boolean }, key: string): boolean {
  if (e.key.toLowerCase() === key.toLowerCase()) return true;
  if (e.key.length !== 1) return false;
  // with Shift, the Thai layout gives plain punctuation on some letter keys
  const otherScript = e.key.charCodeAt(0) > 127 || (!!e.shiftKey && !/[a-z]/i.test(e.key));
  return otherScript && e.code === (CODES[key] ?? `Key${key.toUpperCase()}`);
}

/** Write a shortcut the way this platform does: "Mod+Shift+T" is "⌘⇧T" on a mac and "Ctrl+Shift+T" elsewhere. */
export function shortcut(keys: string, ua: string = userAgent()): string {
  const mac = isMac(ua);
  const names = mac ? MAC_KEYS : OTHER_KEYS;
  const parts = splitKeys(keys).map((k) => names[k] ?? k);
  return parts.join(mac ? "" : "+");
}
