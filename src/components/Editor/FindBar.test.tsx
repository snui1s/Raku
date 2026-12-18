// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import { Editor } from "@tiptap/core";
import { createEditorExtensions } from "../../utils/editorExtensions";
import { getFindState } from "../../utils/findPlugin";
import { FindBar } from "./FindBar";

let editor: Editor;

beforeEach(() => {
  // jsdom has no layout, so it has no scrollIntoView
  Element.prototype.scrollIntoView = vi.fn();
  editor = new Editor({ extensions: createEditorExtensions(), content: "<p>one two one</p><p>three one</p>" });
});
afterEach(() => {
  cleanup();
  editor.destroy();
});

const setup = () => {
  const onClose = vi.fn();
  render(<FindBar editor={editor as never} onClose={onClose} />);
  return { onClose, input: screen.getByRole("textbox", { name: "Find in note" }) as HTMLInputElement };
};
const type = (input: HTMLElement, value: string) => act(() => void fireEvent.change(input, { target: { value } }));
const marks = () => editor.view.dom.querySelectorAll(".raku-find").length;

describe("FindBar", () => {
  it("is a search box that has the focus", () => {
    const { input } = setup();
    expect(screen.getByRole("search")).toBeTruthy();
    expect(document.activeElement).toBe(input);
  });

  it("marks the matches and counts them while you type", () => {
    const { input } = setup();
    expect(screen.queryByText(/\d+\/\d+/)).toBeNull();
    type(input, "one");
    expect(marks()).toBe(3);
    expect(screen.getByText("1/3")).toBeTruthy();
  });

  it("says when there is nothing", () => {
    const { input } = setup();
    type(input, "zzz");
    expect(screen.getByText("No results")).toBeTruthy();
    expect(marks()).toBe(0);
    expect((screen.getByRole("button", { name: "Next match" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("goes to the next match with Enter and back with Shift+Enter", () => {
    const { input } = setup();
    type(input, "one");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByText("2/3")).toBeTruthy();
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByText("1/3")).toBeTruthy();
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    expect(screen.getByText("3/3")).toBeTruthy();
  });

  it("has buttons for the next and previous match", () => {
    const { input } = setup();
    type(input, "one");
    fireEvent.click(screen.getByRole("button", { name: "Next match" }));
    expect(screen.getByText("2/3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Previous match" }));
    expect(screen.getByText("1/3")).toBeTruthy();
  });

  it("keeps the count right when the note is edited", () => {
    const { input } = setup();
    type(input, "one");
    act(() => {
      editor.chain().focus("end").insertContent(" one").run();
    });
    expect(screen.getByText(/\/4$/)).toBeTruthy();
  });

  it("scrolls the current match into view", () => {
    const { input } = setup();
    type(input, "three");
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it("closes with Escape, with the caret on the match, and takes the marks away", () => {
    const { input, onClose } = setup();
    type(input, "three");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(marks()).toBe(0);
    const { from, to } = editor.state.selection;
    expect(editor.state.doc.textBetween(from, to)).toBe("three");
  });

  it("closes from its button", () => {
    const { onClose } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Close find" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("takes the marks away when it is removed", () => {
    const { input } = setup();
    type(input, "one");
    cleanup();
    expect(marks()).toBe(0);
    expect(getFindState(editor.state)?.query).toBe("");
  });

  it("copes with no editor", () => {
    render(<FindBar editor={null} onClose={() => {}} />);
    expect(screen.getByRole("search")).toBeTruthy();
  });
});
