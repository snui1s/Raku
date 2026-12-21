// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useWorkspace } from "./useWorkspace";
import { WORKSPACE_KEY, defaultWorkspace, serializeWorkspace } from "../utils/workspace";

interface Props {
  noteIds: string[];
  activeNoteId: string | null;
  isLoaded: boolean;
}

let selectNote: Mock<(id: string) => void>;

const setup = (initial: Partial<Props> = {}) =>
  renderHook((p: Props) => useWorkspace({ ...p, selectNote }), {
    initialProps: { noteIds: ["a", "b", "c"], activeNoteId: "a", isLoaded: true, ...initial },
  });

beforeEach(() => {
  localStorage.clear();
  selectNote = vi.fn<(id: string) => void>();
});

describe("loading", () => {
  it("does nothing until the notes have loaded", () => {
    const { result } = setup({ isLoaded: false, noteIds: [], activeNoteId: null });
    expect(result.current.workspace.tabs).toEqual([]);
    expect(localStorage.getItem(WORKSPACE_KEY)).toBeNull();
  });

  it("opens the active note when nothing was saved", () => {
    const { result } = setup();
    expect(result.current.workspace.tabs).toEqual(["a"]);
    expect(result.current.focusedId).toBe("a");
  });

  it("restores the saved tabs and keeps the active note open", () => {
    localStorage.setItem(
      WORKSPACE_KEY,
      serializeWorkspace({ ...defaultWorkspace("b"), tabs: ["b", "c"], pinned: ["c"], panes: ["b", null] })
    );
    const { result } = setup({ activeNoteId: "c" });
    expect(result.current.workspace.tabs).toEqual(["b", "c"]);
    expect(result.current.workspace.pinned).toEqual(["c"]);
    expect(result.current.focusedId).toBe("c");
  });

  it("waits for the notes, then opens them", () => {
    const { result, rerender } = setup({ isLoaded: false, noteIds: [], activeNoteId: null });
    rerender({ noteIds: ["a", "b"], activeNoteId: "b", isLoaded: true });
    expect(result.current.workspace.tabs).toEqual(["b"]);
  });

  it("copes with notes that are gone and with a workspace nobody can read", () => {
    localStorage.setItem(WORKSPACE_KEY, "{oops");
    const { result } = setup();
    expect(result.current.workspace.tabs).toEqual(["a"]);
  });
});

describe("following the active note", () => {
  it("opens a note that was selected elsewhere, for example by the sidebar", () => {
    const { result, rerender } = setup();
    rerender({ noteIds: ["a", "b", "c"], activeNoteId: "c", isLoaded: true });
    expect(result.current.workspace.tabs).toEqual(["a", "c"]);
    expect(result.current.focusedId).toBe("c");
    expect(selectNote).not.toHaveBeenCalled();
  });

  it("opens a note that was just created", () => {
    const { result, rerender } = setup();
    rerender({ noteIds: ["a", "b", "c", "d"], activeNoteId: "d", isLoaded: true });
    expect(result.current.workspace.tabs).toEqual(["a", "d"]);
  });
});

describe("closing tabs", () => {
  it("selects the note that takes over when the focused tab closes", () => {
    const { result, rerender } = setup();
    rerender({ noteIds: ["a", "b", "c"], activeNoteId: "b", isLoaded: true });
    act(() => result.current.dispatch({ type: "close", id: "b" }));
    expect(result.current.focusedId).toBe("a");
    expect(selectNote).toHaveBeenCalledWith("a");
  });

  it("does not select anything when a tab in the background closes", () => {
    const { result, rerender } = setup();
    rerender({ noteIds: ["a", "b", "c"], activeNoteId: "b", isLoaded: true });
    act(() => result.current.dispatch({ type: "close", id: "a" }));
    expect(result.current.focusedId).toBe("b");
    expect(selectNote).not.toHaveBeenCalled();
  });

  it("is empty after the last tab closes, and does not reopen it by itself", () => {
    const { result } = setup();
    act(() => result.current.dispatch({ type: "close", id: "a" }));
    expect(result.current.workspace.tabs).toEqual([]);
    expect(result.current.focusedId).toBeNull();
    expect(selectNote).not.toHaveBeenCalled();
  });

  it("closes the tab of a note that was deleted", () => {
    const { result, rerender } = setup();
    rerender({ noteIds: ["a", "b", "c"], activeNoteId: "b", isLoaded: true });
    rerender({ noteIds: ["a", "c"], activeNoteId: "a", isLoaded: true });
    expect(result.current.workspace.tabs).toEqual(["a"]);
    expect(result.current.focusedId).toBe("a");
  });
});

describe("saving", () => {
  it("remembers the tabs for the next start", () => {
    const { rerender } = setup();
    rerender({ noteIds: ["a", "b", "c"], activeNoteId: "b", isLoaded: true });
    const saved = JSON.parse(localStorage.getItem(WORKSPACE_KEY)!);
    expect(saved.tabs).toEqual(["a", "b"]);
  });
});
