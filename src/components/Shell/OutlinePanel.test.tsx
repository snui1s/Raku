// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import { Editor } from "@tiptap/core";
import { createEditorExtensions } from "../../utils/editorExtensions";
import { OutlinePanel } from "./OutlinePanel";

let editor: Editor;
const html = "<h1>Deploy</h1><p>intro</p><h2>Steps</h2><p>one</p><h3>Detail</h3><p>two</p><h2>Rollback</h2><p>end</p>";

beforeEach(() => {
  vi.useFakeTimers();
  editor = new Editor({ extensions: createEditorExtensions(), content: html });
});
afterEach(() => {
  cleanup();
  editor.destroy();
  vi.useRealTimers();
});

const setup = (ed: Editor | null = editor) => render(<OutlinePanel editor={ed as never} />);
const names = () => screen.getAllByRole("button").map((b) => b.textContent);

describe("OutlinePanel", () => {
  it("lists the headings in order", () => {
    setup();
    expect(names()).toEqual(["Deploy", "Steps", "Detail", "Rollback"]);
  });

  it("indents a heading by its level", () => {
    setup();
    const pad = (name: string) => (screen.getByRole("button", { name }) as HTMLElement).style.paddingLeft;
    expect(pad("Deploy")).toBe("0.75rem");
    expect(pad("Steps")).toBe("1.5rem");
    expect(pad("Detail")).toBe("2.25rem");
    expect(pad("Rollback")).toBe("1.5rem");
  });

  it("starts at the left even when the note has no top heading", () => {
    editor.commands.setContent("<h2>First</h2><h3>Second</h3>");
    setup();
    expect((screen.getByRole("button", { name: "First" }) as HTMLElement).style.paddingLeft).toBe("0.75rem");
    expect((screen.getByRole("button", { name: "Second" }) as HTMLElement).style.paddingLeft).toBe("1.5rem");
  });

  it("goes to a heading when it is clicked: caret inside it, heading scrolled to the top", () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Rollback" }));
    const { $from } = editor.state.selection;
    expect($from.parent.type.name).toBe("heading");
    expect($from.parent.textContent).toBe("Rollback");
    expect(scroll).toHaveBeenCalledWith({ block: "start", behavior: "smooth" });
  });

  it("marks the heading that the caret is under", () => {
    setup();
    const current = () => screen.getAllByRole("button").find((b) => b.getAttribute("aria-current") === "location")?.textContent;
    expect(current()).toBe("Deploy"); // the caret starts inside the first heading
    act(() => {
      editor.commands.setTextSelection(editor.state.doc.content.size - 1); // in the last paragraph
    });
    expect(current()).toBe("Rollback");
    act(() => {
      editor.commands.setTextSelection(editor.state.doc.child(0).nodeSize + 2); // in the intro
    });
    expect(current()).toBe("Deploy");
  });

  it("follows the note as it is edited, after a short pause", () => {
    setup();
    act(() => {
      editor.chain().focus("end").insertContent("<h2>Later</h2>").run();
    });
    expect(names()).toEqual(["Deploy", "Steps", "Detail", "Rollback"]);
    act(() => void vi.advanceTimersByTime(200));
    expect(names()).toEqual(["Deploy", "Steps", "Detail", "Rollback", "Later"]);
  });

  it("follows another note being loaded into the editor", () => {
    setup();
    act(() => {
      editor.commands.setContent("<h1>Other note</h1>", { emitUpdate: false });
      vi.advanceTimersByTime(200);
    });
    expect(names()).toEqual(["Other note"]);
  });

  it("says so when there are no headings", () => {
    editor.commands.setContent("<p>just text</p>");
    setup();
    expect(screen.getByText(/No headings in this note/)).toBeTruthy();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("is empty without an editor", () => {
    setup(null);
    expect(screen.getByText(/No headings/)).toBeTruthy();
  });

  it("stops listening when it goes away", () => {
    const { unmount } = setup();
    unmount();
    expect(() => {
      editor.commands.setContent("<h1>x</h1>");
      vi.advanceTimersByTime(500);
    }).not.toThrow();
  });

  it("marks nothing while the caret is above the first heading", () => {
    editor.commands.setContent("<p>intro</p><h2>Steps</h2>");
    setup();
    act(() => {
      editor.commands.setTextSelection(2);
    });
    expect(screen.getAllByRole("button").some((b) => b.getAttribute("aria-current") === "location")).toBe(false);
  });
});
