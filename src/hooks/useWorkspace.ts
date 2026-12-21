import { useEffect, useReducer, useRef, type Dispatch } from "react";
import {
  WORKSPACE_KEY,
  defaultWorkspace,
  loadWorkspace,
  serializeWorkspace,
  workspaceReducer,
  type Workspace,
  type WorkspaceAction,
} from "../utils/workspace";

interface Options {
  noteIds: string[];
  // The note useNotes considers open. It changes when a note is selected, created or deleted.
  activeNoteId: string | null;
  selectNote: (id: string) => void;
  isLoaded: boolean;
}

/**
 * The open tabs and panes. useNotes keeps its own "active note"; the two are kept in step here:
 * - a note that becomes active (selected, created, or the fallback after a delete) gets a tab
 * - when the focused tab changes by closing a tab, that note becomes active
 * - tabs of deleted notes close, and the tabs are remembered between runs
 */
export function useWorkspace({ noteIds, activeNoteId, selectNote, isLoaded }: Options): {
  workspace: Workspace;
  dispatch: Dispatch<WorkspaceAction>;
  focusedId: string | null;
} {
  const [workspace, dispatch] = useReducer(workspaceReducer, undefined, () => defaultWorkspace(""));
  const ready = useRef(false);
  const idsKey = noteIds.join("\n");
  const idsRef = useRef(noteIds);
  idsRef.current = noteIds;
  const selectRef = useRef(selectNote);
  selectRef.current = selectNote;

  const focusedId = workspace.panes[workspace.active];
  const seen = useRef<{ active: string | null; focused: string | null }>({ active: null, focused: null });

  // Once the notes are there: restore what was saved, and make sure the active note is open
  useEffect(() => {
    if (!isLoaded || ready.current) return;
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(WORKSPACE_KEY);
    } catch {
      // storage can be unavailable
    }
    let loaded = loadWorkspace(raw, idsRef.current, activeNoteId ?? "");
    if (activeNoteId) loaded = workspaceReducer(loaded, { type: "open", id: activeNoteId });
    ready.current = true;
    seen.current = { active: activeNoteId, focused: loaded.panes[loaded.active] };
    dispatch({ type: "replace", workspace: loaded });
  }, [isLoaded, activeNoteId]);

  // Keep the active note and the focused tab together. Whichever changed since last time leads.
  useEffect(() => {
    if (!ready.current) return;
    const before = seen.current;
    if (activeNoteId !== before.active) {
      if (activeNoteId && activeNoteId !== focusedId) dispatch({ type: "open", id: activeNoteId });
    } else if (focusedId !== before.focused) {
      if (focusedId && focusedId !== activeNoteId) selectRef.current(focusedId);
    }
    seen.current = { active: activeNoteId, focused: focusedId };
  }, [activeNoteId, focusedId]);

  // A deleted note closes its tab
  useEffect(() => {
    if (!ready.current) return;
    const known = new Set(idsRef.current);
    for (const id of workspace.tabs) if (!known.has(id)) dispatch({ type: "close", id });
  }, [idsKey, workspace.tabs]);

  useEffect(() => {
    if (!ready.current) return;
    try {
      localStorage.setItem(WORKSPACE_KEY, serializeWorkspace(workspace));
    } catch {
      // not saving the tabs is not worth a message
    }
  }, [workspace]);

  return { workspace, dispatch, focusedId };
}
