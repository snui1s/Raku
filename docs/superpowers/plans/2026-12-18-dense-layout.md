# Dense Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Raku's sidebar + floating-toolbar + paper-card layout with the "dense" layout the owner approved in the preview: tabs, a rail with a side panel, one or two editor panes, a compact toolbar and a status bar.

**Architecture:** Pure state and helpers first (workspace reducer, outline, find), then one TipTap editor per visible pane with its own autosave, then the new shell around it. Each phase keeps the app working and can be merged and released on its own. The data model is not changed except for optional tags in the last phase.

**Tech Stack:** Existing: Tauri 2, React 19, TipTap 3, Tailwind 4, SQLite via `@tauri-apps/plugin-sql`, Vitest, Bun. New: IBM Plex fonts (bundled), possibly `lowlight` for code highlighting (decided in Task 7).

**Spec:** There is no written spec. The visual and behaviour reference is the interactive preview: `preview-dense.html`, `src/previews/dense-full.tsx`, `src/previews/dense-full.css` (open it with `bun run dev`, then `/preview-dense.html`). Background: `docs/native-rewrite-plan.md` (why the app stays on Tauri).

## Global Constraints

- No data loss. Every path that closes, switches or replaces a note flushes its pending edit first (today: `handleSelectNote`, `beforeunload`, `saveNow` in `src/App.tsx`).
- The existing database stays readable and writable by the previous release. No destructive migration. Append-only migrations in `src/services/db.ts` (`MIGRATIONS`, next version is 3).
- The existing TipTap JSON in `notes.content` must open unchanged. New node attributes are optional.
- Keep the 9 themes and dark mode. The new layout uses the existing tokens (`--raku-*`, `bg-app-*`); no hard-coded colours.
- Shortcut handlers accept `ctrlKey || metaKey`. Shortcut labels come from one helper that shows `Ctrl` or `⌘` (goal: Windows, macOS and Linux).
- Text must work for Thai: body line height at least 1.6, no uppercase or letter-spacing on Thai, check tone marks are not clipped.
- Fonts are bundled (no runtime requests), as Google Sans and LINE Seed already are.
- Memory: only mounted panes own an editor. Compare idle memory before and after with `bench/startup.ps1`.
- A note is open in at most one pane. Opening it again focuses that pane.
- Branch `feat/dense-layout` from `main`. One PR per phase. Commit messages end with the Co-Authored-By line from the session.

## Review Focus

- Switching or closing a note, closing a tab, or closing the window while an edit is pending (debounce running) must still save. Test per pane.
- A note deleted while it is open in a tab or a pane. The pane must move to another tab or show the empty state, not crash.
- Zero tabs (everything closed) and zero notes: an empty state with a "New note" action.
- Notes with `codeBlock` nodes that have no `language` attribute, and notes with images, still render and still save byte-compatible JSON.
- A 10,000-word note open in two panes: typing stays responsive, memory stays reasonable.
- IME composition (Thai, Japanese) while autosave fires: the save must not interrupt composition.
- Window narrower than 900 px: sidebar collapses, layout falls back to a single pane.
- Copy button when `navigator.clipboard` is unavailable or denied in the webview: fall back and say so (verify on WebView2, and later on macOS and Linux).
- Find with Thai text and with text that differs only by Unicode normalisation.
- A saved workspace that mentions note ids that no longer exist (deleted, or restored from an older backup).

---

### Task 1: Workspace state

**Files:**
- Create: `src/utils/workspace.ts`, `src/utils/workspace.test.ts`

**Interfaces:**
- Produces:
  - `type Layout = "single" | "cols" | "rows"`
  - `interface Workspace { tabs: string[]; pinned: string[]; panes: [string | null, string | null]; active: 0 | 1; layout: Layout; ratio: number }` (a pane is `null` when no tab is left for it)
  - `type WorkspaceAction` with `open {id, target?}`, `close {id}`, `pin {id}`, `layout {layout}`, `swap`, `ratio {ratio}`, `focus {pane}`; `close` is also used when a note is deleted
  - `workspaceReducer(w: Workspace, a: WorkspaceAction): Workspace`
  - `loadWorkspace(raw: string | null, noteIds: string[], fallbackId: string): Workspace` and `WORKSPACE_KEY = "raku-workspace"`
  - `orderedTabs(w: Workspace): string[]` (pinned first)

- [ ] **Step 1: Write the failing tests** in `workspace.test.ts`: opening adds a tab and fills the target pane; `single` layout always uses pane 0; opening a note already shown in the other pane focuses that pane and does not duplicate it; closing a tab that a pane shows replaces that pane with another tab; closing the last tab leaves `panes` pointing at a valid id or an empty state flag (decide and test one behaviour); `pin` moves a tab to the front of `orderedTabs`; `setRatio` clamps to 0.2 to 0.8; `removed` cleans tabs, pins and panes; `loadWorkspace` returns a default for `null`, broken JSON and wrong shapes, and drops unknown ids.
- [ ] **Step 2: Run** `bun run test src/utils/workspace.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** the reducer and loader. The reducer is pure; persistence happens in the caller.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(workspace): add the tabs and panes state`.

### Task 2: Document helpers

**Files:**
- Create: `src/utils/docInfo.ts`, `src/utils/docInfo.test.ts`

**Interfaces:**
- Produces: `outlineOf(json: unknown): { level: number; text: string; pos: number }[]` (headings in order, `pos` is the ProseMirror position), `statsOf(text: string): { words: number; chars: number }`.

- [ ] **Step 1: Tests**: headings of levels 1 to 4 in order, empty doc, doc with only paragraphs, headings containing marks, Thai heading text, `statsOf` with Thai (no spaces) and mixed text. Decide and document how Thai words are counted (use `Intl.Segmenter` with `granularity: "word"` if available, else whitespace).
- [ ] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `feat(editor): add outline and word count helpers`.

### Task 3: Fonts, density and platform labels

**Files:**
- Modify: `src/index.css`, `src/utils/settings.ts`, `src/utils/settings.test.ts`, `src/hooks/useSettings.ts`
- Create: `src/utils/platform.ts`, `src/utils/platform.test.ts`, font files in `src/assets/fonts/`

**Interfaces:**
- Produces: `Settings.density: "comfortable" | "compact"` (default `"comfortable"`, validated like the other settings), `modLabel(): "Ctrl" | "⌘"` and `shortcut(keys: string): string` (turns `"Mod+K"` into `Ctrl K` or `⌘K`), CSS variables `--row` and `--fs` set on `<html>` from the density.

- [ ] **Step 1: Tests**: density accepts only the two values and falls back to the default; `shortcut("Mod+Shift+T")` on a mac user agent and on others; the body font stack still ends with sans-serif fallbacks.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** Subset IBM Plex Sans Thai (400, 500, 600), IBM Plex Sans Thai Looped (400, 500, 600) and IBM Plex Mono (400, 500) to Thai plus Latin as `woff2`, using the same method as the Google Sans subset. Add `@font-face` blocks. Reading text uses the looped family; chrome uses the loopless one; code uses Plex Mono. Record the total size of the new fonts in the commit message and keep it under 600 KB.
- [ ] **Step 4: Run** `bun run test` and `bun run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(ui): bundle IBM Plex, add density setting and platform shortcut labels`.

### Task 4: One editor per pane, with its own save

**Files:**
- Create: `src/hooks/useNoteEditor.ts`, `src/hooks/useNoteEditor.test.tsx`, `src/components/Pane/NotePane.tsx`
- Modify: `src/hooks/useEditorConfig.ts` (accept options instead of being a singleton hook), `src/App.tsx`

**Interfaces:**
- Consumes: `updateNote(id, content): Promise<boolean>` from `useNotes`, `Settings.autosaveDelay`.
- Produces: `useNoteEditor(note: Note | null, opts): { editor: Editor | null; dirty: boolean; flush(): Promise<boolean> }`. It loads `note.content` when `note.id` changes, debounces saves, sets `dirty` on edits and clears it after a successful save, and flushes on unmount. A registry (`flushAll()` in the App) lets `beforeunload` and note deletion flush every pane.

- [ ] **Step 1: Tests** (jsdom): an edit calls `updateNote` once after the delay with the editor JSON; two edits within the delay save once; `flush()` saves immediately and clears `dirty`; unmounting with a pending edit saves; changing `note.id` flushes the old note before loading the new; a failed save keeps `dirty` true.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** the hook by moving the debounce, `saveNow`, `beforeunload` and load-on-switch logic out of `App.tsx`. `App.tsx` keeps one pane for now, so the app behaves as before.
- [ ] **Step 4: Run the full suite.** Expected: all existing tests plus the new ones PASS.
- [ ] **Step 5: Commit** `refactor(editor): move autosave into a per-pane hook`.

### Task 5: The new shell, single pane

**Files:**
- Create: `src/components/Shell/TabBar.tsx`, `Rail.tsx`, `StatusBar.tsx`, `CompactToolbar.tsx`, `SidePanel.tsx` (each with a `.test.tsx`)
- Modify: `src/App.tsx`, `src/components/Sidebar.tsx` (split into `NotesTree`, keep folder create, rename, delete, move menu and drag and drop), `src/components/Editor/EditorToolbar.tsx` (compact variant bound to the active editor), `src/components/Header.tsx` (remove, move Save, timer, export and settings into toolbar and status bar), `src/index.css`

**Interfaces:**
- Consumes: Task 1 reducer (`useReducer` in `App`, persisted to `WORKSPACE_KEY`), Task 2 helpers, Task 4 hook.
- Produces: `<TabBar workspace dirtyIds onAction />`, `<StatusBar note stats pos dirty />`, `<Rail view onView />`, `<SidePanel view ... />`.

- [ ] **Step 1: Tests**: tab bar has `role="tablist"`, close button per unpinned tab, a dirty dot replaces the close icon, pinned tabs show only an icon, clicking a tab dispatches `open`; status bar shows `Saved` or `Unsaved`, words and characters; rail buttons expose `aria-label`s and toggle the panel; notes tree keeps every behaviour covered by `Sidebar.test.tsx` (update the file, do not drop its cases).
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** Remove the paper card and the floating toolbar pill. `paperWidth` and `paperZoom` now set the article's max width and font scale. Zen mode hides everything except the article. Export, Settings and the theme menu keep their components and open from the toolbar row, rail and status bar. Replace hard-coded "Ctrl" labels with `shortcut()`.
- [ ] **Step 4: Run** `bun run test`, `bun run typecheck`, `bun run build`. Then run the app with `bun run tauri dev` and click through: new note, rename, move, delete, search, export, settings, theme.
- [ ] **Step 5: Commit** `feat(ui): dense shell with tabs, rail, status bar`.

### Task 6: Split panes

**Files:**
- Create: `src/components/Pane/PaneArea.tsx`, `Splitter.tsx` (with tests)
- Modify: `src/App.tsx`, `src/components/Shell/TabBar.tsx` (layout switcher)

**Interfaces:**
- Produces: `<Splitter orientation onRatio />` supporting pointer drag and keyboard (Arrow keys change the ratio by 0.02, Home and End jump to the limits), `role="separator"` with `aria-valuenow`.

- [ ] **Step 1: Tests**: two panes render for `cols` and `rows`, one for `single`; dragging calls `onRatio` with a clamped value; keyboard changes the ratio; below 900 px width the layout is treated as `single`; opening a note shown in the other pane focuses it; Ctrl+\ cycles layouts.
- [ ] **Step 2: Run, expect FAIL.** **Step 3: Implement.** Panes that are not visible unmount their editor (flush first). Alt+click or right-click on a tree row opens it in the other pane.
- [ ] **Step 4: Run the suite, then** open the same long note and a second note side by side and type in both.
- [ ] **Step 5: Commit** `feat(ui): side by side and stacked panes`.

### Task 7: Code blocks

**Files:**
- Create: `src/components/Editor/CodeBlockView.tsx`, `CodeBlockView.test.tsx`
- Modify: `src/utils/editorExtensions.ts`, `src/index.css`

**Interfaces:**
- Produces: a `codeBlock` node view with a header (language label, Copy button), a line-number gutter, no line wrapping with horizontal scroll, and highlighting. `language` is stored in `attrs.language` and is optional.

- [ ] **Step 1: Tests**: Copy writes the node's text to `navigator.clipboard`; when the clipboard rejects, the fallback runs and the button reports it; the gutter shows one number per line and updates as lines are added; a `codeBlock` without `language` renders and serialises unchanged; changing the language keeps the text.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** Decide highlighting by measurement: try `@tiptap/extension-code-block-lowlight` with only the languages used (bash, powershell, sql, json, yaml, nginx, python, javascript, typescript); if the bundle grows by more than 150 KB, use a small hand-written tokenizer like the preview's instead. Record the numbers in the commit message.
- [ ] **Step 4: Run, expect PASS. Step 5: Commit** `feat(editor): code blocks with copy, line numbers and highlighting`.

### Task 8: Find in note

**Files:**
- Create: `src/utils/findPlugin.ts`, `findPlugin.test.ts`, `src/components/Editor/FindBar.tsx` (with test)
- Modify: `src/utils/editorExtensions.ts`

**Interfaces:**
- Produces: `findMatches(doc: Node, query: string): { from: number; to: number }[]` (case-insensitive, Unicode-normalised) and a ProseMirror plugin that draws inline decorations for all matches and a stronger one for the current match. No dependency on the CSS Custom Highlight API (WebKit support is uncertain), so it behaves the same on all platforms.

- [ ] **Step 1: Tests**: finds all matches across nodes; case-insensitive; Thai text; a query that differs only by normalisation still matches; no matches for an empty query; next and previous wrap around; closing clears the decorations; matching does not change the document.
- [ ] **Step 2: Run, expect FAIL. Step 3: Implement** the plugin and the bar (Ctrl+F opens, Enter and Shift+Enter move, Escape closes, count shown as `2/5`). Call `preventDefault` so the webview's own find does not open.
- [ ] **Step 4: Run, expect PASS. Step 5: Commit** `feat(editor): find in note`.

### Task 9: Palette commands, global search view, outline view

**Files:**
- Modify: `src/components/CommandPalette.tsx` and its test, `src/components/Shell/SidePanel.tsx`
- Create: `src/utils/commands.ts` (+ test)

**Interfaces:**
- Consumes: `searchNotes` and `indexNotes` from `src/utils/noteSearch.ts`, `outlineOf`.
- Produces: `filterCommands(cmds, query)`; the palette treats a leading `>` as command mode (new note, save, cycle layout, toggle sidebar, switch theme or density, show shortcuts). The Search view reuses `searchNotes`. The Outline view lists headings of the active pane's note and scrolls the editor to the heading on click.

- [ ] **Step 1: Tests**: `>` switches to commands and filters them; plain text still searches notes with title matches first (existing tests stay green); outline click calls the scroll handler with the heading position; the search view shows snippets.
- [ ] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `feat(ui): palette commands, search and outline views`.

### Task 10: Tags (last, optional)

**Files:**
- Modify: `src/services/db.ts` (migration 3), `src/services/db.test.ts`, `src/hooks/useNotes.ts` (+ test), `src/services/backup.ts` (+ test), `src/components/Shell/SidePanel.tsx`
- Create: `src/components/Pane/TagChips.tsx`

**Interfaces:**
- Produces: migration `{ version: 3 }` adds `tags TEXT DEFAULT '[]'` through `addMissingColumns`; `Note.tags: string[]`; `setTags(id, tags)` in `useNotes`; the backup keeps `tags` and still restores older backups without it.

- [ ] **Step 1: Tests**: migration adds the column only when missing and bumps `user_version`; an old database loads with `tags: []`; tags with Thai text and spaces round trip; `setTags` writes and reports failures through `saveError`; an old backup restores with empty tags; a new backup restores on this version.
- [ ] **Step 2: Run, expect FAIL. Step 3: Implement.** Normalise tags (trim, drop empty, no duplicates, no leading `#`). **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `feat(notes): tags`.

### Task 11: Polish and release

**Files:**
- Modify: `src-tauri/tauri.conf.json` (window `minWidth` 900, `minHeight` 600), `README.md` (screenshots), `bench/README.md` (new numbers)

- [ ] **Step 1: Measure.** Run `powershell -ExecutionPolicy Bypass -File bench/startup.ps1` on the Tauri build before Task 5 and after Task 11, and record window shown, settled and idle memory in `bench/README.md`. If idle memory with two panes is more than 20 MB above today's 170 MB, stop and look at editor teardown before releasing.
- [ ] **Step 2: Accessibility pass**: keyboard-only walk through tabs, rail, tree, splitter, palette; visible focus rings; contrast of muted text in all 9 themes, light and dark.
- [ ] **Step 3: Cross-platform pass** (needs someone on macOS and Linux): shortcut labels, fonts, Copy fallback, find, IME with a Thai keyboard.
- [ ] **Step 4: Release** as a minor version through the release workflow once Tasks 1 to 9 are merged (Task 10 can follow).
- [ ] **Step 5: Clean up** the other preview files (`preview-design.html`, `preview-redesign.html`, `src/previews/design-directions.*`, `src/previews/redesigns.*`); keep `dense-full` as the design reference or move it to `docs/`.

## Rulings made while planning

- **Tab pin is not note pin.** Notes already have `isPinned` (sorted first in the sidebar). Tab pinning lives only in the saved workspace, so the database keeps its meaning.
- **Keep the 9 themes** instead of the preview's four accent dots. The new layout uses the same tokens, so every theme works; the dots are replaced by the existing theme menu. Cost if wrong: one extra control to add later.
- **One pane per note** (no duplicate editors). It removes a class of edit conflicts. Cost if wrong: someone cannot view the same note twice.
- **Own find plugin**, not the browser's highlight API, for the same behaviour on all three platforms.
- **Tags last and optional**, because they are the only change to stored data.
