import { useEffect, useReducer, useState } from "react";
import type { Editor } from "@tiptap/react";
import { statsOf } from "../../utils/docInfo";

interface StatusBarProps {
  editor: Editor | null;
  path: string; // "Work / Deploy checklist"
  dirty: boolean;
  version: string;
}

const STATS_DELAY = 250; // counting words of a long note on every key press would slow typing

export function StatusBar({ editor, path, dirty, version }: StatusBarProps) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [stats, setStats] = useState({ words: 0, chars: 0 });

  // The caret position is cheap, so it follows every change of the selection
  useEffect(() => {
    if (!editor) return;
    editor.on("selectionUpdate", redraw);
    editor.on("transaction", redraw);
    return () => {
      editor.off("selectionUpdate", redraw);
      editor.off("transaction", redraw);
    };
  }, [editor]);

  const doc = editor?.state.doc;
  useEffect(() => {
    if (!editor) {
      setStats({ words: 0, chars: 0 });
      return;
    }
    const timer = window.setTimeout(() => {
      setStats(statsOf(editor.state.doc.textBetween(0, editor.state.doc.content.size, "\n")));
    }, STATS_DELAY);
    return () => window.clearTimeout(timer);
  }, [editor, doc]);

  const caret = editor?.state.selection.$from;
  const line = caret ? caret.index(0) + 1 : 1;
  const col = caret ? caret.parentOffset + 1 : 1;

  return (
    <footer className="h-6 shrink-0 flex items-center gap-4 px-3 overflow-hidden whitespace-nowrap border-t border-app-border bg-app-sidebar font-mono text-[0.71875rem] text-app-muted">
      <span className="truncate">{path}</span>
      <span className={dirty ? "text-accent" : ""} role="status">
        {dirty ? "● Unsaved" : "Saved"}
      </span>
      <span>
        Ln {line}, Col {col}
      </span>
      <span>{stats.words === 1 ? "1 word" : `${stats.words} words`}</span>
      <span>{stats.chars === 1 ? "1 char" : `${stats.chars} chars`}</span>
      <span className="flex-1" />
      <span>Raku v{version}</span>
    </footer>
  );
}
