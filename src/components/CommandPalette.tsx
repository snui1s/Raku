import { useEffect, useMemo, useRef, useState } from "react";
import {
  FileText,
  Plus,
  FolderPlus,
  Moon,
  Maximize2,
  Download,
  ChevronRight,
} from "lucide-react";
import type { ReactNode } from "react";
import { Note, Folder } from "../hooks/useNotes";
import { indexNotes, searchNotes } from "../utils/noteSearch";
import { shortcut } from "../utils/platform";

// A command that only shows when the query starts with ">" (Ctrl+K, then >)
export interface PaletteCommand {
  key: string;
  label: string;
  hint?: string;
  icon?: ReactNode;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  notes: Note[];
  folders: Folder[];
  onSelectNote: (id: string) => void;
  onNewNote: () => void;
  onNewFolder: () => void;
  onToggleTheme: () => void;
  onZen: () => void;
  onExport: () => void;
  commands?: PaletteCommand[];
}

interface Item {
  key: string;
  label: string;
  snippet?: string | null;
  hint: string;
  icon: ReactNode;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  notes,
  folders,
  onSelectNote,
  onNewNote,
  onNewFolder,
  onToggleTheme,
  onZen,
  onExport,
  commands = [],
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  // Parsed once per change of the notes, not on every keystroke, and only while the palette is open:
  // the notes list changes on every autosave and this component stays mounted.
  const noteIndex = useMemo(() => (open ? indexNotes(notes) : []), [open, notes]);

  const items = useMemo<Item[]>(() => {
    // A leading ">" means commands only; the rest is what to look for among them
    const commandMode = query.startsWith(">");
    const q = (commandMode ? query.slice(1) : query).trim().toLowerCase();
    const folderName = (id?: string | null) =>
      folders.find((f) => f.id === id)?.name ?? "Inbox";

    const noteItems: Item[] = commandMode ? [] : searchNotes(noteIndex, query, 8).map(({ note: n, snippet }) => ({
      key: n.id,
      label: n.title || "Untitled",
      snippet,
      hint: folderName(n.folderId),
      icon: <FileText size={16} />,
      run: () => onSelectNote(n.id),
    }));

    const actions: Item[] = [
      {
        key: "a-note",
        label: "New note",
        hint: "",
        icon: <Plus size={16} />,
        run: onNewNote,
      },
      {
        key: "a-folder",
        label: "New folder",
        hint: "",
        icon: <FolderPlus size={16} />,
        run: onNewFolder,
      },
      {
        key: "a-theme",
        label: "Toggle light / dark",
        hint: "",
        icon: <Moon size={16} />,
        run: onToggleTheme,
      },
      {
        key: "a-zen",
        label: "Zen mode",
        hint: shortcut("Mod+Shift+Z"),
        icon: <Maximize2 size={16} />,
        run: onZen,
      },
      {
        key: "a-export",
        label: "Export or back up",
        hint: "in Settings",
        icon: <Download size={16} />,
        run: onExport,
      },
    ];
    const extra: Item[] = commandMode
      ? commands.map((c) => ({ key: c.key, label: c.label, hint: c.hint ?? "", icon: c.icon ?? <ChevronRight size={16} />, run: c.run }))
      : [];
    const actionsShown = [...actions, ...extra].filter((a) => !q || a.label.toLowerCase().includes(q));

    return [...noteItems, ...actionsShown];
  }, [
    query,
    noteIndex,
    folders,
    onSelectNote,
    onNewNote,
    onNewFolder,
    onToggleTheme,
    onZen,
    onExport,
    commands,
  ]);

  useEffect(() => {
    setIndex((i) => Math.min(i, Math.max(0, items.length - 1)));
  }, [items.length]);

  if (!open) return null;

  const runItem = (item: Item | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  return (
    <div
      // No entrance animation: it is opened from the keyboard many times a day
      className="fixed inset-0 z-200 flex justify-center pt-[14vh] bg-app-main/50 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Command palette"
        className="w-[min(35rem,calc(100%-2rem))] self-start rounded-2xl border border-app-border bg-app-dropdown backdrop-blur-xl shadow-float overflow-hidden"
      >
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
            else if (e.key === "ArrowDown") {
              e.preventDefault();
              setIndex((i) => Math.min(i + 1, items.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setIndex((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter") runItem(items[index]);
          }}
          placeholder="Search notes, or type > for commands"
          aria-label="Search notes or run a command"
          className="w-full px-5 py-4 bg-transparent text-app-text text-base outline-none border-b border-app-border placeholder:text-app-muted"
        />
        <ul className="max-h-85 overflow-y-auto p-2">
          {items.length === 0 && (
            <li className="px-3 py-3 text-sm text-app-muted">No results</li>
          )}
          {items.map((item, i) => (
            <li key={item.key}>
              <button
                onClick={() => runItem(item)}
                onMouseMove={() => setIndex(i)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-left transition-colors ${
                  i === index
                    ? "bg-accent-muted text-app-text"
                    : "text-app-muted"
                }`}
              >
                <span className={i === index ? "text-accent" : ""}>
                  {item.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{item.label}</span>
                  {item.snippet && (
                    <span className="block truncate text-xs text-app-muted">{item.snippet}</span>
                  )}
                </span>
                <span className="ml-auto shrink-0 text-[0.6875rem] font-mono text-app-muted">
                  {item.hint}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
