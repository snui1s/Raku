// Stand-in for @tauri-apps/plugin-clipboard-manager in the browser harness. A real read would make the
// browser ask for permission, so it reads a value the page sets: window.__fakeClipboard = "text".
export async function writeText(text: string): Promise<void> {
  (window as unknown as { __fakeClipboard?: string }).__fakeClipboard = text;
}
export async function readText(): Promise<string> {
  return (window as unknown as { __fakeClipboard?: string }).__fakeClipboard ?? "";
}
