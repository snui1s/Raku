// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import type { Editor } from "@tiptap/core";
import { editorMenuItems, fieldMenuItems, isTextField, type ClipboardAccess } from "./contextMenuItems";
import type { ContextMenuItem } from "../components/ContextMenu";

afterEach(() => vi.restoreAllMocks());

type Row = Exclude<ContextMenuItem, "separator">;
const rows = (items: ContextMenuItem[]) => items.filter((i): i is Row => i !== "separator");
const row = (items: ContextMenuItem[], label: string) => rows(items).find((i) => i.label === label)!;

const clipboard = (text = "") => {
  const read = vi.fn<ClipboardAccess["read"]>().mockResolvedValue(text);
  const exec = vi.fn<ClipboardAccess["exec"]>();
  return { read, exec } satisfies ClipboardAccess;
};

describe("isTextField", () => {
  it("is true for text boxes and text areas, false for checkboxes, sliders and other elements", () => {
    const input = (type: string) => Object.assign(document.createElement("input"), { type });
    expect(isTextField(input("text"))).toBe(true);
    expect(isTextField(input("search"))).toBe(true);
    expect(isTextField(document.createElement("textarea"))).toBe(true);
    expect(isTextField(input("checkbox"))).toBe(false);
    expect(isTextField(input("range"))).toBe(false);
    expect(isTextField(document.createElement("div"))).toBe(false);
    expect(isTextField(null)).toBe(false);
  });
});

describe("fieldMenuItems", () => {
  const field = (value: string, start: number, end: number) => {
    const el = document.createElement("input");
    document.body.appendChild(el);
    el.value = value;
    el.setSelectionRange(start, end);
    return el;
  };

  it("turns Cut and Copy off when nothing is selected, and on when something is", () => {
    const none = fieldMenuItems(field("hello", 2, 2), clipboard());
    expect(row(none, "Cut").disabled).toBe(true);
    expect(row(none, "Copy").disabled).toBe(true);
    const some = fieldMenuItems(field("hello", 0, 3), clipboard());
    expect(row(some, "Cut").disabled).toBe(false);
    expect(row(some, "Copy").disabled).toBe(false);
  });

  it("cuts and copies what is selected in the box", () => {
    const clip = clipboard();
    const el = field("hello", 0, 3);
    const items = fieldMenuItems(el, clip);
    row(items, "Copy").run();
    row(items, "Cut").run();
    expect(clip.exec.mock.calls.map((c) => c[0])).toEqual(["copy", "cut"]);
    expect(document.activeElement).toBe(el);
  });

  it("does not offer Cut or Paste in a read-only box, and never copies a password", () => {
    const ro = field("hello", 0, 3);
    ro.readOnly = true;
    const roItems = fieldMenuItems(ro, clipboard());
    expect(row(roItems, "Cut").disabled).toBe(true);
    expect(row(roItems, "Paste").disabled).toBe(true);
    expect(row(roItems, "Copy").disabled).toBe(false);

    const pw = field("secret", 0, 6);
    pw.type = "password";
    pw.setSelectionRange(0, 6);
    const pwItems = fieldMenuItems(pw, clipboard());
    expect(row(pwItems, "Copy").disabled).toBe(true);
    expect(row(pwItems, "Cut").disabled).toBe(true);
  });

  it("pastes the clipboard text into the box as one line", async () => {
    const exec = vi.fn().mockReturnValue(true);
    Object.assign(document, { execCommand: exec });
    const items = fieldMenuItems(field("", 0, 0), clipboard("one\ntwo"));
    await row(items, "Paste").run();
    expect(exec).toHaveBeenCalledWith("insertText", false, "one two");
  });

  it("pastes nothing when the clipboard is empty", async () => {
    const exec = vi.fn();
    Object.assign(document, { execCommand: exec });
    await row(fieldMenuItems(field("", 0, 0), clipboard("")), "Paste").run();
    expect(exec).not.toHaveBeenCalled();
  });

  it("selects all the text in the box", () => {
    const el = field("hello", 1, 1);
    row(fieldMenuItems(el, clipboard()), "Select all").run();
    expect([el.selectionStart, el.selectionEnd]).toEqual([0, 5]);
  });
});

describe("editorMenuItems", () => {
  const fakeEditor = (over: { empty?: boolean; editable?: boolean } = {}) => {
    const chain: Record<string, unknown> = {};
    const calls: string[] = [];
    for (const name of ["focus", "selectAll", "toggleBold", "toggleItalic"]) {
      chain[name] = () => {
        calls.push(name);
        return chain;
      };
    }
    chain.run = () => true;
    const pasteText = vi.fn();
    const focus = vi.fn();
    const editor = {
      state: { selection: { empty: over.empty ?? false } },
      isEditable: over.editable ?? true,
      commands: { focus },
      chain: () => chain,
      view: { pasteText },
    } as unknown as Editor;
    return { editor, calls, pasteText, focus };
  };

  it("turns Cut and Copy off with nothing selected", () => {
    const { editor } = fakeEditor({ empty: true });
    const items = editorMenuItems(editor, clipboard());
    expect(row(items, "Cut").disabled).toBe(true);
    expect(row(items, "Copy").disabled).toBe(true);
    expect(row(items, "Paste").disabled).toBe(false);
  });

  it("only offers Copy and Select all when the note cannot be edited", () => {
    const { editor } = fakeEditor({ editable: false });
    const items = editorMenuItems(editor, clipboard());
    expect(row(items, "Copy").disabled).toBe(false);
    expect(row(items, "Select all").disabled).toBeFalsy();
    for (const name of ["Cut", "Paste", "Bold", "Italic"]) expect(row(items, name).disabled).toBe(true);
  });

  it("cuts and copies with the editor focused", () => {
    const clip = clipboard();
    const { editor, focus } = fakeEditor();
    const items = editorMenuItems(editor, clip);
    row(items, "Copy").run();
    row(items, "Cut").run();
    expect(focus).toHaveBeenCalledTimes(2);
    expect(clip.exec.mock.calls.map((c) => c[0])).toEqual(["copy", "cut"]);
  });

  it("pastes the clipboard text as plain text into the note", async () => {
    const { editor, pasteText } = fakeEditor();
    await row(editorMenuItems(editor, clipboard("pasted\ntext")), "Paste").run();
    expect(pasteText).toHaveBeenCalledWith("pasted\ntext");
  });

  it("pastes nothing when the clipboard is empty", async () => {
    const { editor, pasteText } = fakeEditor();
    await row(editorMenuItems(editor, clipboard("")), "Paste").run();
    expect(pasteText).not.toHaveBeenCalled();
  });

  it("selects all and toggles bold and italic", () => {
    const { editor, calls } = fakeEditor();
    const items = editorMenuItems(editor, clipboard());
    row(items, "Select all").run();
    row(items, "Bold").run();
    row(items, "Italic").run();
    expect(calls).toEqual(["focus", "selectAll", "focus", "toggleBold", "focus", "toggleItalic"]);
  });
});
