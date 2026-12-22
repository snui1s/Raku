import { Fragment, useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useNotes } from "./hooks/useNotes";
import "./index.css";

// Components
import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { EditorToolbar } from "./components/Editor/EditorToolbar";
import { TabBar, type TabInfo } from "./components/Shell/TabBar";
import { Rail, type SideView } from "./components/Shell/Rail";
import { SearchPanel } from "./components/Shell/SearchPanel";
import { OutlinePanel } from "./components/Shell/OutlinePanel";
import { TagsPanel } from "./components/Shell/TagsPanel";
import { SideResizer } from "./components/Shell/SideResizer";
import { useSideWidth } from "./hooks/useSideWidth";
import { NotePane, type PaneState } from "./components/Pane/NotePane";
import { Splitter } from "./components/Pane/Splitter";
import { StatusBar } from "./components/Shell/StatusBar";
import { UpdateModal } from "./components/UpdateModal";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { CommandPalette, type PaletteCommand } from "./components/CommandPalette";
import { ExportActions } from "./components/ExportMenu";
import { SettingsMenu } from "./components/SettingsMenu";
import { useSettings } from "./hooks/useSettings";
import { ZOOM_STEP } from "./utils/settings";
import { pressed, shortcut } from "./utils/platform";
import { countTags } from "./utils/tags";

// Hooks
import { useAppUpdate } from "./hooks/useAppUpdate";
import { flushAllEditors } from "./hooks/useNoteEditor";
import { useNarrow } from "./hooks/useNarrow";
import { useShortcut } from "./hooks/useShortcut";
import { useContextMenu } from "./hooks/useContextMenu";
import { ContextMenu } from "./components/ContextMenu";
import { LinkDialog } from "./components/LinkDialog";
import { applyLink, currentHref, removeLink } from "./utils/link";
import { tabMenuItems, type EditorMenuActions } from "./utils/contextMenuItems";
import { copyText } from "./utils/clipboard";
import type { Editor } from "@tiptap/core";
import { useWorkspace } from "./hooks/useWorkspace";
import { orderedTabs, type Layout } from "./utils/workspace";

function App() {
  // Theme state
  const [isDark, setIsDark] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sideView, setSideView] = useState<SideView>("notes");
  const [searchFocus, setSearchFocus] = useState(0);
  const showView = useCallback((view: SideView) => {
    setSideView(view);
    setSidebarOpen(true);
    if (view === "search") setSearchFocus((n) => n + 1);
  }, []);
  const [currentTheme, setCurrentTheme] = useState<string>(() => {
    return localStorage.getItem("raku-theme") || "classic";
  });

  // Zen Focus Mode state
  const [zenMode, setZenMode] = useState(false);

  // Export Modal state

  // Keyboard shortcut Ctrl+Shift+Z or Esc to toggle/exit Zen mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && pressed(e, "z")) {
        e.preventDefault();
        setZenMode((prev) => !prev);
      } else if (e.key === "Escape" && zenMode) {
        setZenMode(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [zenMode]);

  // Light/dark and the colour theme. Transitions are off for the frame the colours change, so every
  // part switches at once instead of each at its own speed.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("raku-theme-switching");
    root.classList.toggle("dark", isDark);
    root.setAttribute("data-theme", currentTheme);
    localStorage.setItem("raku-theme", currentTheme);
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() => root.classList.remove("raku-theme-switching"))
    );
    return () => cancelAnimationFrame(frame);
  }, [isDark, currentTheme]);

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
    setTags,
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

  // Where the notes are: one pane, side by side or stacked. Zen mode and a narrow window show one.
  const narrow = useNarrow();

  // Width of the side panel: dragged by the user, kept between runs
  const { width: sideWidth, setWidth: setSideWidth, reset: resetSideWidth } = useSideWidth();
  const layout: Layout = zenMode || narrow ? "single" : workspace.layout;
  const focusedPane: 0 | 1 = layout === "single" ? 0 : workspace.active;
  // With one pane on screen it shows the focused note, whichever pane that was
  const paneNotes = layout === "single" ? [workspace.panes[workspace.active], null] : workspace.panes;

  // Each pane has its own editor (and autosave). The toolbar, export menu and status bar use the focused one.
  const [paneStates, setPaneStates] = useState<[PaneState | null, PaneState | null]>([null, null]);
  const onPaneState = useCallback((i: 0 | 1, s: PaneState | null) => {
    setPaneStates((prev) => {
      const old = prev[i];
      if (old === s || (old && s && old.editor === s.editor && old.dirty === s.dirty && old.flush === s.flush)) return prev;
      const next: [PaneState | null, PaneState | null] = [prev[0], prev[1]];
      next[i] = s;
      return next;
    });
  }, []);
  // Right-click: our own menu in a note and in text boxes, none of the browser's
  const editorAt = useCallback(
    (dom: Element) => paneStates.find((s) => s?.editor?.view.dom === dom)?.editor ?? null,
    [paneStates]
  );
  const focusedState = paneStates[focusedPane];
  const editor = focusedState?.editor ?? null;
  const dirty = focusedState?.dirty ?? false;
  const flush = focusedState?.flush;
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [zoomHint, setZoomHint] = useState<number | null>(null);
  const zoomHintTimer = useRef<number | null>(null);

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

  // Ctrl + / Ctrl - / Ctrl 0
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      if (pressed(e, "=") || e.key === "+") {
        e.preventDefault();
        zoomBy(ZOOM_STEP);
      } else if (pressed(e, "-")) {
        e.preventDefault();
        zoomBy(-ZOOM_STEP);
      } else if (pressed(e, "0")) {
        e.preventDefault();
        resetZoom();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomBy, resetZoom]);

  // Ctrl+Shift+F: search every note, in the side panel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && pressed(e, "f")) {
        e.preventDefault();
        showView("search");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showView]);

  // Ctrl+F: search the note that has the caret
  const [findPane, setFindPane] = useState<0 | 1 | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && pressed(e, "f")) {
        e.preventDefault(); // not the webview's own find
        setFindPane(focusedPane);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusedPane]);

  // Ctrl+\ : one pane, side by side, stacked
  useEffect(() => {
    const next: Record<Layout, Layout> = { single: "cols", cols: "rows", rows: "single" };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && pressed(e, "\\")) {
        e.preventDefault();
        // A window that is too narrow shows one pane whatever the layout, so there is nothing to cycle
        if (!narrow) dispatch({ type: "layout", layout: next[workspace.layout] });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [workspace.layout, narrow, dispatch]);

  // Command palette (Ctrl+K)
  const [paletteOpen, setPaletteOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && pressed(e, "k")) {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // A new note opens with the caret in it, so you can type at once. Every way to make a note goes through here.
  const editorRef = useRef(editor);
  editorRef.current = editor;
  const newNote = useCallback(
    async (folderId: string | null = null) => {
      await createNote(folderId);
      requestAnimationFrame(() => editorRef.current?.commands.focus());
    },
    [createNote]
  );
  useShortcut("n", () => void newNote(null));

  const folderNameOf = (id?: string | null) =>
    folders.find((f) => f.id === id)?.name ?? "Inbox";

  // Manual save (button and Ctrl+S): skips the autosave wait and shows a check for a moment
  const [justSaved, setJustSaved] = useState(false);
  const justSavedTimeoutRef = useRef<number | null>(null);

  const saveNow = useCallback(async () => {
    if (!shownNote || !flush) return;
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

  useShortcut("s", saveNow);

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

  const dirtyIds = new Set<string>();
  ([0, 1] as const).forEach((i) => {
    const id = paneNotes[i];
    if (id && paneStates[i]?.dirty) dirtyIds.add(id);
  });
  const tabs: TabInfo[] = orderedTabs(workspace).flatMap((id) => {
    const n = notes.find((x) => x.id === id);
    return n ? [{ id, title: n.title, pinned: workspace.pinned.includes(id), dirty: dirtyIds.has(id) }] : [];
  });

  // Open a note in the other pane, splitting the window first when there is only one
  const openBeside = (id: string) => {
    if (workspace.layout === "single") dispatch({ type: "layout", layout: "cols" });
    dispatch({ type: "open", id, target: workspace.layout === "single" ? 1 : ((1 - workspace.active) as 0 | 1) });
  };

  // Words sent from a note to the search panel ("Search all notes for ...")
  const [searchSeed, setSearchSeed] = useState<{ text: string; token: number } | undefined>();
  // The link box: which note it is for, and the address it starts from
  const [linkTarget, setLinkTarget] = useState<{ editor: Editor; href: string } | null>(null);

  // What the right-click menu of a note asks of the app
  const editorActions = useCallback(
    (target: Editor): EditorMenuActions => ({
      findInNote: () => {
        const pane = paneStates.findIndex((s) => s?.editor === target);
        setFindPane(pane === 1 ? 1 : 0);
      },
      searchAll: (text) => {
        setSearchSeed((s) => ({ text, token: (s?.token ?? 0) + 1 }));
        showView("search");
      },
      editLink: () => setLinkTarget({ editor: target, href: currentHref(target) }),
    }),
    [paneStates, showView]
  );
  const { menu: contextMenu, close: closeContextMenu, open: openContextMenu } = useContextMenu({ editorAt, editorActions });

  // Right-click on a tab
  const openTabMenu = (id: string, e: React.MouseEvent) => {
    const tab = tabs.find((t) => t.id === id);
    if (!tab) return;
    const others = tabs.filter((t) => t.id !== id && !t.pinned);
    openContextMenu({
      x: e.clientX,
      y: e.clientY,
      label: "Tab actions",
      fromKeyboard: e.button === 0,
      items: tabMenuItems(
        { pinned: tab.pinned, othersToClose: others.length, narrow },
        {
          close: () => dispatch({ type: "close", id }),
          closeOthers: () => others.forEach((t) => dispatch({ type: "close", id: t.id })),
          togglePin: () => dispatch({ type: "pin", id }),
          openBeside: () => openBeside(id),
          copyTitle: () => void copyText(tab.title || "Untitled"),
        }
      ),
    });
  };

  // Create first note if none exist (only after localStorage is loaded)
  useEffect(() => {
    if (isLoaded && notes.length === 0) {
      createNote();
    }
  }, [isLoaded, notes.length, createNote]);

  // Every tag in use, for the suggestions while typing a tag
  const tagNames = useMemo(() => countTags(notes).map((t) => t.tag), [notes]);

  // Deleting a note asks first. Nothing can bring a deleted note back.
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const noteToDelete = pendingDelete ? notes.find((n) => n.id === pendingDelete) ?? null : null;

  // Close the tab of the note in the focused pane, the same as its x. A pinned tab has no x and stays.
  const closeShownTab = useCallback(() => {
    if (!shownNote || workspace.pinned.includes(shownNote.id)) return;
    dispatch({ type: "close", id: shownNote.id });
  }, [shownNote, workspace.pinned, dispatch]);
  // Ctrl+W does that, but not behind a dialog. (The palette command runs while the palette is still open.)
  useShortcut("w", () => {
    if (!paletteOpen && !isSettingsOpen && !pendingDelete) closeShownTab();
  });

  // A right-click menu or the link box belongs to the note it was opened on. The editor of a pane is
  // reused, so when another note takes its place they close rather than act on that one.
  const [firstPaneNote, secondPaneNote] = paneNotes;
  useEffect(() => {
    closeContextMenu();
    setLinkTarget(null);
  }, [firstPaneNote, secondPaneNote, closeContextMenu]);

  // Words sent from a note are for that visit to the search panel only
  useEffect(() => {
    if (!sidebarOpen || sideView !== "search") setSearchSeed(undefined);
  }, [sidebarOpen, sideView]);

  // What Ctrl+K offers after a ">"
  const paletteCommands = useMemo<PaletteCommand[]>(
    () => [
      { key: "c-save", label: "Save the note", hint: shortcut("Mod+S"), run: () => void saveNow() },
      { key: "c-close", label: "Close this tab", hint: shortcut("Mod+W"), run: closeShownTab },
      { key: "c-find", label: "Find in this note", hint: shortcut("Mod+F"), run: () => setFindPane(focusedPane) },
      { key: "c-search", label: "Search all notes", hint: shortcut("Mod+Shift+F"), run: () => showView("search") },
      { key: "c-notes", label: "Show the notes panel", run: () => showView("notes") },
      { key: "c-outline", label: "Show the outline", run: () => showView("outline") },
      { key: "c-tags", label: "Show the tags", run: () => showView("tags") },
      { key: "c-side", label: sidebarOpen ? "Hide the side panel" : "Show the side panel", run: () => setSidebarOpen((o) => !o) },
      { key: "c-one", label: "Layout: one pane", hint: shortcut("Mod+\\"), run: () => dispatch({ type: "layout", layout: "single" }) },
      // Two panes need a wide window
      ...(narrow
        ? []
        : [
            { key: "c-cols", label: "Layout: side by side", run: () => dispatch({ type: "layout", layout: "cols" }) },
            { key: "c-rows", label: "Layout: stacked", run: () => dispatch({ type: "layout", layout: "rows" }) },
          ]),
    ],
    [saveNow, closeShownTab, focusedPane, showView, sidebarOpen, narrow, dispatch]
  );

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
      } bg-app-main text-app-text`}
    >
      {saveError && (
        <div role="alert" className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-danger text-on-danger text-sm shadow-float flex items-center gap-3 raku-rise">
          <span>{saveError}</span>
          <button onClick={clearSaveError} className="underline underline-offset-2 hover:no-underline focus-visible:no-underline">Dismiss</button>
        </div>
      )}

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          label={contextMenu.label}
          items={contextMenu.items}
          fromKeyboard={contextMenu.fromKeyboard}
          onClose={closeContextMenu}
        />
      )}

      <LinkDialog
        open={linkTarget !== null}
        href={linkTarget?.href ?? ""}
        onApply={(href) => {
          if (linkTarget) applyLink(linkTarget.editor, href);
          setLinkTarget(null);
        }}
        onRemove={
          linkTarget?.href
            ? () => {
                removeLink(linkTarget.editor);
                setLinkTarget(null);
              }
            : undefined
        }
        onCancel={() => {
          linkTarget?.editor.commands.focus();
          setLinkTarget(null);
        }}
      />

      <ConfirmDialog
        open={noteToDelete !== null}
        title="Delete this note?"
        message={`"${noteToDelete?.title || "Untitled"}" will be deleted for good. This cannot be undone.`}
        confirmLabel="Delete note"
        onConfirm={() => {
          if (pendingDelete) void deleteNote(pendingDelete);
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />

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
            onNew={() => newNote(null)}
            layout={layout}
            narrow={narrow}
            onLayout={(l) => dispatch({ type: "layout", layout: l })}
            onTabContextMenu={openTabMenu}
            alsoShownId={layout === "single" ? null : paneNotes[1 - focusedPane]}
          />
          <Header
            zenMode={zenMode}
            setZenMode={setZenMode}
            onSave={saveNow}
            canSave={!!shownNote}
            justSaved={justSaved}
            toolbar={<EditorToolbar editor={editor} />}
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
                exportSection={<ExportActions activeNote={shownNote} editor={editor} />}
              />
            }
          />
        </>
      )}

      <div className="flex-1 min-h-0 flex">
        {!zenMode && (
          <Rail
            view={sideView}
            open={sidebarOpen}
            onView={(view) => (sidebarOpen && sideView === view ? setSidebarOpen(false) : showView(view))}
          />
        )}

        {/* Sidebar (hidden in Zen Mode) */}
        <div
          // The width changes at once (animating width would redo the layout on every frame); the content fades
          className={`shrink-0 flex overflow-hidden transition-opacity duration-(--motion-ui) ease-(--ease-out) ${
            !zenMode && sidebarOpen ? "opacity-100" : "opacity-0"
          }`}
          style={{ width: !zenMode && sidebarOpen ? `${sideWidth}rem` : 0 }}
          aria-hidden={zenMode || !sidebarOpen}
          inert={zenMode || !sidebarOpen}
        >
          {sideView === "notes" ? (
            <Sidebar
              notes={notes}
              folders={folders}
              activeNoteId={focusedId}
              renamingNoteId={renamingNoteId}
              renameValue={renameValue}
              setSidebarOpen={setSidebarOpen}
              createNote={newNote}
              handleSelectNote={openNote}
              setRenameValue={setRenameValue}
              setRenamingNoteId={setRenamingNoteId}
              renameNote={renameNote}
              deleteNote={(id) => setPendingDelete(id)}
              togglePinNote={togglePinNote}
              moveNote={moveNote}
              createFolder={createFolder}
              renameFolder={renameFolder}
              deleteFolder={deleteFolder}
              onOpenPalette={() => setPaletteOpen(true)}
              onOpenBeside={narrow ? undefined : openBeside}
            />
          ) : sideView === "search" ? (
            <SearchPanel notes={notes} folders={folders} activeId={focusedId} onOpen={openNote} focusToken={searchFocus} seed={searchSeed} />
          ) : sideView === "outline" ? (
            <OutlinePanel editor={editor} />
          ) : (
            <TagsPanel notes={notes} activeId={focusedId} onOpen={openNote} />
          )}
        </div>

        {!zenMode && sidebarOpen && (
          <SideResizer width={sideWidth} onWidth={setSideWidth} onReset={resetSideWidth} />
        )}

        {/* The notes: one pane, or two side by side or stacked */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col relative">
          {/* Zen Mode Exit Banner */}
          {zenMode && (
            <div className="fixed top-4 right-6 z-50 raku-fade">
              <button
                onClick={() => setZenMode(false)}
                className="px-3 py-1.5 rounded-full backdrop-blur-md bg-app-toolbar border border-app-border text-xs text-app-muted shadow-float flex items-center gap-1.5 transition-[background-color] duration-(--motion-ui) ease-(--ease-out) hover:bg-app-tertiary focus-visible:bg-app-tertiary"
                title={`Exit Zen Mode (Esc or ${shortcut("Mod+Shift+Z")})`}
              >
                <span className="font-semibold text-accent">Exit Zen Mode</span>
                <span className="text-[0.625rem] opacity-60 font-mono bg-app-tertiary px-1.5 py-0.5 rounded ml-1">Esc</span>
              </button>
            </div>
          )}

          <div className={`flex-1 min-w-0 min-h-0 flex ${layout === "rows" ? "flex-col" : "flex-row"}`}>
            {([0, 1] as const).map((i) => {
              if (i === 1 && layout === "single") return null;
              const note = notes.find((n) => n.id === paneNotes[i]) ?? null;
              return (
                <Fragment key={i}>
                  {i === 1 && (
                    <Splitter
                      orientation={layout === "cols" ? "vertical" : "horizontal"}
                      ratio={workspace.ratio}
                      onRatio={(ratio) => dispatch({ type: "ratio", ratio })}
                    />
                  )}
                  <NotePane
                    index={i}
                    note={note}
                    focused={focusedPane === i}
                    showFocus={layout !== "single"}
                    zen={zenMode}
                    folderName={folderNameOf(note?.folderId)}
                    pinned={!!note && workspace.pinned.includes(note.id)}
                    settings={settings}
                    updateNote={updateNote}
                    zoomBy={zoomBy}
                    onFocus={() => layout !== "single" && dispatch({ type: "focus", pane: i })}
                    onTogglePin={() => note && dispatch({ type: "pin", id: note.id })}
                    onNewNote={() => newNote(null)}
                    onTags={(tags) => note && void setTags(note.id, tags)}
                    tagSuggestions={tagNames}
                    onState={onPaneState}
                    findOpen={findPane !== null && (layout === "single" ? 0 : findPane) === i}
                    onCloseFind={() => setFindPane(null)}
                    style={{ flex: layout !== "single" && i === 0 ? `0 0 ${workspace.ratio * 100}%` : "1 1 0" }}
                  />
                </Fragment>
              );
            })}
          </div>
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
          // no animation: it follows every zoom key press and wheel notch
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-app-text text-app-main text-xs font-mono tabular-nums shadow-float pointer-events-none"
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
        onNewNote={() => newNote(null)}
        onNewFolder={() => createFolder("New folder")}
        onToggleTheme={() => setIsDark(!isDark)}
        onZen={() => setZenMode(true)}
        onExport={() => {
          // export lives in Settings now: open it at that section
          setIsSettingsOpen(true);
          requestAnimationFrame(() =>
            document.getElementById("settings-export")?.scrollIntoView({ block: "nearest" })
          );
        }}
        commands={paletteCommands}
      />
    </div>
  );
}

export default App;
