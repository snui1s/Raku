import { useEffect, useReducer, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { getFindState } from "../../utils/findPlugin";

interface FindBarProps {
  editor: Editor | null;
  onClose: () => void;
}

const btn =
  "w-6 h-6 grid place-items-center rounded cursor-pointer text-app-muted transition-colors hover:bg-app-tertiary hover:text-app-text disabled:opacity-40 disabled:pointer-events-none";

/** The search box of a note: Enter for the next match, Shift+Enter for the previous one, Escape to close. */
export function FindBar({ editor, onClose }: FindBarProps) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const [, redraw] = useReducer((n: number) => n + 1, 0);

  useEffect(() => input.current?.select(), []);

  // The count and the current match change with every transaction
  useEffect(() => {
    if (!editor) return;
    editor.on("transaction", redraw);
    return () => {
      editor.off("transaction", redraw);
    };
  }, [editor]);

  useEffect(() => {
    editor?.commands.setFindQuery(query);
  }, [editor, query]);

  // Leaving the bar removes the marks
  useEffect(
    () => () => {
      if (editor && !editor.isDestroyed) editor.commands.clearFind();
    },
    [editor]
  );

  const find = editor ? getFindState(editor.state) : undefined;
  const count = find?.matches.length ?? 0;
  const current = find?.current ?? 0;

  // Bring the current match into view
  useEffect(() => {
    if (!editor || editor.isDestroyed || count === 0) return;
    editor.view.dom.querySelector(".raku-find-current")?.scrollIntoView({ block: "center", behavior: "auto" });
  }, [editor, count, current, query]);

  const close = () => {
    // The caret goes to the match that was current, so writing continues there
    editor?.chain().selectFindMatch().clearFind().focus().run();
    onClose();
  };

  return (
    <div
      role="search"
      // no entrance animation: it is opened with Ctrl+F
      className="absolute top-9 right-4 z-20 flex items-center gap-0.5 pl-2.5 pr-1 h-8 rounded-md border border-app-border bg-app-dropdown shadow-float"
    >
      <input
        ref={input}
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            editor?.commands[e.shiftKey ? "findPrevious" : "findNext"]();
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            close();
          }
        }}
        placeholder="Find in note"
        aria-label="Find in note"
        className="w-44 bg-transparent text-[0.8125rem] text-app-text placeholder:text-app-muted outline-none"
      />
      <span className="min-w-12 text-right font-mono text-[0.6875rem] text-app-muted" aria-live="polite">
        {query ? (count ? `${current + 1}/${count}` : "No results") : ""}
      </span>
      <button className={btn} onClick={() => editor?.commands.findPrevious()} disabled={count === 0} aria-label="Previous match" title="Previous (Shift+Enter)">
        <ChevronUp size={14} />
      </button>
      <button className={btn} onClick={() => editor?.commands.findNext()} disabled={count === 0} aria-label="Next match" title="Next (Enter)">
        <ChevronDown size={14} />
      </button>
      <button className={btn} onClick={close} aria-label="Close find" title="Close (Esc)">
        <X size={14} />
      </button>
    </div>
  );
}
