# Native Rust rewrite (no WebView): plan

Status: proposal, nothing started. Written 2026-12-18 against Raku 1.1.2.

## 1. Why, and what to expect

Raku today is Tauri 2: a small Rust shell around a React + TipTap UI running in WebView2. The Rust side is 29 lines (`src-tauri/src/lib.rs`); everything else is about 4,900 lines of TypeScript plus 52 test files.

Measured baseline (`bench/README.md`, Intel Core Ultra 7 258V, 32 GB, v1.1.0):

| Metric | Today |
|---|---:|
| Window shown | 78 ms |
| Settled (ready to type) | 1,907 ms |
| Idle memory, all processes | 170 MB (mostly the WebView2 renderer) |

What a native app can realistically change:

- **Memory**: the real win. No browser engine, so a plausible 40 to 80 MB. This is an estimate until the spike measures it.
- **Startup**: a win, but part of today's 1.9 s is the app loading every note's full content at startup (known, listed as "not done yet" in `bench/README.md`). That cost moves with the rewrite unless it is fixed first.
- **Typing and scrolling**: no known problem today. Native would not make it noticeably faster.
- **Installer size**: smaller, since WebView2 is not needed (it ships with Windows 11 anyway).

What it costs: the editor. TipTap/ProseMirror is the biggest dependency in the app and has years of fixes for selection, IME, clipboard, undo, drag and drop and lists. A native app must build all of that, and make Thai text work (shaping, line breaking, cursor movement by cluster, IME). That is the project. Everything else in Raku is small.

## 2. Recommendation

Update 2026-12-18: the owner's goal is Windows, macOS and Linux with low RAM use. Tauri already runs on all three through each system's own webview, while a native rewrite would have to solve Thai text, IME and accessibility three times. That favours staying on Tauri and making it cross-platform; the Phase 0 spike below is no longer recommended. Otherwise, do not start the full rewrite directly. In order:

1. Cheap fixes first (section 3). They may close most of the startup gap and cost days, not months.
2. Run Phase 0, a time-boxed spike that answers only "can a native toolkit edit rich Thai text acceptably". Stop there if not.
3. Continue to Phase 1 onward only if the spike passes and the measured gain (section 7) is worth the maintenance of a second app during the transition.

## 3. Cheaper alternatives to try first

- Load note content on demand instead of for all notes at startup (the sidebar needs only title, folder and dates).
- Remove dependencies nothing imports: a search of `src` finds no import of `html2canvas`, `jspdf`, `@tauri-apps/api` or `@tauri-apps/plugin-opener`.
- Re-run `bench/startup.ps1` after each change and compare with the table above.

If settled time drops under about 1 s, the remaining argument for native is memory only.

## 4. Scope: what must be rebuilt

From the current code:

- Notes and folders: sidebar tree, drag and drop, rename, delete, active note, autosave (delay is a setting), manual save with Ctrl+S.
- Editor: paragraphs, headings, bold, italic, underline, strike, inline code, code block, blockquote, horizontal rule, bullet, ordered and task lists, highlight (multicolour), text colour, 13 font families, 6 font sizes, images (paste, drop, resize, saved to the `images` folder), placeholder, Ctrl+Enter behaviour, toolbar with live state and hide/show (Ctrl+Shift+T).
- Command palette (Ctrl+K) with title-first ranked content search and snippets.
- Settings: paper width, zoom, UI scale, spellcheck, reduce motion, autosave delay; 9 themes, each with a dark mode.
- Export: Markdown, ZIP with images, PDF. Backup and restore (ZIP).
- Focus timer with confetti, update check and install, error screen, bundled fonts (Google Sans, LINE Seed Sans TH), web fonts for the other toolbar choices.

## 5. Architecture

A Cargo workspace with a hard split so most code is testable without a window:

- `raku-core` (no UI): document model, TipTap JSON reader and writer, SQLite access with the same migrations, search, backup, image store, settings. Pure Rust, unit tested.
- `raku-editor`: layout, selection, commands, undo, IME bridge, rendering of the document. Depends on core and a text layout library only.
- `raku-app`: windows, sidebar, header, palette, settings, theming, updater, installer.

Rules that protect users:

- **Same data, both ways.** Keep the existing SQLite schema, the TipTap JSON in `content`, the app data directory, the `images` folder and the backup ZIP format. The native app opens existing notes with no import step, and the Tauri app can still open what the native app saves, so users can roll back.
- Unknown TipTap nodes and attributes must round trip unchanged (preserve them in the model), so a note edited natively never loses data the old editor wrote.
- Keep the Tauri minisign key and the `update.json` format so existing installs can update straight into the native build; verify signatures with the `minisign-verify` crate.

Toolkit: not chosen. Candidates to evaluate in the spike are iced (cosmic-text shaping), Slint, egui, and a custom renderer over `wgpu` plus cosmic-text or parley. Judge them on Thai shaping and IME first, widgets second. My knowledge of their current Thai and IME support may be out of date, so treat this list as untested.

## 6. Phases

Each phase ends with something testable and a go or no-go.

**Phase 0: spike, about 2 weeks.** A window that edits a rich-text document with Thai and English mixed, in the shortlisted toolkits. Must show: correct Thai shaping and tone marks, cursor and selection moving by grapheme cluster, word selection and line breaking for Thai (ICU4X segmenter), Windows IME composition (Thai and Japanese), copy and paste with formatting, undo and redo, a 20,000-word document scrolling smoothly. Also measure idle memory and time to window. No-go if any of the Thai or IME items cannot be made to work.

**Phase 1: core, about 3 to 4 weeks.** `raku-core`. Parse and write every note in a copy of a real database and in the `bench/data.ts` corpus, and check the output re-opens identically in the current app. Port the logic tests (`noteSearch`, `noteUtils`, `backup`, `db`, `imageSize`, `settings`, migrations). Gate: round trip of the whole corpus is lossless.

**Phase 2: shell, about 3 weeks.** Window, sidebar with folders, header and breadcrumb, command palette, settings, 9 themes with dark mode, bundled fonts, the other toolbar fonts bundled (no Google Fonts without a WebView). Notes open and save, plain text editing only.

**Phase 3: editor features, about 6 to 10 weeks.** Marks, headings, lists, task lists, quotes, code, images with resize, highlight, colour, font and size, toolbar state, keyboard shortcuts, drag and drop, spellcheck (Windows spell checking API). This is the largest and least predictable phase.

**Phase 4: export, backup, extras, about 3 weeks.** Markdown and ZIP export, PDF export with embedded Thai fonts (today's export is a hand-written, text-only, one-page PDF; use a Rust PDF library and the document model), backup and restore, focus timer and confetti, error screen, auto-update, installer (cargo-packager or WiX), CI on Windows.

**Phase 5: beta, about 4 weeks.** Ship as a separate installer beside the Tauri app, collect crash and data-loss reports, fix. Release as a major version only when no data loss has been reported and the section 7 targets are met. Keep the Tauri branch maintained until then.

Rough total: 5 to 7 months of full-time work for one experienced Rust developer, more if part-time. This is a low-confidence estimate; Phase 0 should replace it with a better one.

## 7. How we decide it worked

Measure the Tauri app and the native app on the same machine with the same notes, using `bench/startup.ps1` (adapted to the new exe) and the logic benchmark:

- Window shown, settled time, idle memory (all processes).
- Time to open a 20,000-word note, and key-to-screen latency while typing in it.
- Data safety: the whole corpus round trips; no note changes when only opened.

Targets to agree before Phase 1: for example settled under 500 ms and idle memory under 80 MB, with typing latency no worse than today. If the cheap fixes in section 3 already reach the startup target, only memory remains to justify the rewrite.

## 8. Risks

| Risk | Effect | Mitigation |
|---|---|---|
| Thai shaping, line breaking, cursor movement | Core feature broken for the main user base | Phase 0 gate; ICU4X segmenter; test with real Thai notes |
| IME composition | Cannot type Thai or CJK reliably | Phase 0 gate on Windows IME |
| Accessibility | A WebView gives screen reader support for free; most native toolkits give little | Check AccessKit support in the chosen toolkit during the spike |
| Spellcheck, context menus, drag and drop | Features users have today disappear | List in Phase 3 acceptance; use Windows APIs |
| Data loss from the new serializer | Worst possible failure | Lossless round trip, unknown-node preservation, backup before first open, beta period |
| Two apps to maintain | Slows both | Freeze Tauri features once Phase 3 starts; bug fixes only |
| Platform | The repo builds on Windows only today; macOS or Linux would add work in every phase | Decide the platform list up front |

## 9. Questions for the owner

- What is the goal: lower memory, faster startup, or a native look and feel? The answer decides whether section 3 is enough.
- Platforms: answered, macOS, Windows and Linux (see the update in section 2).
- Is a second app to maintain during the transition acceptable, and is there a deadline?
- Any toolkit preference or experience?
