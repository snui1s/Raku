import { EditorContent } from "@tiptap/react";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useNotes } from "./hooks/useNotes";
import "./index.css";

// Components
import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { EditorToolbar } from "./components/Editor/EditorToolbar";
import { TabBar, type TabInfo } from "./components/Shell/TabBar";
import { Rail } from "./components/Shell/Rail";
import { PaneHeader } from "./components/Shell/PaneHeader";
import { StatusBar } from "./components/Shell/StatusBar";
import { UpdateModal } from "./components/UpdateModal";
import { CommandPalette } from "./components/CommandPalette";
import { ExportMenu } from "./components/ExportMenu";
import { SettingsMenu } from "./components/SettingsMenu";
import { useSettings } from "./hooks/useSettings";
import { PAPER_WIDTHS, ZOOM_STEP } from "./utils/settings";

// Hooks
import { useAppUpdate } from "./hooks/useAppUpdate";
import { flushAllEditors, useNoteEditor } from "./hooks/useNoteEditor";
import { useWorkspace } from "./hooks/useWorkspace";
import { orderedTabs } from "./utils/workspace";

function App() {
  // Theme state
  const [isDark, setIsDark] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [currentTheme, setCurrentTheme] = useState<string>(() => {
    return localStorage.getItem("raku-theme") || "classic";
  });

  // Zen Focus Mode state
  const [zenMode, setZenMode] = useState(false);

  // Export Modal state
  const [isExportOpen, setIsExportOpen] = useState(false);

  // Keyboard shortcut Ctrl+Shift+Z or Esc to toggle/exit Zen mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        setZenMode((prev) => !prev);
      } else if (e.key === "Escape" && zenMode) {
        setZenMode(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [zenMode]);

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [isDark]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", currentTheme);
    localStorage.setItem("raku-theme", currentTheme);
  }, [currentTheme]);

  // Rename modal state
  const [renamingNoteId, setRenamingNoteId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  // Auto-Update state
  const { updateAvailable, isUpdating, setUpdateAvailable } = useAppUpdate();

  // Notes management
  const {
    notes,
    folders,
    activeNoteId,
    isLoaded,
    loadError,
    saveError,
    clearSaveError,
    createNote,
    updateNote,
    deleteNote,
    selectNote,
    renameNote,
    togglePinNote,
    createFolder,
    renameFolder,
    deleteFolder,
    moveNote,
  } = useNotes();

  // Settings + paper zoom
  const { settings, update, zoomBy, resetZoom, reset } = useSettings();

  // Open tabs. useWorkspace keeps them in step with the note useNotes considers active.
  const noteIds = useMemo(() => notes.map((n) => n.id), [notes]);
  const { workspace, dispatch, focusedId } = useWorkspace({ noteIds, activeNoteId, selectNote, isLoaded });
  const shownNote = notes.find((n) => n.id === focusedId) ?? null;

  // One editor for the focused note. It loads the note, autosaves and flushes by itself.
  const { editor, dirty, flush } = useNoteEditor(shownNote, {
    updateNote,
    delay: settings.autosaveDelay,
    spellcheck: settings.spellcheck,
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [zoomHint, setZoomHint] = useState<number | null>(null);
  const zoomHintTimer = useRef<number | null>(null);
  const mainRef = useRef<HTMLElement>(null);

  const showZoomHint = useCallback((value: number) => {
    setZoomHint(value);
    if (zoomHintTimer.current) window.clearTimeout(zoomHintTimer.current);
    zoomHintTimer.current = window.setTimeout(() => setZoomHint(null), 1200);
  }, []);

  // Show the zoom percentage whenever it changes (wheel, shortcuts or the slider)
  const lastZoom = useRef(settings.paperZoom);
  useEffect(() => {
    if (lastZoom.current !== settings.paperZoom) {
      lastZoom.current = settings.paperZoom;
      showZoomHint(settings.paperZoom);
    }
  }, [settings.paperZoom, showZoomHint]);

  // Ctrl + scroll over the paper zooms it (needs a non-passive listener to stop page zoom)
  useEffect(() => {
    const el = mainRef.current;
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
  }, [zoomBy, isLoaded, shownNote !== null]);

  // Ctrl + / Ctrl - / Ctrl 0
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      if (e.key === "=" || e.key === "+") {
        e.preventDefault();
        zoomBy(ZOOM_STEP);
      } else if (e.key === "-") {
        e.preventDefault();
        zoomBy(-ZOOM_STEP);
      } else if (e.key === "0") {
        e.preventDefault();
        resetZoom();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomBy, resetZoom]);

  // Command palette (Ctrl+K)
  const [paletteOpen, setPaletteOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const folderNameOf = (id?: string | null) =>
    folders.find((f) => f.id === id)?.name ?? "Inbox";

  // Manual save (button and Ctrl+S): skips the autosave wait and shows a check for a moment
  const [justSaved, setJustSaved] = useState(false);
  const justSavedTimeoutRef = useRef<number | null>(null);

  const saveNow = useCallback(async () => {
    if (!shownNote) return;
    if (!(await flush())) return;

    setJustSaved(true);
    if (justSavedTimeoutRef.current) clearTimeout(justSavedTimeoutRef.current);
    justSavedTimeoutRef.current = window.setTimeout(() => setJustSaved(false), 1500);
  }, [shownNote, flush]);

  useEffect(() => {
    return () => {
      if (justSavedTimeoutRef.current) clearTimeout(justSavedTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveNow();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saveNow]);

  // Save every open editor when the window closes
  useEffect(() => {
    const handleBeforeUnload = () => {
      void flushAllEditors();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  // Switching notes saves the pending edit of the note being left (see useNoteEditor)
  const openNote = useCallback(
    (id: string) => {
      selectNote(id);
      dispatch({ type: "open", id });
    },
    [selectNote, dispatch]
  );

  const tabs: TabInfo[] = orderedTabs(workspace).flatMap((id) => {
    const n = notes.find((x) => x.id === id);
    return n ? [{ id, title: n.title, pinned: workspace.pinned.includes(id), dirty: id === focusedId && dirty }] : [];
  });
  const editedLabel =
    shownNote && settings.showNoteInfo
      ? new Date(shownNote.updatedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
      : undefined;

  // Create first note if none exist (only after localStorage is loaded)
  useEffect(() => {
    if (isLoaded && notes.length === 0) {
      createNote();
    }
  }, [isLoaded, notes.length, createNote]);

  if (loadError) {
    return (
      <div className="flex w-full h-screen items-center justify-center p-8 text-center">
        <div className="max-w-md">
          <h1 className="text-lg font-semibold mb-2">Raku couldn't open your notes</h1>
          <p className="text-sm opacity-70 mb-4">
            Your data has not been modified. Try restarting the app. If this
            keeps happening, please report it with the details below.
          </p>
          <pre className="text-xs opacity-60 whitespace-pre-wrap break-words">{loadError}</pre>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col w-full h-screen overflow-hidden ${
        isDark ? "dark" : ""
      } bg-app-main text-app-text transition-colors duration-200`}
    >
      {saveError && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-red-600 text-white text-sm shadow-lg flex items-center gap-3 raku-rise">
          <span>{saveError}</span>
          <button onClick={clearSaveError} className="underline cursor-pointer">Dismiss</button>
        </div>
      )}

      {/* Update Available Modal */}
      <UpdateModal
        updateAvailable={updateAvailable}
        setUpdateAvailable={setUpdateAvailable}
        isUpdating={isUpdating}
        isDark={isDark}
      />

      {/* Tabs and tools (hidden in Zen Mode) */}
      {!zenMode && (
        <>
          <TabBar
            tabs={tabs}
            activeId={focusedId}
            onSelect={openNote}
            onClose={(id) => dispatch({ type: "close", id })}
            onNew={() => createNote(null)}
          />
          <Header
            isDark={isDark}
            setIsDark={setIsDark}
            currentTheme={currentTheme}
            setCurrentTheme={setCurrentTheme}
            zenMode={zenMode}
            setZenMode={setZenMode}
            onSave={saveNow}
            canSave={!!shownNote}
            justSaved={justSaved}
            toolbar={<EditorToolbar editor={editor} isDark={isDark} />}
            settingsMenu={
              <SettingsMenu
                open={isSettingsOpen}
                setOpen={setIsSettingsOpen}
                settings={settings}
                update={update}
                resetZoom={resetZoom}
                reset={reset}
                isDark={isDark}
                setIsDark={setIsDark}
                currentTheme={currentTheme}
                setCurrentTheme={setCurrentTheme}
                version={__APP_VERSION__}
              />
            }
            exportMenu={
              <ExportMenu
                open={isExportOpen}
                setOpen={setIsExportOpen}
                activeNote={shownNote}
                editor={editor}
              />
            }
          />
        </>
      )}

      <div className="flex-1 min-h-0 flex">
        {!zenMode && (
          <Rail
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => setSidebarOpen((o) => !o)}
            onOpenPalette={() => setPaletteOpen(true)}
          />
        )}

        {/* Sidebar (hidden in Zen Mode) */}
        <div
          className="shrink-0 flex overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
          style={{ width: !zenMode && sidebarOpen ? "15.5rem" : 0 }}
          aria-hidden={zenMode || !sidebarOpen}
          inert={zenMode || !sidebarOpen}
        >
          <Sidebar
            notes={notes}
            folders={folders}
            activeNoteId={focusedId}
            renamingNoteId={renamingNoteId}
            renameValue={renameValue}
            setSidebarOpen={setSidebarOpen}
            createNote={createNote}
            handleSelectNote={openNote}
            setRenameValue={setRenameValue}
            setRenamingNoteId={setRenamingNoteId}
            renameNote={renameNote}
            deleteNote={deleteNote}
            togglePinNote={togglePinNote}
            moveNote={moveNote}
            createFolder={createFolder}
            renameFolder={renameFolder}
            deleteFolder={deleteFolder}
            onOpenPalette={() => setPaletteOpen(true)}
          />
        </div>

        {/* The note */}
        <div className="flex-1 min-w-0 flex flex-col h-full relative">
          {/* Zen Mode Exit Banner */}
          {zenMode && (
            <div className="fixed top-4 right-6 z-50 raku-fade">
              <button
                onClick={() => setZenMode(false)}
                className="px-3 py-1.5 rounded-full backdrop-blur-md bg-app-toolbar border border-app-border text-xs text-app-muted hover:text-accent shadow-lg transition-all flex items-center gap-1.5 group cursor-pointer hover:scale-105"
                title="Exit Zen Mode (Esc or Ctrl+Shift+Z)"
              >
                <span className="font-semibold text-accent">Exit Zen Mode</span>
                <span className="text-[0.625rem] opacity-60 font-mono bg-app-tertiary px-1.5 py-0.5 rounded ml-1">Esc</span>
              </button>
            </div>
          )}

          {shownNote ? (
            <>
              {!zenMode && (
                <PaneHeader
                  folder={folderNameOf(shownNote.folderId)}
                  title={shownNote.title}
                  edited={editedLabel}
                  pinned={workspace.pinned.includes(shownNote.id)}
                  onTogglePin={() => dispatch({ type: "pin", id: shownNote.id })}
                />
              )}
              <main
                ref={mainRef}
                className="flex-1 overflow-y-auto pl-1 pr-6 pb-16 cursor-text"
                onClick={() => {
                  // Focus editor when clicking on the main area
                  editor?.chain().focus().run();
                }}
              >
                <div
                  style={{
                    ["--zoom" as string]: settings.paperZoom / 100,
                    ["--raku-line-height" as string]: settings.lineHeight,
                    maxWidth:
                      PAPER_WIDTHS[settings.paperWidth] === null
                        ? "none"
                        : `min(100%, ${(PAPER_WIDTHS[settings.paperWidth] as number) * (settings.paperZoom / 100)}px)`,
                  }}
                  data-gutter={zenMode ? "off" : settings.gutter}
                  className={`w-full ${zenMode ? "mt-16" : ""}`}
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
                  onClick={() => createNote(null)}
                  className="px-3 h-8 rounded-md bg-accent text-white text-sm font-medium cursor-pointer hover:bg-accent-hover transition-colors"
                >
                  New note
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {!zenMode && (
        <StatusBar
          editor={shownNote ? editor : null}
          path={shownNote ? `${folderNameOf(shownNote.folderId)} / ${shownNote.title || "Untitled"}` : "No note open"}
          dirty={dirty}
          version={__APP_VERSION__}
        />
      )}

      {zoomHint !== null && (
        <div
          key={zoomHint}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-app-text text-app-main text-xs font-mono tabular-nums shadow-lg raku-fade pointer-events-none"
        >
          {zoomHint}%
        </div>
      )}

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        notes={notes}
        folders={folders}
        onSelectNote={openNote}
        onNewNote={() => createNote(null)}
        onNewFolder={() => createFolder("New folder")}
        onToggleTheme={() => setIsDark(!isDark)}
        onZen={() => setZenMode(true)}
        onExport={() => setIsExportOpen(true)}
      />
    </div>
  );
}

export default App;
