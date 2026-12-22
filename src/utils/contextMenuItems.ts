import type { Editor } from "@tiptap/core";
import { readClipboardText } from "./clipboard";
import { shortcut } from "./platform";
import type { ContextMenuItem } from "../components/ContextMenu";

/** What the menu needs from the outside, so the items can be tested without a real clipboard. */
export interface ClipboardAccess {
  read: () => Promise<string>;
  /** Run a browser editing command (cut or copy) on what is selected now. */
  exec: (command: "cut" | "copy") => void;
}

export const realClipboard: ClipboardAccess = {
  read: readClipboardText,
  exec: (command) => {
    document.execCommand(command);
  },
};

/** What a note's menu asks the rest of the app to do. */
export interface EditorMenuActions {
  /** Open the find bar for this note. */
  findInNote: () => void;
  /** Search the text of every note. */
  searchAll: (query: string) => void;
  /** Ask for a web address and put it on the selected text. */
  editLink: () => void;
}

/** A box you type in: a text input or a text area, not a checkbox or a slider. */
export function isTextField(el: Element | null): el is HTMLInputElement | HTMLTextAreaElement {
  if (el instanceof HTMLTextAreaElement) return true;
  if (!(el instanceof HTMLInputElement)) return false;
  return ["text", "search", "url", "email", "tel", "password", "number", ""].includes(el.type);
}

const keys = (key: string) => shortcut(`Mod+${key}`);

/** The longest piece of selected text that the "Search all notes for ..." row repeats. */
const SEARCH_TEXT_MAX = 120;
const SEARCH_LABEL_MAX = 24;

/** The selected text as one line, or "" when there is none or it is too long to be a search. */
export function selectedSearchText(editor: Editor): string {
  const { from, to, empty } = editor.state.selection;
  if (empty) return "";
  const text = editor.state.doc.textBetween(from, to, " ").replace(/\s+/g, " ").trim();
  return text.length > SEARCH_TEXT_MAX ? "" : text;
}

/** Cut, Copy, Paste and the formatting of a note, as groups with submenus for the long lists. */
export function editorMenuItems(
  editor: Editor,
  actions: EditorMenuActions,
  clip: ClipboardAccess = realClipboard,
): ContextMenuItem[] {
  const hasSelection = !editor.state.selection.empty;
  const editable = editor.isEditable;
  const run = (fn: () => unknown) => () => void fn();
  // one chain that starts with the focus back in the note, so a click in the menu keeps the caret
  const chain = () => editor.chain().focus();
  const on = (name: string, attrs?: Record<string, unknown>) => editor.isActive(name, attrs);
  const query = selectedSearchText(editor);
  // a code block holds plain text only: no marks, no links
  const inCode = on("codeBlock");

  const mark = (label: string, name: string, toggle: () => unknown, hint?: string): ContextMenuItem => ({
    label,
    hint,
    checked: on(name),
    disabled: !editable,
    run: run(toggle),
  });
  const block = (label: string, active: boolean, toggle: () => unknown, hint?: string): ContextMenuItem => ({
    label,
    hint,
    checked: active,
    disabled: !editable,
    run: run(toggle),
  });

  const items: ContextMenuItem[] = [
    { label: "Undo", hint: keys("Z"), disabled: !editable || !editor.can().undo(), run: run(() => chain().undo().run()) },
    { label: "Redo", hint: keys("Y"), disabled: !editable || !editor.can().redo(), run: run(() => chain().redo().run()) },
    "separator",
    {
      label: "Cut",
      hint: keys("X"),
      disabled: !hasSelection || !editable,
      run: () => {
        editor.commands.focus();
        clip.exec("cut");
      },
    },
    {
      label: "Copy",
      hint: keys("C"),
      disabled: !hasSelection,
      run: () => {
        editor.commands.focus();
        clip.exec("copy");
      },
    },
    {
      // The clipboard can only be read as text here; Ctrl+Shift+V does the same from the keyboard
      label: "Paste as plain text",
      hint: shortcut("Mod+Shift+V"),
      disabled: !editable,
      run: async () => {
        const text = await clip.read();
        if (!text) return;
        editor.commands.focus();
        editor.view.pasteText(text);
      },
    },
    { label: "Select all", hint: keys("A"), run: run(() => chain().selectAll().run()) },
    "separator",
    {
      label: "Format",
      disabled: !editable || inCode,
      submenu: [
        mark("Bold", "bold", () => chain().toggleBold().run(), keys("B")),
        mark("Italic", "italic", () => chain().toggleItalic().run(), keys("I")),
        mark("Underline", "underline", () => chain().toggleUnderline().run(), keys("U")),
        mark("Strikethrough", "strike", () => chain().toggleStrike().run(), keys("Shift+S")),
        mark("Highlight", "highlight", () => chain().toggleHighlight().run()),
        mark("Code", "code", () => chain().toggleCode().run(), keys("E")),
        "separator",
        { label: "Clear formatting", run: run(() => chain().unsetAllMarks().run()) },
      ],
    },
    {
      label: "Turn into",
      disabled: !editable,
      submenu: [
        block(
          "Paragraph",
          // the text of a list item or a quote is a paragraph too, but the block is the list or the quote
          on("paragraph") && !["bulletList", "orderedList", "taskList", "blockquote"].some((name) => on(name)),
          () => chain().clearNodes().setParagraph().run(),
        ),
        block("Heading 1", on("heading", { level: 1 }), () => chain().toggleHeading({ level: 1 }).run()),
        block("Heading 2", on("heading", { level: 2 }), () => chain().toggleHeading({ level: 2 }).run()),
        block("Heading 3", on("heading", { level: 3 }), () => chain().toggleHeading({ level: 3 }).run()),
        block("Heading 4", on("heading", { level: 4 }), () => chain().toggleHeading({ level: 4 }).run()),
        "separator",
        block("Bullet list", on("bulletList"), () => chain().toggleBulletList().run()),
        block("Numbered list", on("orderedList"), () => chain().toggleOrderedList().run()),
        block("Task list", on("taskList"), () => chain().toggleTaskList().run()),
        "separator",
        block("Quote", on("blockquote"), () => chain().toggleBlockquote().run()),
        block("Code block", on("codeBlock"), () => chain().toggleCodeBlock().run()),
      ],
    },
    {
      label: "Insert",
      disabled: !editable,
      submenu: [
        { label: "Divider", run: run(() => chain().setHorizontalRule().run()) },
        { label: "Code block", run: run(() => chain().setCodeBlock().run()) },
        { label: "Task list", run: run(() => chain().toggleTaskList().run()) },
      ],
    },
    { label: "Link…", disabled: !editable || inCode, run: actions.editLink },
  ];

  if (editor.isActive("link")) {
    items.push({
      label: "Remove link",
      disabled: !editable,
      run: run(() => chain().extendMarkRange("link").unsetLink().run()),
    });
  }

  items.push("separator", { label: "Find in this note", hint: keys("F"), run: actions.findInNote });
  if (query) {
    const shown = query.length > SEARCH_LABEL_MAX ? `${query.slice(0, SEARCH_LABEL_MAX)}…` : query;
    items.push({ label: `Search all notes for “${shown}”`, hint: shortcut("Mod+Shift+F"), run: () => actions.searchAll(query) });
  }
  return items;
}

/** Cut, Copy, Paste and Select all for a text box (search, rename, tag). */
export function fieldMenuItems(
  field: HTMLInputElement | HTMLTextAreaElement,
  clip: ClipboardAccess = realClipboard,
): ContextMenuItem[] {
  const hasSelection = (field.selectionStart ?? 0) !== (field.selectionEnd ?? 0);
  const editable = !field.readOnly && !field.disabled;
  return [
    {
      label: "Cut",
      hint: keys("X"),
      disabled: !hasSelection || !editable || field.type === "password",
      run: () => {
        field.focus();
        clip.exec("cut");
      },
    },
    {
      label: "Copy",
      hint: keys("C"),
      disabled: !hasSelection || field.type === "password",
      run: () => {
        field.focus();
        clip.exec("copy");
      },
    },
    {
      label: "Paste",
      hint: keys("V"),
      disabled: !editable,
      run: async () => {
        const text = await clip.read();
        if (!text) return;
        field.focus();
        // insertText keeps the undo history and tells React the value changed
        document.execCommand("insertText", false, text.replace(/\r?\n/g, " "));
      },
    },
    {
      label: "Select all",
      hint: keys("A"),
      run: () => {
        field.focus();
        field.select();
      },
    },
  ];
}

/** What a tab's menu does. */
export interface TabMenuActions {
  close: () => void;
  closeOthers: () => void;
  togglePin: () => void;
  openBeside: () => void;
  copyTitle: () => void;
}

export interface TabMenuState {
  pinned: boolean;
  /** Other tabs that closing the others would close. */
  othersToClose: number;
  /** The window is too narrow for two panes. */
  narrow: boolean;
}

export function tabMenuItems(state: TabMenuState, actions: TabMenuActions): ContextMenuItem[] {
  return [
    // A pinned tab has no x in the bar either: unpin it first. No key hint: Ctrl+W closes the open tab, not this one.
    { label: "Close", disabled: state.pinned, run: actions.close },
    { label: "Close other tabs", disabled: state.othersToClose === 0, run: actions.closeOthers },
    "separator",
    { label: state.pinned ? "Unpin tab" : "Pin tab", run: actions.togglePin },
    { label: "Open in the other pane", disabled: state.narrow, run: actions.openBeside },
    { label: "Copy title", run: actions.copyTitle },
  ];
}

/** What a folder's menu does. */
export interface FolderMenuActions {
  newNote: () => void;
  rename: () => void;
  remove: () => void;
}

export function folderMenuItems(actions: FolderMenuActions): ContextMenuItem[] {
  return [
    { label: "New note here", run: actions.newNote },
    { label: "Rename", run: actions.rename },
    "separator",
    { label: "Delete folder (notes move to Inbox)", run: actions.remove },
  ];
}
