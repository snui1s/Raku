// Find in note: the matches of a search are marked inside the editor. It is a ProseMirror plugin with
// decorations rather than the browser's find or the CSS highlight API, so it works the same in every webview
// and never touches the document.
import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export interface FindRange {
  from: number;
  to: number;
}

export interface FindState {
  query: string;
  matches: FindRange[];
  current: number; // index into matches
}

type FindMeta =
  | { type: "query"; query: string }
  | { type: "step"; delta: 1 | -1 }
  | { type: "clear" };

export const findKey = new PluginKey<FindState>("rakuFind");
const EMPTY: FindState = { query: "", matches: [], current: 0 };

// A character that stands for anything that is not text (a line break, an image) so that no match runs across it
const GAP = "\n";

interface Segment {
  textStart: number; // index in the text of the block
  docPos: number; // position of the first character in the document
  length: number;
}

/**
 * Every place where `query` occurs in the text of `doc`, in order. The search ignores case, finds text that
 * is split by formatting, and does not run across paragraphs or line breaks. It treats the query as plain text.
 * A letter with an accent matches whether it was typed as one character or as a letter plus an accent.
 */
export function findMatches(doc: PMNode, query: string): FindRange[] {
  if (!query) return [];
  const needles = Array.from(new Set([query.normalize("NFC"), query.normalize("NFD")]));
  const out: FindRange[] = [];

  doc.descendants((block, blockPos) => {
    if (!block.isTextblock) return;

    let text = "";
    const segments: Segment[] = [];
    block.forEach((child, offset) => {
      if (child.isText) {
        segments.push({ textStart: text.length, docPos: blockPos + 1 + offset, length: child.text!.length });
        text += child.text;
      } else {
        text += GAP;
      }
    });
    if (!text) return false;

    const fold = text.toLowerCase();
    const caseless = fold.length === text.length; // a few letters change length when lowered; then search as typed
    const hay = caseless ? fold : text;

    const hits: [number, number][] = [];
    for (const needle of needles) {
      const n = caseless ? needle.toLowerCase() : needle;
      if (!n) continue;
      for (let i = hay.indexOf(n); i >= 0; i = hay.indexOf(n, i + n.length)) hits.push([i, i + n.length]);
    }
    hits.sort((a, b) => a[0] - b[0] || b[1] - a[1]);

    const toDoc = (index: number, atEnd: boolean): number => {
      const probe = atEnd ? index - 1 : index;
      const seg = segments.find((s) => probe >= s.textStart && probe < s.textStart + s.length);
      return seg ? seg.docPos + (probe - seg.textStart) + (atEnd ? 1 : 0) : -1;
    };

    let lastEnd = -1;
    for (const [start, end] of hits) {
      if (start < lastEnd) continue; // overlaps a match that is already there
      const from = toDoc(start, false);
      const to = toDoc(end, true);
      if (from < 0 || to < 0) continue;
      out.push({ from, to });
      lastEnd = end;
    }
    return false;
  });

  return out;
}

// The first match at or after `from`; the first of all when there is none
const nearest = (matches: FindRange[], from: number) => {
  const at = matches.findIndex((m) => m.from >= from);
  return at < 0 ? 0 : at;
};

export const getFindState = (state: EditorState): FindState | undefined => findKey.getState(state);

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    find: {
      setFindQuery: (query: string) => ReturnType;
      findNext: () => ReturnType;
      findPrevious: () => ReturnType;
      clearFind: () => ReturnType;
      // Select the current match, so that what is typed next goes there
      selectFindMatch: () => ReturnType;
    };
  }
}

export const FindInNote = Extension.create({
  name: "findInNote",

  addCommands() {
    const step = (delta: 1 | -1) => () => ({ state, tr, dispatch }: { state: EditorState; tr: Transaction; dispatch?: unknown }) => {
      if (!getFindState(state)?.matches.length) return false;
      if (dispatch) tr.setMeta(findKey, { type: "step", delta } satisfies FindMeta);
      return true;
    };
    return {
      setFindQuery:
        (query: string) =>
        ({ tr, dispatch }) => {
          if (dispatch) tr.setMeta(findKey, { type: "query", query } satisfies FindMeta);
          return true;
        },
      findNext: step(1),
      findPrevious: step(-1),
      clearFind:
        () =>
        ({ tr, dispatch }) => {
          if (dispatch) tr.setMeta(findKey, { type: "clear" } satisfies FindMeta);
          return true;
        },
      selectFindMatch:
        () =>
        ({ state, tr, dispatch }) => {
          const find = getFindState(state);
          const match = find?.matches[find.current];
          if (!match) return false;
          if (dispatch) tr.setSelection(TextSelection.create(tr.doc, match.from, match.to));
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<FindState>({
        key: findKey,
        state: {
          init: () => EMPTY,
          apply(tr, prev) {
            const meta = tr.getMeta(findKey) as FindMeta | undefined;
            if (meta?.type === "clear") return EMPTY;
            if (meta?.type === "query") {
              const matches = findMatches(tr.doc, meta.query);
              return { query: meta.query, matches, current: nearest(matches, tr.selection.from) };
            }
            if (meta?.type === "step") {
              const n = prev.matches.length;
              return n ? { ...prev, current: (prev.current + meta.delta + n) % n } : prev;
            }
            if (tr.docChanged && prev.query) {
              const matches = findMatches(tr.doc, prev.query);
              return { query: prev.query, matches, current: Math.min(prev.current, Math.max(0, matches.length - 1)) };
            }
            return prev;
          },
        },
        props: {
          decorations(state) {
            const find = findKey.getState(state);
            if (!find || find.matches.length === 0) return null;
            return DecorationSet.create(
              state.doc,
              find.matches.map((m, i) =>
                Decoration.inline(m.from, m.to, { class: i === find.current ? "raku-find raku-find-current" : "raku-find" })
              )
            );
          },
        },
      }),
    ];
  },
});
