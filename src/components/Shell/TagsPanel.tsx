import { useMemo, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import type { Note } from "../../hooks/useNotes";
import { countTags, tagKey } from "../../utils/tags";
import { ICON } from "../ui/styles";

interface TagsPanelProps {
  notes: Note[];
  activeId: string | null; // the note that is open
  onOpen: (id: string) => void;
}

/** Every tag with how many notes use it. Clicking a tag lists its notes. */
export function TagsPanel({ notes, activeId, onOpen }: TagsPanelProps) {
  const [filter, setFilter] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);

  const all = useMemo(() => countTags(notes), [notes]);
  const q = filter.trim().toLocaleLowerCase();
  const shown = q ? all.filter((t) => tagKey(t.tag).includes(q)) : all;

  return (
    <aside className="w-full shrink-0 min-h-0 flex flex-col border-r bg-app-sidebar border-app-border" aria-label="Tags">
      <div className="h-8 shrink-0 pl-5 flex items-center text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-app-muted">Tags</div>
      <label className="mx-2 mb-1.5 flex items-center gap-2 px-[calc(0.75rem-1px)] h-7 rounded border border-app-border bg-app-main text-app-muted transition-[border-color] duration-(--motion-ui) ease-(--ease-out) focus-within:border-accent">
        <Search size={ICON.inline} aria-hidden="true" />
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          aria-label="Filter tags"
          placeholder="Filter tags"
          className="flex-1 min-w-0 bg-transparent outline-none text-[0.8125rem] text-app-text placeholder:text-app-muted"
        />
      </label>
      <div className="flex-1 overflow-y-auto px-2 pb-2">
        {all.length === 0 && (
          <p className="px-3 py-1 text-xs text-app-muted">No tags yet. Add one under the title of a note.</p>
        )}
        {all.length > 0 && shown.length === 0 && <p className="px-3 py-1 text-xs text-app-muted">No tag matches.</p>}
        {shown.map(({ tag, count }) => {
          const key = tagKey(tag);
          const open = openKey === key;
          const inTag = open
            ? notes
                .filter((n) => n.tags.some((t) => tagKey(t) === key))
                .sort((a, b) => b.updatedAt - a.updatedAt)
            : [];
          return (
            <div key={key}>
              <button
                onClick={() => setOpenKey(open ? null : key)}
                aria-expanded={open}
                aria-label={`${tag}, ${count} ${count === 1 ? "note" : "notes"}`}
                className="w-full text-left px-3 h-(--row) rounded flex items-center gap-1.5 text-(length:--fs) text-app-text hover:bg-app-tertiary"
              >
                <ChevronRight size={ICON.inline} className={`shrink-0 text-app-muted transition-[rotate] duration-(--motion-ui) ease-(--ease-in-out) ${open ? "rotate-90" : ""}`} />
                <span className="flex-1 min-w-0 truncate">{tag}</span>
                <span className="text-[0.6875rem] font-mono text-app-muted">{count}</span>
              </button>
              {open && (
                <ul className="mb-1">
                  {inTag.map((note) => (
                    <li key={note.id}>
                      <button
                        onClick={() => onOpen(note.id)}
                        aria-current={note.id === activeId ? "true" : undefined}
                        className={`w-full text-left pl-8 pr-3 h-(--row) rounded flex items-center truncate text-(length:--fs) hover:bg-app-tertiary ${
                          note.id === activeId
                            ? "bg-accent/15 font-medium text-app-text shadow-[inset_2px_0_0_var(--color-accent)]"
                            : "text-app-muted"
                        }`}
                      >
                        {note.title || "Untitled"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
