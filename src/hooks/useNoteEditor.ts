import { useCallback, useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { useEditorConfig } from "./useEditorConfig";
import type { Note } from "./useNotes";

interface Options {
  // Saves a note; resolves to false when it could not be saved (see useNotes.updateNote)
  updateNote: (id: string, content: string) => Promise<boolean>;
  delay: number; // ms of quiet before an edit is saved
  spellcheck?: boolean;
  autofocus?: boolean;
}

// Editors that are mounted. The window flushes all of them when it closes.
const mounted = new Set<() => Promise<boolean>>();

export async function flushAllEditors(): Promise<boolean> {
  const results = await Promise.all([...mounted].map((save) => save()));
  return results.every(Boolean);
}

/**
 * One Tiptap editor that shows one note and saves its own edits.
 * - loads the note when its id changes (and saves the pending edit of the note it leaves)
 * - saves `delay` ms after the last keystroke
 * - `flush()` saves right now; unmounting with an unsaved edit saves it too
 */
export function useNoteEditor(
  note: Note | null,
  opts: Options
): { editor: Editor | null; dirty: boolean; flush: () => Promise<boolean> } {
  const editor = useEditorConfig({ autofocus: opts.autofocus });
  const [dirty, setDirtyState] = useState(false);
  const dirtyRef = useRef(false);
  const shownId = useRef<string | null>(null); // note the editor currently holds
  const timer = useRef<number | null>(null);
  const edits = useRef(0); // counts edits, to tell whether more was typed while a save ran

  const optsRef = useRef(opts);
  useEffect(() => {
    optsRef.current = opts;
  });

  const setDirty = useCallback((v: boolean) => {
    dirtyRef.current = v;
    setDirtyState(v);
  }, []);

  const clearTimer = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const save = useCallback(async (): Promise<boolean> => {
    clearTimer();
    const id = shownId.current;
    if (!editor || !id) return true;
    const seen = edits.current;
    // The content is read before the first await, so it is the text of this moment
    const ok = await optsRef.current.updateNote(id, JSON.stringify(editor.getJSON()));
    if (ok && edits.current === seen && shownId.current === id) setDirty(false);
    return ok;
  }, [editor, setDirty]);

  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  // Show the note, and save the edit of the note that is being left
  useEffect(() => {
    if (!editor) return;
    const id = note?.id ?? null;
    if (shownId.current === id) return; // same note: a new title or time must not touch the text

    if (dirtyRef.current && shownId.current) void save();
    clearTimer();
    shownId.current = id;

    let content: unknown = { type: "doc", content: [] };
    try {
      if (note?.content) content = JSON.parse(note.content);
    } catch {
      content = "";
    }
    // Loading a note is not an edit, so it must not start a save
    editor.commands.setContent(content as never, { emitUpdate: false });
    setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, note?.id]);

  // Save after a pause in typing
  useEffect(() => {
    if (!editor) return;
    const onUpdate = () => {
      edits.current += 1;
      setDirty(true);
      clearTimer();
      timer.current = window.setTimeout(() => void saveRef.current(), optsRef.current.delay);
    };
    editor.on("update", onUpdate);
    return () => {
      editor.off("update", onUpdate);
    };
  }, [editor, setDirty]);

  useEffect(() => {
    editor?.view.dom.setAttribute("spellcheck", String(opts.spellcheck ?? false));
  }, [editor, opts.spellcheck]);

  useEffect(() => {
    const flush = () => saveRef.current();
    mounted.add(flush);
    return () => {
      mounted.delete(flush);
      if (dirtyRef.current) void saveRef.current();
    };
  }, []);

  return { editor, dirty, flush: save };
}
