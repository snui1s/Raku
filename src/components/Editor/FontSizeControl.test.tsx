// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import { Editor } from "@tiptap/core";
import { useReducer, useEffect } from "react";
import { createEditorExtensions } from "../../utils/editorExtensions";
import { FontSizeControl } from "./FontSizeControl";

let editor: Editor;
afterEach(() => {
  cleanup();
  editor?.destroy();
});

// Re-renders on every editor change, like the toolbar does
function Harness({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [, force] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    editor.on("transaction", force);
    return () => void editor.off("transaction", force);
  }, []);
  return <FontSizeControl editor={editor as never} open={open} onOpenChange={onOpenChange} />;
}

const setup = (html = "<p>hello</p>", open = false) => {
  editor = new Editor({ extensions: createEditorExtensions(), content: html });
  act(() => {
    editor.commands.setTextSelection({ from: 1, to: editor.state.doc.content.size - 1 });
  });
  const onOpenChange = vi.fn();
  render(<Harness open={open} onOpenChange={onOpenChange} />);
  return { onOpenChange, box: screen.getByRole("textbox", { name: "Font size" }) as HTMLInputElement };
};
const size = () => editor.getAttributes("textStyle").fontSize ?? null;

describe("FontSizeControl", () => {
  it("shows the size of the selected text, the usual 17 when it has none", () => {
    const { box } = setup();
    expect(box.value).toBe("17");
  });

  it("makes the text one px bigger or smaller with + and -", () => {
    const { box } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Bigger text" }));
    expect(size()).toBe("18px");
    expect(box.value).toBe("18");
    fireEvent.click(screen.getByRole("button", { name: "Smaller text" }));
    fireEvent.click(screen.getByRole("button", { name: "Smaller text" }));
    expect(size()).toBe("16px");
    expect(box.value).toBe("16");
  });

  it("takes a typed size on Enter", () => {
    const { box } = setup();
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "30" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(size()).toBe("30px");
    expect(box.value).toBe("30");
  });

  it("keeps a typed size inside 8 to 96", () => {
    const { box } = setup();
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "200" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(size()).toBe("96px");
  });

  it("puts the old size back for text that is not a size, and on Escape", () => {
    const { box } = setup();
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "big" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(size()).toBeNull();
    expect(box.value).toBe("17");
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "40" } });
    fireEvent.keyDown(box, { key: "Escape" });
    expect(size()).toBeNull();
    expect(box.value).toBe("17");
  });

  it("takes a typed size when the box loses focus", () => {
    const { box } = setup();
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "22" } });
    fireEvent.blur(box);
    expect(size()).toBe("22px");
  });

  it("changes with the arrow keys in the box", () => {
    const { box } = setup();
    fireEvent.focus(box);
    fireEvent.keyDown(box, { key: "ArrowUp" });
    fireEvent.keyDown(box, { key: "ArrowUp" });
    expect(size()).toBe("19px");
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(size()).toBe("18px");
  });

  it("shows a dash when the selection has more than one size", () => {
    const { box } = setup('<p><span style="font-size: 20px">big</span> plain</p>');
    expect(box.value).toBe("–");
  });

  it("opens a list of sizes and sets the one picked", () => {
    const { onOpenChange } = setup("<p>hello</p>", true);
    fireEvent.click(screen.getByRole("menuitemradio", { name: "24" }));
    expect(size()).toBe("24px");
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("keeps a size picked from the list when the box loses its focus after", () => {
    const { box } = setup("<p>hello</p>", true);
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "40" } });
    fireEvent.click(screen.getByRole("menuitemradio", { name: "24" }));
    fireEvent.blur(box); // the editor takes the focus back
    expect(size()).toBe("24px");
  });

  it("applies a typed size once, even when the box loses its focus after Enter", () => {
    const { box } = setup();
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "30" } });
    fireEvent.keyDown(box, { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "Bigger text" }));
    fireEvent.blur(box);
    expect(size()).toBe("31px");
  });

  it("marks the current size in the list", () => {
    setup('<p><span style="font-size: 24px">x</span></p>', true);
    expect(screen.getByRole("menuitemradio", { name: "24" }).getAttribute("aria-checked")).toBe("true");
  });

  it("offers the list while the box has the focus, and closes it after", () => {
    const { onOpenChange, box } = setup();
    expect(box.getAttribute("aria-haspopup")).toBe("menu");
    fireEvent.focus(box);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    fireEvent.blur(box);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("closes the list on Escape", () => {
    const { onOpenChange, box } = setup("<p>hello</p>", true);
    fireEvent.focus(box);
    fireEvent.keyDown(box, { key: "Escape" });
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("names the shortcuts on the buttons", () => {
    setup();
    expect(screen.getByRole("button", { name: "Bigger text" }).getAttribute("title")).toBe("Bigger text (Ctrl+Shift+>)");
    expect(screen.getByRole("button", { name: "Smaller text" }).getAttribute("title")).toBe("Smaller text (Ctrl+Shift+<)");
  });
});
