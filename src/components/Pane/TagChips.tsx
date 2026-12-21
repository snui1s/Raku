import { useId, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { MAX_TAG_LENGTH, normalizeTags, tagKey, withTag, withoutTag } from "../../utils/tags";
import { ICON, barBtn } from "../ui/styles";

interface TagChipsProps {
  tags: string[];
  suggestions?: string[]; // tags of other notes, offered while typing
  onChange: (tags: string[]) => void;
}

/** The tags of a note as small chips, with a box to add more (Enter or a comma adds, Backspace on an empty box removes the last). */
export function TagChips({ tags, suggestions = [], onChange }: TagChipsProps) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);
  // Set when Escape closes the box, so the blur that follows does not add what was typed
  const cancelled = useRef(false);
  const listId = useId();

  const add = (text: string) => {
    const next = withTag(tags, text);
    if (next.length !== tags.length) onChange(next);
  };

  const commit = () => {
    add(draft);
    setDraft("");
  };

  const have = new Set(tags.map(tagKey));
  const offered = normalizeTags(suggestions).filter((t) => !have.has(tagKey(t)));

  return (
    <div className="shrink-0 flex flex-wrap items-center gap-1 pl-4 pr-2 py-0.5 border-b border-app-border">
      <ul aria-label="Tags" className="contents">
        {tags.map((tag) => (
          <li
            key={tag}
            className="h-5 pl-1.5 pr-0.5 inline-flex items-center gap-0.5 rounded bg-app-tertiary text-app-text font-mono text-[0.6875rem]"
          >
            <span className="truncate max-w-48">{tag}</span>
            <button
              onClick={() => onChange(withoutTag(tags, tag))}
              aria-label={`Remove tag ${tag}`}
              title={`Remove tag ${tag}`}
              className="w-5 h-5 -mr-0.5 grid place-items-center rounded-sm text-app-muted transition-[background-color,color] duration-(--motion-ui) ease-(--ease-out) hover:text-app-text hover:bg-app-border focus-visible:text-app-text focus-visible:bg-app-border"
            >
              <X size={ICON.inline - 2} />
            </button>
          </li>
        ))}
      </ul>
      {adding ? (
        <>
          <input
            ref={input}
            autoFocus
            value={draft}
            list={listId}
            maxLength={MAX_TAG_LENGTH}
            aria-label="New tag"
            placeholder="tag"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              // Enter that picks a word in an input method (Thai, Japanese...) is not "add"
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                commit();
              } else if (e.key === "Escape") {
                e.preventDefault();
                cancelled.current = true;
                setDraft("");
                setAdding(false);
              } else if (e.key === "Backspace" && draft === "" && tags.length > 0) {
                onChange(tags.slice(0, -1));
              }
            }}
            onBlur={() => {
              if (!cancelled.current) commit();
              cancelled.current = false;
              setAdding(false);
            }}
            className="h-6 w-28 px-1.5 rounded bg-app-main border border-accent outline-none font-mono text-[0.6875rem] text-app-text"
          />
          <datalist id={listId}>
            {offered.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </>
      ) : (
        <button
          onClick={() => {
            cancelled.current = false;
            setAdding(true);
          }}
          aria-label="Add tag"
          title="Add tag"
          className={`${barBtn()} font-mono text-[0.6875rem]`}
        >
          <Plus size={ICON.inline} />
          {tags.length === 0 && "tag"}
        </button>
      )}
    </div>
  );
}
