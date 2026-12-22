// @vitest-environment jsdom
// The real app over the fake Tauri plugins of the browser harness: how shortcuts, menus and dialogs
// behave together, which the tests of single components cannot show.
import { describe, it, expect, vi, afterEach, beforeAll } from "vitest";
import { render, screen, fireEvent, cleanup, act, waitFor } from "@testing-library/react";

vi.mock("@tauri-apps/plugin-sql", () => import("../tools/fake-tauri/sql"));
vi.mock("@tauri-apps/plugin-fs", () => import("../tools/fake-tauri/fs"));
vi.mock("@tauri-apps/plugin-updater", () => import("../tools/fake-tauri/updater"));
vi.mock("@tauri-apps/plugin-clipboard-manager", () => import("../tools/fake-tauri/clipboard"));

// The first test loads the whole app, which takes longer than the default five seconds on a busy machine
vi.setConfig({ testTimeout: 20000, hookTimeout: 20000 });

beforeAll(async () => {
  vi.stubGlobal("__APP_VERSION__", "0.0.0");
  // jsdom has no layout; ProseMirror asks a Range where the caret is when a note takes the focus
  Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect ??= () => new DOMRect();
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  await import("./App");
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const start = async () => {
  const { default: App } = await import("./App");
  render(<App />);
  await screen.findAllByRole("tab", undefined, { timeout: 5000 });
};
const tabNames = () => screen.queryAllByRole("tab").map((t) => t.textContent?.trim());
const key = (k: string, init: KeyboardEventInit = {}) => act(() => void fireEvent.keyDown(window, { key: k, ctrlKey: true, ...init }));
const newNote = async () => {
  const before = tabNames().length;
  await key("n");
  await waitFor(() => expect(tabNames().length).toBe(before + 1));
};

describe("App: tabs and shortcuts", () => {
  it("closes the tab from the command palette", async () => {
    await start();
    await newNote();
    const before = tabNames().length;
    await key("k");
    const box = screen.getByLabelText("Search notes or run a command");
    fireEvent.change(box, { target: { value: ">close this tab" } });
    fireEvent.keyDown(box, { key: "Enter" });
    await waitFor(() => expect(tabNames().length).toBe(before - 1));
  });

  it("does not close a pinned tab with Ctrl+W", async () => {
    await start();
    await newNote();
    const before = tabNames().length;
    const selected = screen.getAllByRole("tab").find((t) => t.getAttribute("aria-selected") === "true")!;
    fireEvent.contextMenu(selected);
    fireEvent.click(screen.getByRole("menuitem", { name: "Pin tab" }));
    await key("w");
    expect(tabNames().length).toBe(before);
  });

  it("closes an open right-click menu when another note takes the pane", async () => {
    await start();
    fireEvent.contextMenu(screen.getAllByRole("tab")[0]);
    expect(screen.getByRole("menu", { name: "Tab actions" })).toBeTruthy();
    await newNote();
    expect(screen.queryByRole("menu", { name: "Tab actions" })).toBeNull();
  });

  it("forgets the words from a note once the search panel has been left", async () => {
    await start();
    // Search all notes is reached from a note's menu; select everything so there are words to send
    const note = document.querySelector(".ProseMirror") as HTMLElement & { editor?: import("@tiptap/core").Editor };
    act(() => {
      note.editor!.commands.setContent("<p>findable words</p>");
      note.editor!.commands.selectAll();
    });
    fireEvent.contextMenu(note.querySelector("p")!);
    fireEvent.click(screen.getByRole("menuitem", { name: /Search all notes for/ }));
    const box = () => screen.getByRole("textbox", { name: "Search all notes" }) as HTMLInputElement;
    expect(box().value).toBe("findable words");
    fireEvent.click(screen.getByRole("button", { name: "Notes" }));
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(box().value).toBe("");
  });
});

describe("App: AltGr typing is not a shortcut", () => {
  // Windows reports AltGr as Ctrl+Alt, with the typed character as the key
  const altGr = (k: string, code: string, shiftKey = false) => {
    const e = new KeyboardEvent("keydown", { key: k, code, ctrlKey: true, altKey: true, shiftKey, bubbles: true, cancelable: true });
    act(() => void window.dispatchEvent(e));
    return e.defaultPrevented;
  };

  it("leaves the character to be typed: no palette, Zen mode, layout change or toolbar toggle", async () => {
    await start();
    expect(altGr("ł", "KeyK")).toBe(false);
    expect(altGr("Ż", "KeyZ", true)).toBe(false);
    expect(altGr("\\", "Minus")).toBe(false);
    expect(altGr("Ŧ", "KeyT", true)).toBe(false);
    expect(screen.queryByLabelText("Search notes or run a command")).toBeNull();
    expect(screen.queryByRole("button", { name: /Hide Toolbar/ })).toBeTruthy();
    expect(screen.queryAllByRole("tab").length).toBeGreaterThan(0);
  });
});
