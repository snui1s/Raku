// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup, act } from "@testing-library/react";
import { Editor } from "@tiptap/core";
import { createEditorExtensions } from "../../utils/editorExtensions";
import { StatusBar } from "./StatusBar";

let editor: Editor;

beforeEach(() => {
  vi.useFakeTimers();
  editor = new Editor({
    extensions: createEditorExtensions(),
    content: "<p>hello big world</p><p>second line</p>",
  });
});
afterEach(() => {
  cleanup();
  editor.destroy();
  vi.useRealTimers();
});

const setup = (dirty = false, ed: Editor | null = editor) =>
  render(<StatusBar editor={ed as never} path="Work / Deploy checklist" dirty={dirty} version="1.2.3" />);

const settle = () => act(() => void vi.advanceTimersByTime(300));

describe("StatusBar", () => {
  it("shows where the note is and the app version", () => {
    setup();
    expect(screen.getByText("Work / Deploy checklist")).toBeTruthy();
    expect(screen.getByText("Raku v1.2.3")).toBeTruthy();
  });

  it("says Saved, or Unsaved while there are changes", () => {
    const { unmount } = setup(false);
    expect(screen.getByRole("status").textContent).toBe("Saved");
    unmount();
    setup(true);
    expect(screen.getByRole("status").textContent).toBe("● Unsaved");
  });

  it("counts words and characters of the whole note", () => {
    setup();
    settle();
    expect(screen.getByText("5 words")).toBeTruthy();
    expect(screen.getByText("26 chars")).toBeTruthy(); // 15 + 11, the line break is not counted
  });

  it("does not recount on every key press, only after a pause", () => {
    setup();
    settle();
    act(() => {
      editor.chain().focus("end").insertContent(" more words here").run();
    });
    expect(screen.getByText("5 words")).toBeTruthy();
    settle();
    expect(screen.getByText("8 words")).toBeTruthy();
  });

  it("shows the line and column of the caret", () => {
    setup();
    act(() => {
      editor.commands.setTextSelection(3);
    });
    expect(screen.getByText("Ln 1, Col 3")).toBeTruthy();
    act(() => {
      editor.commands.setTextSelection(editor.state.doc.content.size - 2);
    });
    expect(screen.getByText(/^Ln 2, Col \d+$/)).toBeTruthy();
  });

  it("says word and char, not words and chars, for exactly one", () => {
    act(() => {
      editor.commands.setContent("<p>a</p>");
    });
    setup();
    settle();
    expect(screen.getByText("1 word")).toBeTruthy();
    expect(screen.getByText("1 char")).toBeTruthy();
  });

  it("shows zeros without an editor", () => {
    setup(false, null);
    settle();
    expect(screen.getByText("0 words")).toBeTruthy();
    expect(screen.getByText("Ln 1, Col 1")).toBeTruthy();
  });
});
