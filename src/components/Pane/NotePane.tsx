import { useEffect, useRef, type CSSProperties } from "react";
import { EditorContent, type Editor } from "@tiptap/react";
import type { Note } from "../../hooks/useNotes";
import { useNoteEditor } from "../../hooks/useNoteEditor";
import { PAPER_WIDTHS, type Settings } from "../../utils/settings";
import { PaneHeader } from "../Shell/PaneHeader";
import { FindBar } from "../Editor/FindBar";
import { TagChips } from "./TagChips";

// What the App needs to know about the editor of a pane: the toolbar, the export menu and the status bar
// work on the focused one, and Save flushes it.
export interface PaneState {
  editor: Editor | null;
  dirty: boolean;
  flush: () => Promise<boolean>;
}

interface NotePaneProps {
  index: 0 | 1;
  note: Note | null; // null: nothing to show in this pane
  focused: boolean; // this pane has the caret
  showFocus: boolean; // mark the focused pane (only when two panes are on screen)
  zen: boolean;
  folderName: string;
  pinned: boolean;
  settings: Settings;
  updateNote: (id: string, content: string) => Promise<boolean>;
  zoomBy: (delta: number) => void;
  onFocus: () => void;
  onTogglePin: () => void;
  onNewNote: () => void;
  onTags: (tags: string[]) => void; // the note's tags were changed
  tagSuggestions?: string[]; // tags of all notes, offered while typing a tag
  onState: (index: 0 | 1, state: PaneState | null) => void;
  findOpen?: boolean; // show the search box of this pane (Ctrl+F)
  onCloseFind?: () => void;
  style?: CSSProperties;
}

/** One note in its own editor, with its own autosave. */
export function NotePane({
  index,
  note,
  focused,
  showFocus,
  zen,
  folderName,
  pinned,
  settings,
  updateNote,
  zoomBy,
  onFocus,
  onTogglePin,
  onNewNote,
  onTags,
  tagSuggestions,
  onState,
  findOpen = false,
  onCloseFind,
  style,
}: NotePaneProps) {
  const { editor, dirty, flush } = useNoteEditor(note, {
    updateNote,
    delay: settings.autosaveDelay,
    spellcheck: settings.spellcheck,
    autofocus: index === 0,
  });

  useEffect(() => {
    onState(index, { editor, dirty, flush });
  }, [index, editor, dirty, flush, onState]);
  useEffect(() => () => onState(index, null), [index, onState]);

  // Ctrl + scroll over the note zooms it (needs a non-passive listener to stop page zoom)
  const main = useRef<HTMLElement>(null);
  const hasNote = note !== null;
  useEffect(() => {
    const el = main.current;
    if (!el) return;
    let acc = 0;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      acc += -e.deltaY * 0.05; // one mouse notch = 5%, trackpad pinch accumulates
      const whole = Math.trunc(acc);
      if (whole !== 0) {
        zoomBy(whole);
        acc -= whole;
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomBy, hasNote]);

  const edited =
    note && settings.showNoteInfo
      ? new Date(note.updatedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
      : undefined;

  const width = PAPER_WIDTHS[settings.paperWidth];

  return (
    <section
      aria-label={note ? `Note: ${note.title || "Untitled"}` : "Empty pane"}
      data-pane={index}
      className="relative flex flex-col min-w-0 min-h-0 overflow-hidden"
      style={style}
      // Clicking or tabbing into a pane makes it the focused one
      onMouseDownCapture={onFocus}
      onFocusCapture={onFocus}
    >
      {note ? (
        <>
          {!zen && (
            <PaneHeader
              folder={folderName}
              title={note.title}
              edited={edited}
              pinned={pinned}
              onTogglePin={onTogglePin}
              focused={showFocus && focused}
            />
          )}
          {!zen && <TagChips tags={note.tags} suggestions={tagSuggestions} onChange={onTags} />}
          {findOpen && <FindBar editor={editor} onClose={() => onCloseFind?.()} />}
          <main
            ref={main}
            className="flex-1 overflow-y-auto pl-1 pr-6 pb-16 cursor-text"
            onClick={() => {
              // Focus editor when clicking on the main area
              editor?.chain().focus().run();
            }}
          >
            <div
              data-gutter={zen ? "off" : settings.gutter}
              style={{
                ["--zoom" as string]: settings.paperZoom / 100,
                ["--raku-line-height" as string]: settings.lineHeight,
                maxWidth: width === null ? "none" : `min(100%, ${width * (settings.paperZoom / 100)}px)`,
              }}
              className={`w-full ${zen ? "mt-16" : ""}`}
            >
              <div className="pl-1 pr-2 sm:pr-8 pt-8 pb-14">
                <EditorContent editor={editor} />
              </div>
            </div>
          </main>
        </>
      ) : (
        <div className="flex-1 grid place-items-center text-center">
          <div>
            <p className="text-sm text-app-muted mb-3">No note is open</p>
            <button
              onClick={onNewNote}
              className="px-3 h-8 rounded-md bg-accent text-white text-sm font-medium cursor-pointer hover:bg-accent-hover transition-colors"
            >
              New note
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
