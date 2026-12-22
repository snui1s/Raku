import { useCallback, useEffect, useState } from "react";
import type { Editor } from "@tiptap/core";
import type { ContextMenuItem } from "../components/ContextMenu";
import { editorMenuItems, fieldMenuItems, isTextField, type EditorMenuActions } from "../utils/contextMenuItems";

export interface OpenContextMenu {
  x: number;
  y: number;
  label: string;
  items: ContextMenuItem[];
  fromKeyboard: boolean;
}

interface UseContextMenuOptions {
  /** Finds the note editor a click landed in, from its `.ProseMirror` element. */
  editorAt: (dom: Element) => Editor | null;
  /** What the note's menu asks the app to do (find, search all notes, edit a link) for that editor. */
  editorActions: (editor: Editor) => EditorMenuActions;
}

/**
 * Replaces the browser's right-click menu. A note and a text box get their own menus; a component that
 * has a menu of its own (a tab, a folder, a note in the list) calls preventDefault on the event first,
 * and is left alone. Anywhere else nothing opens, so no Back, Reload or Inspect. Shift + right-click
 * still gives the browser's menu, for debugging.
 *
 * `open` lets those components show their menu in the same place the others use.
 */
export function useContextMenu({ editorAt, editorActions }: UseContextMenuOptions) {
  const [menu, setMenu] = useState<OpenContextMenu | null>(null);
  const close = useCallback(() => setMenu(null), []);
  const open = useCallback((next: OpenContextMenu) => setMenu(next), []);

  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      if (e.defaultPrevented || e.shiftKey) return;
      e.preventDefault();
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      // From the keyboard (the menu key) the event has no pointer; the browser reports button 0
      const fromKeyboard = e.button === 0;
      const field = target.closest("input, textarea");
      if (field?.hasAttribute("data-no-context-menu")) {
        setMenu(null);
        return;
      }
      if (isTextField(field)) {
        setMenu({ x: e.clientX, y: e.clientY, label: "Text actions", items: fieldMenuItems(field), fromKeyboard });
        return;
      }
      const dom = target.closest(".ProseMirror");
      const editor = dom ? editorAt(dom) : null;
      if (editor) {
        setMenu({
          x: e.clientX,
          y: e.clientY,
          label: "Text actions",
          items: editorMenuItems(editor, editorActions(editor)),
          fromKeyboard,
        });
        return;
      }
      setMenu(null);
    };
    document.addEventListener("contextmenu", onContextMenu);
    return () => document.removeEventListener("contextmenu", onContextMenu);
  }, [editorAt, editorActions]);

  return { menu, close, open };
}
