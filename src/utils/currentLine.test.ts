// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { Editor } from "@tiptap/core";
import { createEditorExtensions, CURRENT_LINE_CLASS } from "./editorExtensions";

let editor: Editor | null = null;
const make = (html: string) => {
  editor = new Editor({ extensions: createEditorExtensions(), content: html });
  return editor;
};
afterEach(() => {
  editor?.destroy();
  editor = null;
});

const marked = (e: Editor) => Array.from(e.view.dom.querySelectorAll("." + CURRENT_LINE_CLASS));

describe("current line", () => {
  it("marks the block that holds the caret, and only that one", () => {
    const e = make("<p>one</p><h2>two</h2><p>three</p>");
    e.commands.setTextSelection(e.state.doc.child(0).nodeSize + 2); // inside the heading
    const found = marked(e);
    expect(found).toHaveLength(1);
    expect(found[0].tagName).toBe("H2");
  });

  it("follows the caret to another block", () => {
    const e = make("<p>one</p><p>two</p>");
    e.commands.setTextSelection(2);
    expect(marked(e)[0].textContent).toBe("one");
    e.commands.setTextSelection(e.state.doc.child(0).nodeSize + 2);
    expect(marked(e)[0].textContent).toBe("two");
    expect(marked(e)).toHaveLength(1);
  });

  it("marks a whole list when the caret is in one of its items", () => {
    const e = make("<p>intro</p><ul><li><p>a</p></li><li><p>b</p></li></ul>");
    e.commands.setTextSelection(e.state.doc.content.size - 3); // inside the last item
    const found = marked(e);
    expect(found).toHaveLength(1);
    expect(found[0].tagName).toBe("UL");
  });

  it("marks a top-level block that is selected as a whole", () => {
    const e = make("<p>one</p><hr><p>two</p>");
    e.commands.setNodeSelection(e.state.doc.child(0).nodeSize);
    const found = marked(e);
    expect(found).toHaveLength(1);
    expect(found[0].tagName).toBe("HR");
  });

  it("does not change the document", () => {
    const e = make("<p>one</p><p>two</p>");
    const before = JSON.stringify(e.getJSON());
    e.commands.setTextSelection(2);
    expect(JSON.stringify(e.getJSON())).toBe(before);
    expect(e.getHTML()).not.toContain(CURRENT_LINE_CLASS);
  });
});
