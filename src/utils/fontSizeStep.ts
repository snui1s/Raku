import { Extension } from "@tiptap/core";
import type { Mark, MarkType, Node as PMNode } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { baseFontSize, clampFontSize, parseFontSize } from "./fontSize";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    fontSizeStep: {
      /** Make the selected text `delta` px bigger (or smaller), each part from its own size. */
      stepFontSize: (delta: number) => ReturnType;
      /** Give the selected text one size. */
      setFontSizePx: (px: number) => ReturnType;
    };
  }
}

const baseOf = (block: PMNode) => baseFontSize(block.type.name, block.attrs.level);
const styleMark = (marks: readonly Mark[], type: MarkType) => marks.find((m) => m.type === type);
const sizeOf = (mark: Mark | undefined, block: PMNode) => parseFontSize(mark?.attrs.fontSize) ?? baseOf(block);

// The textStyle attributes with a new size. The usual size of the block is no size at all.
const withSize = (mark: Mark | undefined, px: number, block: PMNode) => ({
  ...(mark?.attrs ?? {}),
  fontSize: px === baseOf(block) ? null : `${px}px`,
});
const hasAny = (attrs: Record<string, unknown>) => Object.values(attrs).some((v) => v != null);

/** Apply `size(current) -> next` to the selection, or to what is typed next when there is only a caret. */
function resize(state: EditorState, tr: Transaction, dispatch: unknown, size: (now: number) => number): boolean {
  const type = state.schema.marks.textStyle;
  if (!type) return false;
  const { from, to, empty, $from } = state.selection;
  if ($from.parent.type.spec.code) return false;

  if (empty) {
    const mark = styleMark(state.storedMarks ?? $from.marks(), type);
    const attrs = withSize(mark, size(sizeOf(mark, $from.parent)), $from.parent);
    if (dispatch) {
      tr.removeStoredMark(type);
      if (hasAny(attrs)) tr.addStoredMark(type.create(attrs));
    }
    return true;
  }

  let changed = false;
  state.doc.nodesBetween(from, to, (node, pos, parent) => {
    if (!node.isText || !parent || parent.type.spec.code) return;
    const start = Math.max(from, pos);
    const end = Math.min(to, pos + node.nodeSize);
    const mark = styleMark(node.marks, type);
    const attrs = withSize(mark, size(sizeOf(mark, parent)), parent);
    if (dispatch) {
      tr.removeMark(start, end, type);
      if (hasAny(attrs)) tr.addMark(start, end, type.create(attrs));
    }
    changed = true;
  });
  return changed;
}

/** The size of the selected text, or null when it has more than one. At a caret: the size typed next. */
export function selectionFontSize(state: EditorState): number | null {
  const type = state.schema.marks.textStyle;
  const { from, to, empty, $from } = state.selection;
  if (!type || empty) return sizeOf(type ? styleMark(state.storedMarks ?? $from.marks(), type) : undefined, $from.parent);
  let size: number | null | undefined;
  state.doc.nodesBetween(from, to, (node, _pos, parent) => {
    if (!node.isText || !parent || size === null) return;
    const s = sizeOf(styleMark(node.marks, type), parent);
    size = size === undefined || size === s ? s : null;
  });
  return size === undefined ? baseOf($from.parent) : size;
}

/** Font size one px at a time: commands, and Ctrl+Shift+> / Ctrl+Shift+< (Cmd on a mac). */
export const FontSizeStep = Extension.create({
  name: "fontSizeStep",

  addCommands() {
    return {
      stepFontSize:
        (delta: number) =>
        ({ state, tr, dispatch }) =>
          resize(state, tr, dispatch, (now) => clampFontSize(now + delta)),
      setFontSizePx:
        (px: number) =>
        ({ state, tr, dispatch }) =>
          resize(state, tr, dispatch, () => clampFontSize(px)),
    };
  },

  addKeyboardShortcuts() {
    const bigger = () => this.editor.commands.stepFontSize(1);
    const smaller = () => this.editor.commands.stepFontSize(-1);
    // Shift turns . and , into > and < on most layouts; both spellings are bound
    return {
      "Mod->": bigger,
      "Mod-Shift->": bigger,
      "Mod-Shift-.": bigger,
      "Mod-<": smaller,
      "Mod-Shift-<": smaller,
      "Mod-Shift-,": smaller,
    };
  },
});
