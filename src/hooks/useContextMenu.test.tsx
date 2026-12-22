// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { renderHook, act, cleanup } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { useContextMenu } from "./useContextMenu";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

const rightClick = (target: Element, init: MouseEventInit = {}) => {
  const e = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: 30, clientY: 40, ...init });
  act(() => {
    target.dispatchEvent(e);
  });
  return e;
};

const editorStub = {
  state: { selection: { empty: false, from: 1, to: 4 }, doc: { textBetween: () => "milk" } },
  isEditable: true,
  isActive: () => false,
  can: () => ({ undo: () => true, redo: () => true }),
  commands: { focus: () => true },
  chain: () => ({}),
  view: { pasteText: () => {} },
} as unknown as Editor;

const noActions = { findInNote: () => {}, searchAll: () => {}, editLink: () => {} };
const mount = (editorAt: (dom: Element) => Editor | null = () => null) =>
  renderHook(() => useContextMenu({ editorAt, editorActions: () => noActions }));

describe("useContextMenu", () => {
  it("opens the text menu at the pointer for a text box", () => {
    const { result } = mount();
    const input = document.body.appendChild(document.createElement("input"));
    const e = rightClick(input);
    expect(e.defaultPrevented).toBe(true);
    expect(result.current.menu?.x).toBe(30);
    expect(result.current.menu?.y).toBe(40);
    expect(result.current.menu?.items.some((i) => i !== "separator" && i.label === "Paste")).toBe(true);
    expect(result.current.menu?.fromKeyboard).toBe(false);
  });

  it("opens the note menu for text inside an editor that belongs to a pane", () => {
    const dom = document.body.appendChild(document.createElement("div"));
    dom.className = "ProseMirror";
    const p = dom.appendChild(document.createElement("p"));
    const { result } = mount((d) => (d === dom ? editorStub : null));
    rightClick(p);
    const labels = result.current.menu?.items.map((i) => (i === "separator" ? "-" : i.label));
    expect(labels).toEqual([
      "Undo", "Redo", "-", "Cut", "Copy", "Paste as plain text", "Select all", "-",
      "Format", "Turn into", "Insert", "Link…", "-", "Find in this note", "Search all notes for “milk”",
    ]);
  });

  it("shows no menu anywhere else, and not the browser's either", () => {
    const { result } = mount();
    const e = rightClick(document.body.appendChild(document.createElement("div")));
    expect(e.defaultPrevented).toBe(true);
    expect(result.current.menu).toBeNull();
  });

  it("shows no menu for an editor it does not know", () => {
    const dom = document.body.appendChild(document.createElement("div"));
    dom.className = "ProseMirror";
    const { result } = mount(() => null);
    rightClick(dom);
    expect(result.current.menu).toBeNull();
  });

  it("shows no menu for a box that marks itself with data-no-context-menu", () => {
    const { result } = mount();
    const input = document.body.appendChild(document.createElement("input"));
    input.setAttribute("data-no-context-menu", "");
    const e = rightClick(input);
    expect(e.defaultPrevented).toBe(true);
    expect(result.current.menu).toBeNull();
  });

  it("leaves a click that something else already handled alone", () => {
    const { result } = mount();
    const row = document.body.appendChild(document.createElement("div"));
    row.addEventListener("contextmenu", (e) => e.preventDefault());
    rightClick(row);
    expect(result.current.menu).toBeNull();
  });

  it("leaves Shift + right-click to the browser", () => {
    const { result } = mount();
    const input = document.body.appendChild(document.createElement("input"));
    const e = rightClick(input, { shiftKey: true });
    expect(e.defaultPrevented).toBe(false);
    expect(result.current.menu).toBeNull();
  });

  it("knows when the menu key opened it, and closes", () => {
    const { result } = mount();
    const input = document.body.appendChild(document.createElement("input"));
    rightClick(input, { button: 0 });
    expect(result.current.menu?.fromKeyboard).toBe(true);
    act(() => result.current.close());
    expect(result.current.menu).toBeNull();
  });

  it("lets a component open its own menu through open()", () => {
    const { result } = mount();
    act(() => result.current.open({ x: 5, y: 6, label: "Tab actions", items: [{ label: "Close", run: () => {} }], fromKeyboard: false }));
    expect(result.current.menu?.label).toBe("Tab actions");
    act(() => result.current.close());
    expect(result.current.menu).toBeNull();
  });

  it("stops listening when unmounted", () => {
    const { unmount } = mount();
    unmount();
    const e = rightClick(document.body.appendChild(document.createElement("div")));
    expect(e.defaultPrevented).toBe(false);
  });
});
