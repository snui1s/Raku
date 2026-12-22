// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { Editor as RealEditor, type Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import {
  editorMenuItems,
  fieldMenuItems,
  folderMenuItems,
  isTextField,
  selectedSearchText,
  tabMenuItems,
  type ClipboardAccess,
  type EditorMenuActions,
} from "./contextMenuItems";
import type { ContextMenuItem } from "../components/ContextMenu";

afterEach(() => vi.restoreAllMocks());

type Row = Exclude<ContextMenuItem, "separator">;
const rows = (items: ContextMenuItem[]) => items.filter((i): i is Row => i !== "separator");
const row = (items: ContextMenuItem[], label: string) => {
  const found = rows(items).find((i) => i.label === label);
  if (!found) throw new Error(`no item "${label}" in ${rows(items).map((r) => r.label).join(", ")}`);
  return found;
};
const labels = (items: ContextMenuItem[]) => items.map((i) => (i === "separator" ? "-" : i.label));
const press = async (item: Row) => {
  await item.run?.();
};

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

  it("cuts and copies what is selected in the box", async () => {
    const clip = clipboard();
    const el = field("hello", 0, 3);
    const items = fieldMenuItems(el, clip);
    await press(row(items, "Copy"));
    await press(row(items, "Cut"));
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
    await press(row(items, "Paste"));
    expect(exec).toHaveBeenCalledWith("insertText", false, "one two");
  });

  it("pastes nothing when the clipboard is empty", async () => {
    const exec = vi.fn();
    Object.assign(document, { execCommand: exec });
    await press(row(fieldMenuItems(field("", 0, 0), clipboard("")), "Paste"));
    expect(exec).not.toHaveBeenCalled();
  });

  it("selects all the text in the box", async () => {
    const el = field("hello", 1, 1);
    await press(row(fieldMenuItems(el, clipboard()), "Select all"));
    expect([el.selectionStart, el.selectionEnd]).toEqual([0, 5]);
  });
});

// A stand-in note editor. Every command on its chain is recorded by name (with its argument), and
// isActive answers from a list: "bold", or "heading1" for a heading of level 1.
function fakeEditor(over: { empty?: boolean; editable?: boolean; active?: string[]; text?: string; canUndo?: boolean; canRedo?: boolean } = {}) {
  const calls: string[] = [];
  const chain: unknown = new Proxy(
    {},
    {
      get: (_t, name: string) => {
        if (name === "run") return () => true;
        return (arg?: unknown) => {
          calls.push(arg === undefined ? name : `${name}(${JSON.stringify(arg)})`);
          return chain;
        };
      },
    },
  );
  const active = over.active ?? [];
  const pasteText = vi.fn();
  const focus = vi.fn();
  const editor = {
    state: {
      selection: { empty: over.empty ?? false, from: 1, to: 9 },
      doc: { textBetween: () => over.text ?? "" },
    },
    isEditable: over.editable ?? true,
    isActive: (name: string, attrs?: { level?: number }) => active.includes(attrs?.level ? `${name}${attrs.level}` : name),
    can: () => ({ undo: () => over.canUndo ?? true, redo: () => over.canRedo ?? true }),
    commands: { focus },
    chain: () => chain,
    view: { pasteText },
  } as unknown as Editor;
  return { editor, calls, pasteText, focus };
}

const actions = () => ({ findInNote: vi.fn(), searchAll: vi.fn(), editLink: vi.fn() }) satisfies EditorMenuActions;

describe("editorMenuItems", () => {
  it("lists the groups in order, with Search all notes only for a selection", () => {
    const { editor } = fakeEditor({ empty: true });
    expect(labels(editorMenuItems(editor, actions(), clipboard()))).toEqual([
      "Undo", "Redo", "-", "Cut", "Copy", "Paste as plain text", "Select all", "-",
      "Format", "Turn into", "Insert", "Link…", "-", "Find in this note",
    ]);
    const withText = fakeEditor({ text: "milk" });
    expect(labels(editorMenuItems(withText.editor, actions(), clipboard())).pop()).toBe("Search all notes for “milk”");
  });

  it("turns Undo and Redo off when there is nothing to undo or redo", () => {
    const { editor } = fakeEditor({ canUndo: false, canRedo: false });
    const items = editorMenuItems(editor, actions(), clipboard());
    expect(row(items, "Undo").disabled).toBe(true);
    expect(row(items, "Redo").disabled).toBe(true);
  });

  it("undoes and redoes with the note focused", async () => {
    const { editor, calls } = fakeEditor();
    const items = editorMenuItems(editor, actions(), clipboard());
    await press(row(items, "Undo"));
    await press(row(items, "Redo"));
    expect(calls).toEqual(["focus", "undo", "focus", "redo"]);
  });

  it("turns Cut and Copy off with nothing selected, Copy on for a note that cannot be edited", () => {
    const empty = editorMenuItems(fakeEditor({ empty: true }).editor, actions(), clipboard());
    expect(row(empty, "Cut").disabled).toBe(true);
    expect(row(empty, "Copy").disabled).toBe(true);
    expect(row(empty, "Paste as plain text").disabled).toBe(false);
    const locked = editorMenuItems(fakeEditor({ editable: false }).editor, actions(), clipboard());
    expect(row(locked, "Copy").disabled).toBe(false);
    expect(row(locked, "Select all").disabled).toBeFalsy();
    expect(row(locked, "Find in this note").disabled).toBeFalsy();
    for (const name of ["Cut", "Paste as plain text", "Format", "Turn into", "Insert", "Link…", "Undo"]) {
      expect(row(locked, name).disabled).toBe(true);
    }
  });

  it("cuts and copies with the note focused", async () => {
    const clip = clipboard();
    const { editor, focus } = fakeEditor();
    const items = editorMenuItems(editor, actions(), clip);
    await press(row(items, "Copy"));
    await press(row(items, "Cut"));
    expect(focus).toHaveBeenCalledTimes(2);
    expect(clip.exec.mock.calls.map((c) => c[0])).toEqual(["copy", "cut"]);
  });

  it("pastes the clipboard text as plain text, and nothing when the clipboard is empty", async () => {
    const { editor, pasteText } = fakeEditor();
    await press(row(editorMenuItems(editor, actions(), clipboard("pasted\ntext")), "Paste as plain text"));
    expect(pasteText).toHaveBeenCalledWith("pasted\ntext");
    pasteText.mockClear();
    await press(row(editorMenuItems(editor, actions(), clipboard("")), "Paste as plain text"));
    expect(pasteText).not.toHaveBeenCalled();
  });

  it("selects all", async () => {
    const { editor, calls } = fakeEditor();
    await press(row(editorMenuItems(editor, actions(), clipboard()), "Select all"));
    expect(calls).toEqual(["focus", "selectAll"]);
  });

  describe("Format", () => {
    const format = (over: Parameters<typeof fakeEditor>[0] = {}) => {
      const f = fakeEditor(over);
      const sub = row(editorMenuItems(f.editor, actions(), clipboard()), "Format").submenu!;
      return { ...f, sub };
    };

    it("lists the marks, with a tick on the ones the selection has", () => {
      const { sub } = format({ active: ["bold", "highlight"] });
      expect(labels(sub)).toEqual(["Bold", "Italic", "Underline", "Strikethrough", "Highlight", "Code", "-", "Clear formatting"]);
      expect(rows(sub).filter((r) => r.checked).map((r) => r.label)).toEqual(["Bold", "Highlight"]);
    });

    it("toggles each mark", async () => {
      const { sub, calls } = format();
      for (const name of ["Bold", "Italic", "Underline", "Strikethrough", "Highlight", "Code"]) await press(row(sub, name));
      expect(calls.filter((c) => c !== "focus")).toEqual([
        "toggleBold", "toggleItalic", "toggleUnderline", "toggleStrike", "toggleHighlight", "toggleCode",
      ]);
    });

    it("clears every mark", async () => {
      const { sub, calls } = format();
      await press(row(sub, "Clear formatting"));
      expect(calls).toEqual(["focus", "unsetAllMarks"]);
    });
  });

  describe("Turn into", () => {
    const turn = (over: Parameters<typeof fakeEditor>[0] = {}) => {
      const f = fakeEditor(over);
      const sub = row(editorMenuItems(f.editor, actions(), clipboard()), "Turn into").submenu!;
      return { ...f, sub };
    };

    it("ticks the kind of block the caret is in", () => {
      const { sub } = turn({ active: ["heading2"] });
      expect(rows(sub).filter((r) => r.checked).map((r) => r.label)).toEqual(["Heading 2"]);
      expect(rows(turn({ active: ["taskList"] }).sub).filter((r) => r.checked).map((r) => r.label)).toEqual(["Task list"]);
    });

    it("does not tick Paragraph for the paragraph inside a list or a quote", () => {
      for (const outer of ["bulletList", "orderedList", "taskList", "blockquote"]) {
        const { sub } = turn({ active: ["paragraph", outer] });
        expect(row(sub, "Paragraph").checked).toBe(false);
      }
      expect(row(turn({ active: ["paragraph"] }).sub, "Paragraph").checked).toBe(true);
    });

    it("changes the block", async () => {
      const { sub, calls } = turn();
      for (const name of ["Paragraph", "Heading 1", "Heading 4", "Bullet list", "Numbered list", "Task list", "Quote", "Code block"]) {
        await press(row(sub, name));
      }
      expect(calls.filter((c) => c !== "focus")).toEqual([
        "clearNodes",
        "setParagraph",
        'toggleHeading({"level":1})',
        'toggleHeading({"level":4})',
        "toggleBulletList",
        "toggleOrderedList",
        "toggleTaskList",
        "toggleBlockquote",
        "toggleCodeBlock",
      ]);
    });
  });

  it("inserts a divider, a code block and a task list", async () => {
    const { editor, calls } = fakeEditor();
    const sub = row(editorMenuItems(editor, actions(), clipboard()), "Insert").submenu!;
    expect(labels(sub)).toEqual(["Divider", "Code block", "Task list"]);
    for (const name of ["Divider", "Code block", "Task list"]) await press(row(sub, name));
    expect(calls.filter((c) => c !== "focus")).toEqual(["setHorizontalRule", "setCodeBlock", "toggleTaskList"]);
  });

  it("asks the app for the link box, and offers to remove a link only on one", async () => {
    const a = actions();
    const plain = editorMenuItems(fakeEditor().editor, a, clipboard());
    await press(row(plain, "Link…"));
    expect(a.editLink).toHaveBeenCalledTimes(1);
    expect(labels(plain)).not.toContain("Remove link");

    const onLink = fakeEditor({ active: ["link"] });
    const items = editorMenuItems(onLink.editor, a, clipboard());
    await press(row(items, "Remove link"));
    expect(onLink.calls).toEqual(["focus", "extendMarkRange(\"link\")", "unsetLink"]);
  });

  it("shows the keys the editor really uses", () => {
    const sub = row(editorMenuItems(fakeEditor().editor, actions(), clipboard()), "Format").submenu!;
    expect(row(sub, "Strikethrough").hint).toBe("Ctrl+Shift+S");
  });

  it("offers no marks or link inside a code block, which cannot hold them", () => {
    const items = editorMenuItems(fakeEditor({ active: ["codeBlock"] }).editor, actions(), clipboard());
    expect(row(items, "Format").disabled).toBe(true);
    expect(row(items, "Link…").disabled).toBe(true);
    expect(row(items, "Turn into").disabled).toBeFalsy();
  });

  it("finds in the note, and searches every note for a short selection", async () => {
    const a = actions();
    const { editor } = fakeEditor({ text: "rollback plan" });
    const items = editorMenuItems(editor, a, clipboard());
    await press(row(items, "Find in this note"));
    expect(a.findInNote).toHaveBeenCalledTimes(1);
    await press(row(items, "Search all notes for “rollback plan”"));
    expect(a.searchAll).toHaveBeenCalledWith("rollback plan");
  });

  it("shortens a long selection in the label but searches for all of it", async () => {
    const a = actions();
    const text = "a rather long sentence that someone selected";
    const items = editorMenuItems(fakeEditor({ text }).editor, a, clipboard());
    const search = rows(items).find((r) => r.label.startsWith("Search all notes"))!;
    expect(search.label).toBe(`Search all notes for “${text.slice(0, 24)}…”`);
    await press(search);
    expect(a.searchAll).toHaveBeenCalledWith(text);
  });

  it("does not offer a search for a whole paragraph", () => {
    const items = editorMenuItems(fakeEditor({ text: "x".repeat(200) }).editor, actions(), clipboard());
    expect(rows(items).some((r) => r.label.startsWith("Search all notes"))).toBe(false);
  });
});

describe("selectedSearchText", () => {
  it("squeezes line breaks and spaces into one line", () => {
    expect(selectedSearchText(fakeEditor({ text: " two\n\n  lines " }).editor)).toBe("two lines");
  });
  it("is empty without a selection", () => {
    expect(selectedSearchText(fakeEditor({ empty: true, text: "x" }).editor)).toBe("");
  });
});

describe("tabMenuItems", () => {
  const make = (state: Partial<Parameters<typeof tabMenuItems>[0]> = {}) => {
    const a = { close: vi.fn(), closeOthers: vi.fn(), togglePin: vi.fn(), openBeside: vi.fn(), copyTitle: vi.fn() };
    return { a, items: tabMenuItems({ pinned: false, othersToClose: 2, narrow: false, ...state }, a) };
  };

  it("lists close, close others, pin, the other pane and copy title", () => {
    expect(labels(make().items)).toEqual(["Close", "Close other tabs", "-", "Pin tab", "Open in the other pane", "Copy title"]);
  });

  it("runs each action", async () => {
    const { a, items } = make();
    for (const name of ["Close", "Close other tabs", "Pin tab", "Open in the other pane", "Copy title"]) await press(row(items, name));
    expect(a.close).toHaveBeenCalledTimes(1);
    expect(a.closeOthers).toHaveBeenCalledTimes(1);
    expect(a.togglePin).toHaveBeenCalledTimes(1);
    expect(a.openBeside).toHaveBeenCalledTimes(1);
    expect(a.copyTitle).toHaveBeenCalledTimes(1);
  });

  it("says Unpin for a pinned tab, and will not close it", () => {
    const { items } = make({ pinned: true });
    expect(row(items, "Unpin tab")).toBeTruthy();
    expect(row(items, "Close").disabled).toBe(true);
  });

  it("turns Close other tabs off when there are none to close, and the other pane off in a narrow window", () => {
    const { items } = make({ othersToClose: 0, narrow: true });
    expect(row(items, "Close other tabs").disabled).toBe(true);
    expect(row(items, "Open in the other pane").disabled).toBe(true);
  });
});

describe("folderMenuItems", () => {
  it("makes a note, renames, and deletes, with the delete last and apart", async () => {
    const a = { newNote: vi.fn(), rename: vi.fn(), remove: vi.fn() };
    const items = folderMenuItems(a);
    expect(labels(items)).toEqual(["New note here", "Rename", "-", "Delete folder (notes move to Inbox)"]);
    for (const r of rows(items)) await press(r);
    expect([a.newNote, a.rename, a.remove].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
  });
});

describe("Turn into Paragraph on a real editor", () => {
  it.each([
    ["a bullet list", "<ul><li><p>one</p></li></ul>"],
    ["a numbered list", "<ol><li><p>one</p></li></ol>"],
    ["a quote", "<blockquote><p>one</p></blockquote>"],
    ["a heading", "<h2>one</h2>"],
  ])("takes the text out of %s", async (_name, html) => {
    const editor = new RealEditor({ extensions: [StarterKit], content: html });
    editor.commands.setTextSelection(4);
    const sub = row(editorMenuItems(editor, actions(), clipboard()), "Turn into").submenu!;
    await press(row(sub, "Paragraph"));
    // StarterKit keeps an empty paragraph after a list or a quote
    expect(editor.getHTML().replace(/<p><\/p>$/, "")).toBe("<p>one</p>");
    editor.destroy();
  });
});
