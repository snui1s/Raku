// Which notes are open in tabs and panes. Pure, so it can be unit tested; the app keeps it
// in a reducer and saves it with serializeWorkspace.

export type Layout = "single" | "cols" | "rows";
// A pane shows a note id, or nothing (null) when no tab is left for it
export type PaneNote = string | null;

export interface Workspace {
  tabs: string[]; // every open note, in opening order
  pinned: string[]; // subset of tabs; shown first and without a close button
  panes: [PaneNote, PaneNote];
  active: 0 | 1; // focused pane
  layout: Layout;
  ratio: number; // size of the first pane, 0.2 to 0.8
}

export type WorkspaceAction =
  | { type: "open"; id: string; target?: 0 | 1 }
  | { type: "close"; id: string } // also used when the note itself was deleted
  | { type: "pin"; id: string }
  | { type: "layout"; layout: Layout }
  | { type: "swap" }
  | { type: "ratio"; ratio: number }
  | { type: "focus"; pane: 0 | 1 }
  | { type: "replace"; workspace: Workspace }; // used once the notes have loaded

export const WORKSPACE_KEY = "raku-workspace";
export const RATIO_MIN = 0.2;
export const RATIO_MAX = 0.8;

const LAYOUTS: readonly Layout[] = ["single", "cols", "rows"];

const clampRatio = (r: number): number => Math.min(RATIO_MAX, Math.max(RATIO_MIN, r));

export const defaultWorkspace = (noteId: string): Workspace => ({
  tabs: noteId ? [noteId] : [],
  pinned: [],
  panes: [noteId || null, null],
  active: 0,
  layout: "single",
  ratio: 0.5,
});

export const orderedTabs = (w: Workspace): string[] => [
  ...w.tabs.filter((t) => w.pinned.includes(t)),
  ...w.tabs.filter((t) => !w.pinned.includes(t)),
];

// First tab (in display order) that the other pane is not already showing
const pickFree = (w: Workspace, other: PaneNote): PaneNote =>
  orderedTabs(w).find((t) => t !== other) ?? null;

// The tab nearest to where a closed tab was, the one after it first, like a browser does.
// `at` is the index the closed tab had in the display order.
const pickNear = (w: Workspace, at: number, other: PaneNote): PaneNote => {
  const order = orderedTabs(w);
  const distance = (i: number) => (i >= at ? i - at : at - i - 0.5);
  const candidates = order.map((id, i) => ({ id, d: distance(i) })).filter((c) => c.id !== other);
  candidates.sort((a, b) => a.d - b.d);
  return candidates[0]?.id ?? null;
};

export function workspaceReducer(w: Workspace, a: WorkspaceAction): Workspace {
  switch (a.type) {
    case "open": {
      const tabs = w.tabs.includes(a.id) ? w.tabs : [...w.tabs, a.id];
      const shownAt = w.panes.indexOf(a.id);

      if (w.layout === "single") {
        // Only pane 0 is visible; a note that only the hidden pane shows comes forward
        const second = shownAt === 1 ? w.panes[0] : w.panes[1];
        return { ...w, tabs, panes: [a.id, second], active: 0 };
      }
      if (shownAt !== -1) return { ...w, tabs, active: shownAt as 0 | 1 };

      const target = a.target ?? w.active;
      const panes: [PaneNote, PaneNote] = [w.panes[0], w.panes[1]];
      panes[target] = a.id;
      return { ...w, tabs, panes, active: target };
    }

    case "close": {
      if (!w.tabs.includes(a.id) && !w.panes.includes(a.id)) return w;
      const at = orderedTabs(w).indexOf(a.id);
      const next: Workspace = {
        ...w,
        tabs: w.tabs.filter((t) => t !== a.id),
        pinned: w.pinned.filter((t) => t !== a.id),
      };
      const panes: [PaneNote, PaneNote] = [w.panes[0], w.panes[1]];
      for (const i of [0, 1] as const) {
        if (panes[i] === a.id) panes[i] = pickNear(next, Math.max(at, 0), panes[1 - i] === a.id ? null : panes[1 - i]);
      }
      // The pane that was refilled must not duplicate the other one
      if (panes[0] !== null && panes[0] === panes[1]) panes[1] = null;
      const active = panes[w.active] === null && panes[1 - w.active] !== null ? ((1 - w.active) as 0 | 1) : w.active;
      return { ...next, panes, active };
    }

    case "pin": {
      if (!w.tabs.includes(a.id)) return w;
      const pinned = w.pinned.includes(a.id) ? w.pinned.filter((t) => t !== a.id) : [...w.pinned, a.id];
      return { ...w, pinned };
    }

    case "layout": {
      if (a.layout === "single") {
        const shown = w.panes[w.active];
        const other = w.panes[1 - w.active as 0 | 1];
        return { ...w, layout: "single", panes: [shown, other], active: 0 };
      }
      const second = w.panes[1] ?? pickFree(w, w.panes[0]);
      return { ...w, layout: a.layout, panes: [w.panes[0], second] };
    }

    case "swap":
      return { ...w, panes: [w.panes[1], w.panes[0]], active: (1 - w.active) as 0 | 1 };

    case "ratio":
      return Number.isFinite(a.ratio) ? { ...w, ratio: clampRatio(a.ratio) } : w;

    case "focus": {
      const active = w.layout === "single" ? 0 : a.pane;
      return active === w.active ? w : { ...w, active };
    }

    case "replace":
      return a.workspace;
  }
}

export const serializeWorkspace = (w: Workspace): string => JSON.stringify(w);

const strings = (v: unknown, known: Set<string>): string[] => {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) if (typeof x === "string" && known.has(x) && !out.includes(x)) out.push(x);
  return out;
};

// Reads what was saved, keeping only notes that still exist. Anything unusable gives the default.
export function loadWorkspace(raw: string | null, noteIds: string[], fallbackId: string): Workspace {
  const fallback = defaultWorkspace(fallbackId);
  if (!raw) return fallback;

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return fallback;
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return fallback;
  const r = data as Record<string, unknown>;

  const known = new Set(noteIds);
  const tabs = strings(r.tabs, known);
  const pinned = strings(r.pinned, known).filter((t) => tabs.includes(t));

  const rawPanes = Array.isArray(r.panes) ? r.panes : [];
  const paneId = (v: unknown): PaneNote => (typeof v === "string" && known.has(v) ? v : null);
  let first = paneId(rawPanes[0]);
  let second = paneId(rawPanes[1]);
  if (first !== null && first === second) second = null;
  for (const id of [first, second]) if (id !== null && !tabs.includes(id)) tabs.push(id);

  if (tabs.length === 0) return fallback;

  // A pane whose note is gone shows another open tab, like closing a tab does
  const layout = LAYOUTS.find((l) => l === r.layout) ?? "single";
  if (first === null) first = tabs.find((t) => t !== second) ?? second;
  if (second === null && layout !== "single") second = tabs.find((t) => t !== first) ?? null;
  const ratio = typeof r.ratio === "number" && Number.isFinite(r.ratio) ? clampRatio(r.ratio) : 0.5;
  const active = r.active === 1 ? 1 : 0;

  return { tabs, pinned, panes: [first, second], active, layout, ratio };
}
