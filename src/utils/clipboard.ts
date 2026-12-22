import { readText } from "@tauri-apps/plugin-clipboard-manager";

/**
 * Puts text on the clipboard. Tries the clipboard API first; when a webview refuses it, falls back to
 * selecting the text in a hidden field and copying that. Resolves to false when neither works.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // refused: try the older way below
  }

  const before = document.activeElement as HTMLElement | null;
  const field = document.createElement("textarea");
  try {
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
    document.body.appendChild(field);
    field.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
    before?.focus?.();
  }
}

/**
 * The text on the clipboard, or an empty string when there is none or it cannot be read. Goes through
 * the app rather than the web API, which makes the webview ask the user for permission each time.
 */
export async function readClipboardText(): Promise<string> {
  try {
    return (await readText()) ?? "";
  } catch {
    return "";
  }
}
