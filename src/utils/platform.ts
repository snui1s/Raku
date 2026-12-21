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

/** Write a shortcut the way this platform does: "Mod+Shift+T" is "⌘⇧T" on a mac and "Ctrl+Shift+T" elsewhere. */
export function shortcut(keys: string, ua: string = userAgent()): string {
  const mac = isMac(ua);
  const names = mac ? MAC_KEYS : OTHER_KEYS;
  const parts = splitKeys(keys).map((k) => names[k] ?? k);
  return parts.join(mac ? "" : "+");
}
