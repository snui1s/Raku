// @vitest-environment jsdom
import { describe, expect, it, afterEach } from "vitest";
import { Editor } from "@tiptap/core";
import { createEditorExtensions } from "./editorExtensions";
import { selectionFontSize } from "./fontSizeStep";

let editor: Editor;
afterEach(() => editor?.destroy());

const make = (html: string) => {
  editor = new Editor({ extensions: createEditorExtensions(), content: html });
  return editor;
};
// font sizes of the text runs, in document order
const sizes = () => {
  const out: (string | null)[] = [];
  editor.state.doc.descendants((n) => {
    if (n.isText) out.push(n.marks.find((m) => m.type.name === "textStyle")?.attrs.fontSize ?? null);
  });
  return out;
};
const selectAll = () => editor.commands.setTextSelection({ from: 1, to: editor.state.doc.content.size - 1 });

describe("stepFontSize", () => {
  it("makes plain text one pixel bigger, starting from the body size", () => {
    make("<p>hello</p>");
    selectAll();
    editor.commands.stepFontSize(1);
    expect(sizes()).toEqual(["18px"]);
  });

  it("makes it smaller too, and goes on with each press", () => {
    make("<p>hello</p>");
    selectAll();
    editor.commands.stepFontSize(-1);
    editor.commands.stepFontSize(-1);
    expect(sizes()).toEqual(["15px"]);
  });

  it("moves every part of a mixed selection from its own size", () => {
    make('<p><span style="font-size: 20px">big</span> plain</p>');
    selectAll();
    editor.commands.stepFontSize(1);
    expect(sizes()).toEqual(["21px", "18px"]);
  });

  it("starts a heading from the heading's size", () => {
    make("<h1>Title</h1>");
    selectAll();
    editor.commands.stepFontSize(1);
    expect(sizes()).toEqual(["33px"]);
  });

  it("drops the size again when it is back to the usual size", () => {
    make('<p><span style="font-size: 18px">hello</span></p>');
    selectAll();
    editor.commands.stepFontSize(-1);
    expect(sizes()).toEqual([null]);
  });

  it("keeps the other text styles of the text", () => {
    make('<p><span style="font-family: Kanit; color: #ff0000">hello</span></p>');
    selectAll();
    editor.commands.stepFontSize(1);
    let attrs: Record<string, unknown> = {};
    editor.state.doc.descendants((n) => {
      if (n.isText) attrs = n.marks.find((m) => m.type.name === "textStyle")!.attrs;
    });
    expect(attrs.fontSize).toBe("18px");
    expect(attrs.fontFamily).toBe("Kanit");
    expect(attrs.color).toBe("#ff0000");
  });

  it("does not go past 96 or below 8", () => {
    make('<p><span style="font-size: 96px">a</span><span style="font-size: 8px">b</span></p>');
    editor.commands.setTextSelection({ from: 1, to: 2 });
    editor.commands.stepFontSize(1);
    editor.commands.setTextSelection({ from: 2, to: 3 });
    editor.commands.stepFontSize(-1);
    expect(sizes()).toEqual(["96px", "8px"]);
  });

  it("with only a caret, sets the size of what is typed next", () => {
    make("<p>ab</p>");
    editor.commands.setTextSelection(2);
    editor.commands.stepFontSize(2);
    editor.commands.insertContent("X");
    expect(sizes()).toEqual([null, "19px", null]);
  });

  it("leaves code alone", () => {
    make("<pre><code>echo</code></pre>");
    selectAll();
    expect(editor.commands.stepFontSize(1)).toBe(false);
    expect(sizes()).toEqual([null]);
  });
});

describe("setFontSizePx", () => {
  it("sets one size on the whole selection, kept inside the limits", () => {
    make('<p><span style="font-size: 20px">a</span>b</p>');
    selectAll();
    editor.commands.setFontSizePx(30);
    expect(new Set(sizes())).toEqual(new Set(["30px"]));
    editor.commands.setFontSizePx(300);
    expect(new Set(sizes())).toEqual(new Set(["96px"]));
  });
});

describe("selectionFontSize", () => {
  it("is the size of the text, the usual size when it has none", () => {
    make("<p>hello</p><h2>Head</h2>");
    editor.commands.setTextSelection(2);
    expect(selectionFontSize(editor.state)).toBe(17);
    editor.commands.setTextSelection({ from: 9, to: 11 });
    expect(selectionFontSize(editor.state)).toBe(24);
  });

  it("is null when the selection has more than one size", () => {
    make('<p><span style="font-size: 20px">big</span> plain</p>');
    selectAll();
    expect(selectionFontSize(editor.state)).toBeNull();
  });

  it("follows the size picked for the next text at a caret", () => {
    make("<p>ab</p>");
    editor.commands.setTextSelection(2);
    editor.commands.stepFontSize(3);
    expect(selectionFontSize(editor.state)).toBe(20);
  });
});

describe("keyboard", () => {
  it("Mod-Shift-. and Mod-Shift-, make the selection bigger and smaller", () => {
    make("<p>hello</p>");
    selectAll();
    const press = (key: string) =>
      editor.view.someProp("handleKeyDown", (f) =>
        f(editor.view, new KeyboardEvent("keydown", { key, ctrlKey: true, shiftKey: true }))
      );
    press(">");
    press(">");
    expect(sizes()).toEqual(["19px"]);
    press("<");
    expect(sizes()).toEqual(["18px"]);
  });
});
