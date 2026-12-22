import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { ICON } from "../ui/styles";
import type { Folder, Note } from "../../hooks/useNotes";
import { indexNotes, searchNotes, splitMatch } from "../../utils/noteSearch";

interface SearchPanelProps {
  notes: Note[];
  folders: Folder[];
  activeId: string | null;
  onOpen: (id: string) => void;
  // Changes each time the panel is asked for (a shortcut), so the box gets the focus again
  focusToken?: number;
  // Words to search for, put in the box when the token changes (for "Search all notes for ..." in a note)
  seed?: { text: string; token: number };
}

const LIMIT = 50;

function Marked({ text, query }: { text: string; query: string }) {
  return (
    <>
      {splitMatch(text, query).map((p, i) =>
        p.match ? (
          <mark key={i} className="rounded-[2px] bg-accent/30 text-inherit">
            {p.text}
          </mark>
        ) : (
          p.text
        )
      )}
    </>
  );
}

/** Search the title and text of every note; the title matches come first. */
export function SearchPanel({ notes, folders, activeId, onOpen, focusToken = 0, seed }: SearchPanelProps) {
  const [query, setQuery] = useState(seed?.text ?? "");
  const [selected, setSelected] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  // A new seed replaces what was typed
  const seedText = seed?.text;
  const seedToken = seed?.token;
  useEffect(() => {
    if (seedText === undefined) return;
    setQuery(seedText);
    setSelected(0);
  }, [seedText, seedToken]);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, [focusToken]);
  const index = useMemo(() => indexNotes(notes), [notes]);
  const hits = useMemo(() => (query.trim() ? searchNotes(index, query, LIMIT) : []), [index, query]);
  const folderName = (id?: string | null) => folders.find((f) => f.id === id)?.name ?? "Inbox";
  const at = Math.min(selected, Math.max(0, hits.length - 1));

  return (
    <aside className="w-full shrink-0 min-h-0 flex flex-col border-r bg-app-sidebar border-app-border" aria-label="Search">
      <div className="h-8 shrink-0 pl-5 flex items-center text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-app-muted">
        Search
      </div>
      <label className="mx-2 mb-1.5 flex items-center gap-2 px-[calc(0.75rem-1px)] h-7 rounded border border-app-border bg-app-main text-app-muted transition-[border-color] duration-(--motion-ui) ease-(--ease-out) focus-within:border-accent">
        <Search size={ICON.inline} />
        <input
          ref={input}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setSelected(Math.min(at + 1, hits.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setSelected(Math.max(at - 1, 0));
            } else if (e.key === "Enter" && hits[at]) {
              onOpen(hits[at].note.id);
            }
          }}
          placeholder="Titles and text"
          aria-label="Search all notes"
          className="flex-1 min-w-0 bg-transparent text-xs text-app-text outline-none placeholder:text-app-muted"
        />
      </label>

      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {!query.trim() && <p className="mx-3 mt-2 text-xs text-app-muted">Type to search the title and the text of every note.</p>}
        {query.trim() && hits.length === 0 && <p className="mx-3 mt-2 text-xs text-app-muted">No notes match.</p>}
        {hits.length > 0 && (
          <p className="px-3 pt-1 pb-1 text-[0.6875rem] font-mono text-app-muted" aria-live="polite">
            {hits.length === LIMIT ? `${LIMIT}+` : hits.length} {hits.length === 1 ? "note" : "notes"}
          </p>
        )}
        <ul>
          {hits.map(({ note, snippet }, i) => (
            <li key={note.id}>
              <button
                onClick={() => onOpen(note.id)}
                onMouseMove={() => setSelected(i)}
                className={`w-full text-left px-3 py-1.5 rounded flex flex-col gap-0.5 ${
                  note.id === activeId ? "font-medium" : ""
                } ${i === at ? "bg-accent/15" : "hover:bg-app-tertiary"}`}
              >
                <span className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-medium text-app-text">
                    <Marked text={note.title || "Untitled"} query={query} />
                  </span>
                  <span className="shrink-0 text-[0.65625rem] font-mono text-app-muted">{folderName(note.folderId)}</span>
                </span>
                {snippet && (
                  <span className="line-clamp-2 text-xs leading-snug text-app-muted">
                    <Marked text={snippet} query={query} />
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
