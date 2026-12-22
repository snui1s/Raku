import { useRef, useState, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import {
  Plus,
  Pencil,
  Trash2,
  Pin,
  ChevronRight,
  FolderPlus,
  FolderInput,
  MoreHorizontal,
  Search,
  PanelLeftClose,
  FilePlus2,
  Columns2,
  FileText,
} from "lucide-react";
import { Note, Folder } from "../hooks/useNotes";
import { shortcut } from "../utils/platform";
import { ContextMenu } from "./ContextMenu";
import { ConfirmDialog } from "./ConfirmDialog";
import { folderMenuItems } from "../utils/contextMenuItems";
import { ICON, barBtn, menuItem as sharedMenuItem, menuPanel } from "./ui/styles";

interface SidebarProps {
  notes: Note[];
  folders: Folder[];
  activeNoteId: string | null;
  renamingNoteId: string | null;
  renameValue: string;
  setSidebarOpen: (open: boolean) => void;
  createNote: (folderId?: string | null) => void;
  handleSelectNote: (id: string) => void;
  setRenameValue: (value: string) => void;
  setRenamingNoteId: (id: string | null) => void;
  renameNote: (id: string, value: string) => void;
  deleteNote: (id: string) => void;
  togglePinNote: (id: string) => void;
  moveNote: (id: string, folderId: string | null) => void;
  createFolder: (name: string) => void;
  renameFolder: (id: string, name: string) => void;
  deleteFolder: (id: string) => void;
  onOpenPalette: () => void;
  // Open a note in the other pane (Alt+click). Left out where there is no second pane.
  onOpenBeside?: (id: string) => void;
}

// Reuse the locale formatters across notes and drag renders instead of initializing ICU for every label.
const noteDateFormatter = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const noteTimeFormatter = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

const formatNoteDate = (ts: number) => {
  const d = new Date(ts);
  const days = Math.floor((Date.now() - ts) / 86400000);
  if (days <= 0 && new Date().getDate() === d.getDate())
    return `Today ${noteTimeFormatter.format(d)}`;
  if (days <= 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return noteDateFormatter.format(d);
};

const smallBtn = barBtn();

type NoteSection = "pinned" | "list";

// Room the note menu needs to the right of the pointer so it is not cut off (its widest row plus padding)
const NOTE_MENU_ROOM = 200;

const menuItem = `${sharedMenuItem()} text-xs! px-2!`;

const sectionLabel =
  "px-3 pt-3 pb-1 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-app-muted";

export function Sidebar({
  notes,
  folders,
  activeNoteId,
  renamingNoteId,
  renameValue,
  setSidebarOpen,
  createNote,
  handleSelectNote,
  setRenameValue,
  setRenamingNoteId,
  renameNote,
  deleteNote,
  togglePinNote,
  moveNote,
  createFolder,
  renameFolder,
  deleteFolder,
  onOpenPalette,
  onOpenBeside,
}: SidebarProps) {
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>(
    () => {
      try {
        return JSON.parse(localStorage.getItem("raku-open-folders") || "{}");
      } catch {
        return {};
      }
    },
  );
  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [folderRename, setFolderRename] = useState("");
  // The "…" menu of a note: which note it belongs to, and whether it shows the actions or the folders to move to
  const [noteMenu, setNoteMenu] = useState<{
    id: string;
    section: NoteSection;
    view: "actions" | "move";
    // where the "…" button is (the menu hangs from its right edge), or where the pointer was (from its left edge)
    anchor: { top: number; bottom: number; right?: number; left?: number };
  } | null>(null);
  // The menu is drawn on top of everything (a folder hides what spills out of it). It opens upward when there is no room below.
  const [flipUp, setFlipUp] = useState(false);
  // Right-click on a folder: where the pointer was, and which folder
  const [folderMenu, setFolderMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  // "Delete folder" in that menu asks first, like the trash button does with its second click
  const [folderToDelete, setFolderToDelete] = useState<Folder | null>(null);
  const [pendingDeleteFolder, setPendingDeleteFolder] = useState<string | null>(
    null,
  );
  const menuRef = useRef<HTMLDivElement>(null);

  // ---- Pointer-based drag & drop (works regardless of the webview's HTML5 DnD support) ----
  const [drag, setDrag] = useState<{
    id: string;
    title: string;
    x: number;
    y: number;
  } | null>(null);
  const [overTarget, setOverTarget] = useState<string | null>(null);
  const dragRef = useRef<{
    id: string;
    sx: number;
    sy: number;
    active: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const hoverTimerRef = useRef<number | null>(null);
  const openFoldersRef = useRef(openFolders);
  openFoldersRef.current = openFolders;

  const findTarget = (x: number, y: number): string | null => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    return el?.closest<HTMLElement>("[data-drop]")?.dataset.drop ?? null;
  };

  const startPointerDrag = (e: React.PointerEvent, note: Note) => {
    if (e.button !== 0 || renamingNoteId === note.id) return;
    dragRef.current = {
      id: note.id,
      sx: e.clientX,
      sy: e.clientY,
      active: false,
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("raku-dragging");
      if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
      dragRef.current = null;
      setDrag(null);
      setOverTarget(null);
    };

    const onMove = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      if (!d.active) {
        if (Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < 6) return;
        d.active = true;
        document.body.classList.add("raku-dragging");
      }
      setDrag({
        id: d.id,
        title: note.title || "Untitled",
        x: ev.clientX,
        y: ev.clientY,
      });
      const target = findTarget(ev.clientX, ev.clientY);
      setOverTarget((prev) => {
        if (prev !== target) {
          if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
          hoverTimerRef.current = null;
          // Hovering a collapsed folder for a moment expands it
          if (
            target &&
            target !== "inbox" &&
            openFoldersRef.current[target] === false
          ) {
            hoverTimerRef.current = window.setTimeout(
              () => setOpenFolders((o) => ({ ...o, [target]: true })),
              600,
            );
          }
        }
        return target;
      });
    };

    const onUp = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (d?.active) {
        suppressClickRef.current = true;
        window.setTimeout(() => (suppressClickRef.current = false), 0);
        const target = findTarget(ev.clientX, ev.clientY);
        if (target) {
          const current = notes.find((n) => n.id === d.id);
          const next = target === "inbox" ? null : target;
          if ((current?.folderId ?? null) !== next) moveNote(d.id, next);
        }
      }
      cleanup();
    };

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") cleanup();
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("keydown", onKey);
  };

  useEffect(() => {
    try {
      localStorage.setItem("raku-open-folders", JSON.stringify(openFolders));
    } catch {
      // ignore
    }
  }, [openFolders]);

  useEffect(() => {
    if (!noteMenu) return;
    const close = (e: MouseEvent) => {
      const target = e.target as Element;
      // a press on any "…" button is handled by the button itself (it toggles its own menu)
      if (menuRef.current?.contains(target) || target.closest?.("[data-note-menu-button]")) return;
      setNoteMenu(null);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [noteMenu]);

  // Put the focus on the first item whenever the menu opens or changes what it shows
  const menuView = noteMenu ? `${noteMenu.section}:${noteMenu.id}/${noteMenu.view}` : null;
  useEffect(() => {
    if (menuView) menuRef.current?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus();
  }, [menuView]);

  useLayoutEffect(() => {
    if (!menuView || !menuRef.current) return;
    setFlipUp(menuRef.current.getBoundingClientRect().bottom > window.innerHeight - 8);
    // the anchor too: a second right-click on the same note puts the menu somewhere else
  }, [menuView, noteMenu?.anchor]);

  // The menu does not move with the list, so a scroll or a resize closes it
  useEffect(() => {
    if (!noteMenu) return;
    const close = () => setNoteMenu(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [noteMenu]);

  const closeNoteMenu = (focusButton = false) => {
    const key = noteMenu ? `${noteMenu.section}:${noteMenu.id}` : null;
    setNoteMenu(null);
    if (focusButton && key) {
      document.querySelector<HTMLElement>(`[data-note-menu-button="${CSS.escape(key)}"]`)?.focus();
    }
  };

  const onMenuKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeNoteMenu(true);
      return;
    }
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    if (items.length === 0) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    let next: number;
    if (e.key === "ArrowDown") next = (at + 1) % items.length;
    else if (e.key === "ArrowUp") next = (at - 1 + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    else return;
    e.preventDefault();
    items[next].focus();
  };

  const byRecent = (a: Note, b: Note) => b.updatedAt - a.updatedAt;
  const pinnedNotes = notes.filter((n) => n.isPinned).sort(byRecent);
  const inboxNotes = notes.filter((n) => !n.folderId).sort(byRecent);
  const isOpen = (id: string) => openFolders[id] !== false;

  const submitFolder = () => {
    if (newFolderName.trim()) createFolder(newFolderName.trim());
    setNewFolderName("");
    setAddingFolder(false);
  };

  const moveTargets: { id: string | null; name: string; color: string }[] = [
    { id: null, name: "Inbox", color: "var(--raku-text-muted)" },
    ...folders.map((f) => ({
      id: f.id as string | null,
      name: f.name,
      color: f.color,
    })),
  ];

  // Drop-zone styling: every valid target gets a faint dashed outline while dragging,
  // the hovered one fills with the accent. The note's own container is not a target.
  const dragNote = drag ? notes.find((n) => n.id === drag.id) : undefined;
  const dragHome = dragNote?.folderId ?? "inbox";
  const zoneClass = (id: string) => {
    if (!drag || id === dragHome) return "";
    return overTarget === id
      ? "bg-accent-muted outline outline-[1.5px] outline-accent"
      : "outline outline-1 outline-dashed outline-app-border";
  };

  // A pinned note is listed twice (under Pinned, and where it lives), so a menu belongs to one of the two rows
  const renderNoteItem = (note: Note, section: NoteSection) => {
    // While dragging, the open note drops its highlight so only the drop zones stand out
    const active = note.id === activeNoteId && !drag;
    const isDragged = drag?.id === note.id;
    const menuOpen = noteMenu?.id === note.id && noteMenu.section === section;
    return (
      <div
        key={note.id}
        className="group relative flex items-center gap-0.5"
        // Right-click opens the same menu as the "…" button, at the pointer. The rename box keeps the text menu.
        onContextMenu={(e) => {
          if ((e.target as Element).closest("input")) return;
          e.preventDefault();
          setFlipUp(false);
          setNoteMenu({
            id: note.id,
            section,
            view: "actions",
            anchor: { top: e.clientY, bottom: e.clientY, left: Math.min(e.clientX, window.innerWidth - NOTE_MENU_ROOM) },
          });
        }}
      >
        <button
          onPointerDown={(e) => startPointerDrag(e, note)}
          onClick={(e) => {
            if (suppressClickRef.current) return;
            if (e.altKey && onOpenBeside) onOpenBeside(note.id);
            else handleSelectNote(note.id);
          }}
          className={`flex-1 min-w-0 text-left pl-3 pr-2 h-(--row) rounded text-(length:--fs) flex items-center gap-1.5 ${
            isDragged
              ? "opacity-40 outline outline-1 outline-dashed outline-app-border "
              : ""
          }${
            active
              ? "bg-accent/15 text-app-text font-medium"
              : "text-app-text hover:bg-app-tertiary"
          }`}
        >
          {note.isPinned && (
            <Pin size={ICON.inline} className="text-accent shrink-0 fill-accent" />
          )}
          {renamingNoteId === note.id ? (
            <input
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={() => {
                if (renameValue.trim()) renameNote(note.id, renameValue.trim());
                setRenamingNoteId(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (renameValue.trim())
                    renameNote(note.id, renameValue.trim());
                  setRenamingNoteId(null);
                } else if (e.key === "Escape") {
                  setRenamingNoteId(null);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              autoFocus
              className="w-full bg-transparent border-b outline-none border-accent text-app-text"
            />
          ) : (
            <>
              <span className="min-w-0 flex-1 truncate">{note.title || "Untitled"}</span>
              <span className="shrink-0 font-mono text-[0.65625rem] font-normal text-app-muted group-hover:opacity-0 group-focus-within:opacity-0">
                {formatNoteDate(note.updatedAt)}
              </span>
            </>
          )}
        </button>

        <button
          data-note-menu-button={`${section}:${note.id}`}
          onClick={(e) => {
            if (menuOpen) return setNoteMenu(null);
            const r = e.currentTarget.getBoundingClientRect();
            setFlipUp(false);
            setNoteMenu({ id: note.id, section, view: "actions", anchor: { top: r.top, bottom: r.bottom, right: r.right } });
          }}
          aria-label="Note actions"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          title="Note actions"
          className={`${smallBtn} absolute right-1 bg-app-sidebar opacity-0 group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 in-[.raku-dragging]:hidden`}
        >
          <MoreHorizontal size={ICON.small} />
        </button>

        {menuOpen &&
          createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Actions for ${note.title || "Untitled"}`}
            onKeyDown={onMenuKeyDown}
            style={{
              position: "fixed",
              ...(noteMenu.anchor.left !== undefined
                ? { left: noteMenu.anchor.left }
                : { right: window.innerWidth - (noteMenu.anchor.right ?? 0) }),
              ...(flipUp
                ? { bottom: window.innerHeight - noteMenu.anchor.top + 4 }
                : { top: noteMenu.anchor.bottom + 4 }),
            }}
            className={`${menuPanel} min-w-[10.625rem] p-1.5 text-xs ${noteMenu.anchor.left !== undefined ? (flipUp ? "origin-bottom-left" : "origin-top-left") : flipUp ? "origin-bottom-right" : "origin-top-right"}`}
          >
            {noteMenu.view === "actions" ? (
              <>
                {onOpenBeside && (
                  <button
                    role="menuitem"
                    onClick={() => {
                      onOpenBeside(note.id);
                      closeNoteMenu();
                    }}
                    className={menuItem}
                  >
                    <Columns2 size={ICON.small} />
                    Open in the other pane
                  </button>
                )}
                <button
                  role="menuitem"
                  onClick={() => {
                    togglePinNote(note.id);
                    closeNoteMenu();
                  }}
                  className={menuItem}
                >
                  <Pin size={ICON.small} className={note.isPinned ? "fill-accent text-accent" : ""} />
                  {note.isPinned ? "Unpin" : "Pin to top"}
                </button>
                <button
                  role="menuitem"
                  onClick={() => setNoteMenu({ ...noteMenu, view: "move" })}
                  className={menuItem}
                >
                  <FolderInput size={ICON.small} />
                  Move to folder
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setRenameValue(note.title || "");
                    setRenamingNoteId(note.id);
                    closeNoteMenu();
                  }}
                  className={menuItem}
                >
                  <Pencil size={ICON.small} />
                  Rename
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    deleteNote(note.id);
                    closeNoteMenu();
                  }}
                  className={`${menuItem} text-danger!`}
                >
                  <Trash2 size={ICON.small} />
                  Delete
                </button>
              </>
            ) : (
              <>
                <div className="px-2 py-1 text-[0.625rem] font-bold uppercase tracking-wider text-app-muted">
                  Move to
                </div>
                {moveTargets.map((f) => {
                  const here = (note.folderId ?? null) === f.id;
                  return (
                    <button
                      key={f.id ?? "inbox"}
                      role="menuitemradio"
                      aria-checked={here}
                      onClick={() => {
                        moveNote(note.id, f.id);
                        closeNoteMenu();
                      }}
                      className={`${menuItem} ${here ? "text-accent font-semibold" : ""}`}
                    >
                      <span className="w-2 h-2 rounded-[3px] shrink-0" style={{ background: f.color }} />
                      <span className="truncate">{f.name}</span>
                    </button>
                  );
                })}
              </>
            )}
          </div>,
          document.body
        )}
      </div>
    );
  };

  return (
    <aside className="w-full shrink-0 min-h-0 flex flex-col border-r bg-app-sidebar border-app-border" aria-label="Notes">
      {/* Header */}
      <div className="h-8 shrink-0 pl-5 pr-1.5 flex items-center gap-0.5">
        <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-app-muted">Notes</span>
        <span className="flex-1" />
        <button onClick={() => createNote(null)} className={smallBtn} title="New note" aria-label="New note">
          <Plus size={ICON.small} />
        </button>
        <button
          onClick={() => setAddingFolder(true)}
          className={smallBtn}
          title="New folder"
          aria-label="New folder"
        >
          <FolderPlus size={ICON.small} />
        </button>
        <button onClick={() => setSidebarOpen(false)} className={smallBtn} title="Hide sidebar" aria-label="Hide sidebar">
          <PanelLeftClose size={ICON.small} />
        </button>
      </div>
      <button
        onClick={onOpenPalette}
        className="mx-2 mb-1.5 flex items-center gap-2 px-[calc(0.75rem-1px)] h-7 rounded border border-app-border bg-app-main text-app-muted text-xs transition-[border-color] duration-(--motion-ui) ease-(--ease-out) hover:border-app-muted focus-visible:border-app-muted"
      >
        <Search size={ICON.inline} />
        Search or jump to
        <kbd className="ml-auto text-[0.625rem] font-mono px-1 rounded border border-app-border">{shortcut("Mod+K")}</kbd>
      </button>

      {/* List */}
      <div
        className={`flex-1 overflow-y-auto px-2 pb-3 space-y-0.5 ${
          drag ? "[&_button]:pointer-events-none" : ""
        }`}
      >
        {pinnedNotes.length > 0 && (
          <section>
            <div className={sectionLabel}>Pinned</div>
            <div className="space-y-0.5">{pinnedNotes.map((n) => renderNoteItem(n, "pinned"))}</div>
          </section>
        )}

        <section>
          <div className={sectionLabel}>Folders</div>

          {addingFolder && (
            <input
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onBlur={submitFolder}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitFolder();
                if (e.key === "Escape") {
                  setNewFolderName("");
                  setAddingFolder(false);
                }
              }}
              placeholder="Folder name"
              className="w-full mb-1 px-2.5 h-7 rounded text-[0.8125rem] bg-app-main text-app-text border border-accent outline-none"
            />
          )}

          {folders.length === 0 && !addingFolder && (
            <p className="px-3 py-1 text-xs text-app-muted">
              No folders yet. Use the folder button to create one.
            </p>
          )}

          {folders.map((folder) => {
            const items = notes
              .filter((n) => n.folderId === folder.id)
              .sort(byRecent);
            const open = isOpen(folder.id);
            const confirming = pendingDeleteFolder === folder.id;
            return (
              <div
                key={folder.id}
                data-drop={folder.id}
                className={`mb-0.5 rounded transition-[background-color,outline-color] duration-(--motion-ui) ease-(--ease-out) ${zoneClass(folder.id)}`}
              >
                <div
                  className="group relative flex items-center"
                  onContextMenu={(e) => {
                    // the rename box keeps the text menu
                    if ((e.target as Element).closest("input")) return;
                    e.preventDefault();
                    setFolderMenu({ id: folder.id, x: e.clientX, y: e.clientY });
                  }}
                >
                  <button
                    onClick={() =>
                      setOpenFolders((p) => ({ ...p, [folder.id]: !open }))
                    }
                    className="flex-1 min-w-0 flex items-center gap-2 px-3 h-(--row) rounded text-(length:--fs) font-semibold text-app-text hover:bg-app-tertiary"
                    aria-expanded={open}
                  >
                    <ChevronRight
                      size={ICON.small}
                      className={`text-app-muted transition-[rotate] duration-(--motion-ui) ease-(--ease-in-out) ${
                        open ? "rotate-90" : ""
                      }`}
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                      style={{ background: folder.color }}
                    />
                    {renamingFolderId === folder.id ? (
                      <input
                        autoFocus
                        value={folderRename}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setFolderRename(e.target.value)}
                        onBlur={() => {
                          renameFolder(folder.id, folderRename);
                          setRenamingFolderId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            renameFolder(folder.id, folderRename);
                            setRenamingFolderId(null);
                          } else if (e.key === "Escape") {
                            setRenamingFolderId(null);
                          }
                        }}
                        className="w-full bg-transparent border-b outline-none border-accent"
                      />
                    ) : (
                      <span className="truncate flex-1 text-left">
                        {folder.name}
                      </span>
                    )}
                    <span className="text-[0.6875rem] font-mono text-app-muted group-hover:opacity-0 group-focus-within:opacity-0">
                      {items.length}
                    </span>
                  </button>
                  <div className="absolute right-1 flex items-center gap-0.5 bg-app-sidebar opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 in-[.raku-dragging]:hidden">
                    <button
                      onClick={() => createNote(folder.id)}
                      className={smallBtn}
                      title="New note in folder"
                    >
                      <FilePlus2 size={ICON.small} />
                    </button>
                    <button
                      onClick={() => {
                        setFolderRename(folder.name);
                        setRenamingFolderId(folder.id);
                      }}
                      className={smallBtn}
                      title="Rename folder"
                    >
                      <Pencil size={ICON.small} />
                    </button>
                    <button
                      onClick={() => {
                        if (confirming) {
                          deleteFolder(folder.id);
                          setPendingDeleteFolder(null);
                        } else {
                          setPendingDeleteFolder(folder.id);
                          setTimeout(
                            () =>
                              setPendingDeleteFolder((c) =>
                                c === folder.id ? null : c,
                              ),
                            2500,
                          );
                        }
                      }}
                      className={`${smallBtn} ${
                        confirming ? "text-danger! px-1.5!" : "hover:text-danger! focus-visible:text-danger!"
                      }`}
                      title={
                        confirming
                          ? "Click again to delete (notes move to Inbox)"
                          : "Delete folder (notes move to Inbox)"
                      }
                    >
                      <Trash2 size={ICON.small} />
                      {/* the state is said in words too, not only by the colour */}
                      {confirming && <span className="text-[0.6875rem]">Delete?</span>}
                    </button>
                  </div>
                </div>
                <div
                  className="grid transition-[grid-template-rows] duration-(--motion-enter) ease-(--ease-out)"
                  style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
                >
                  <div className="overflow-hidden pl-3">
                    {items.length === 0 ? (
                      <p className="px-3 py-1.5 text-xs text-app-muted">
                        Empty folder
                      </p>
                    ) : (
                      <div className="space-y-0.5">
                        {items.map((n) => renderNoteItem(n, "list"))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        {(inboxNotes.length > 0 || drag) && (
          <section
            data-drop="inbox"
            className={`rounded transition-[background-color,outline-color] duration-(--motion-ui) ease-(--ease-out) ${zoneClass("inbox")}`}
          >
            <div className={sectionLabel}>Inbox</div>
            <div className="space-y-0.5 min-h-8">
              {inboxNotes.map((n) => renderNoteItem(n, "list"))}
              {drag && inboxNotes.length === 0 && (
                <p className="px-3 py-1.5 text-xs text-app-muted">
                  Drop here to remove from folder
                </p>
              )}
            </div>
          </section>
        )}
      </div>

      {drag && (
        <div
          className="fixed z-[300] pointer-events-none flex items-center gap-2 pl-2.5 pr-3.5 py-2 rounded-2xl text-sm font-medium bg-app-main/90 backdrop-blur-md text-app-text border border-accent/60 shadow-float max-w-64 raku-fade"
          style={{
            left: drag.x + 16,
            top: drag.y + 12,
            transform: "rotate(-2deg)",
          }}
        >
          <FileText size={ICON.small} className="text-accent shrink-0" />
          <span className="truncate">{drag.title}</span>
        </div>
      )}
      {folderMenu &&
        (() => {
          const folder = folders.find((f) => f.id === folderMenu.id);
          if (!folder) return null;
          return (
            <ContextMenu
              x={folderMenu.x}
              y={folderMenu.y}
              label={`Actions for ${folder.name}`}
              onClose={() => setFolderMenu(null)}
              items={folderMenuItems({
                newNote: () => createNote(folder.id),
                rename: () => {
                  setFolderRename(folder.name);
                  setRenamingFolderId(folder.id);
                },
                remove: () => setFolderToDelete(folder),
              })}
            />
          );
        })()}
      {createPortal(
        <ConfirmDialog
          open={folderToDelete !== null}
          title="Delete this folder?"
          message={`"${folderToDelete?.name ?? ""}" is deleted. Its notes move to Inbox.`}
          confirmLabel="Delete folder"
          onConfirm={() => {
            if (folderToDelete) deleteFolder(folderToDelete.id);
            setFolderToDelete(null);
          }}
          onCancel={() => setFolderToDelete(null)}
        />,
        document.body,
      )}
    </aside>
  );
}
