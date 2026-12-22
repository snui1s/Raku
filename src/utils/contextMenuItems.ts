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

/** A box you type in: a text input or a text area, not a checkbox or a slider. */
export function isTextField(el: Element | null): el is HTMLInputElement | HTMLTextAreaElement {
  if (el instanceof HTMLTextAreaElement) return true;
  if (!(el instanceof HTMLInputElement)) return false;
  return ["text", "search", "url", "email", "tel", "password", "number", ""].includes(el.type);
}

const keys = (key: string) => shortcut(`Mod+${key}`);

/** Cut, Copy, Paste and Select all for the text in a note. */
export function editorMenuItems(editor: Editor, clip: ClipboardAccess = realClipboard): ContextMenuItem[] {
  const hasSelection = !editor.state.selection.empty;
  const editable = editor.isEditable;
  return [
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
      label: "Paste",
      hint: keys("V"),
      disabled: !editable,
      run: async () => {
        const text = await clip.read();
        if (!text) return;
        editor.commands.focus();
        editor.view.pasteText(text);
      },
    },
    { label: "Select all", hint: keys("A"), run: () => void editor.chain().focus().selectAll().run() },
    "separator",
    { label: "Bold", hint: keys("B"), disabled: !editable, run: () => void editor.chain().focus().toggleBold().run() },
    { label: "Italic", hint: keys("I"), disabled: !editable, run: () => void editor.chain().focus().toggleItalic().run() },
  ];
}

/** Cut, Copy, Paste and Select all for a text box (search, rename, tag, font size). */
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
