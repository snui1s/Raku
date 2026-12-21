// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from "vitest";
import { renderHook, act, waitFor, cleanup } from "@testing-library/react";
import type { Note } from "./useNotes";
import { flushAllEditors, useNoteEditor } from "./useNoteEditor";

const doc = (text: string) =>
  JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

const note = (id: string, text = "", over: Partial<Note> = {}): Note => ({
  id,
  title: id,
  content: text ? doc(text) : "",
  createdAt: 1,
  updatedAt: 1,
  tags: [],
  ...over,
});

const DELAY = 2000;
let updateNote: Mock<(id: string, content: string) => Promise<boolean>>;

const setup = async (n: Note | null) => {
  const hook = renderHook(({ n }: { n: Note | null }) => useNoteEditor(n, { updateNote, delay: DELAY }), {
    initialProps: { n },
  });
  await waitFor(() => expect(hook.result.current.editor).not.toBeNull());
  return hook;
};

const type = (hook: Awaited<ReturnType<typeof setup>>, text: string) =>
  act(() => {
    hook.result.current.editor!.chain().focus("end").insertContent(text).run();
  });

const savedText = (call: unknown[]) => JSON.parse(call[1] as string).content[0].content[0].text as string;

beforeEach(() => {
  updateNote = vi.fn<(id: string, content: string) => Promise<boolean>>().mockResolvedValue(true);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("loading", () => {
  it("shows the content of the note and does not save just for loading it", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const hook = await setup(note("a", "hello"));
    expect(hook.result.current.editor!.getText()).toBe("hello");
    expect(hook.result.current.dirty).toBe(false);
    await act(async () => void vi.advanceTimersByTime(DELAY * 2));
    expect(updateNote).not.toHaveBeenCalled();
  });

  it("starts empty for a note without content, and for content that cannot be read", async () => {
    const hook = await setup(note("a", "", { content: "{not json" }));
    expect(hook.result.current.editor!.getText()).toBe("");
  });

  it("has nothing to save without a note", async () => {
    const hook = await setup(null);
    await expect(hook.result.current.flush()).resolves.toBe(true);
    expect(updateNote).not.toHaveBeenCalled();
  });
});

describe("autosave", () => {
  it("saves once, after the delay, with the editor content", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const hook = await setup(note("a", "hello"));
    type(hook, " world");
    expect(hook.result.current.dirty).toBe(true);
    await act(async () => void vi.advanceTimersByTime(DELAY - 100));
    expect(updateNote).not.toHaveBeenCalled();
    await act(async () => void vi.advanceTimersByTime(200));
    expect(updateNote).toHaveBeenCalledTimes(1);
    expect(updateNote.mock.calls[0][0]).toBe("a");
    expect(savedText(updateNote.mock.calls[0])).toBe("hello world");
    await waitFor(() => expect(hook.result.current.dirty).toBe(false));
  });

  it("waits for a pause: edits within the delay save once", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const hook = await setup(note("a", "x"));
    type(hook, "1");
    await act(async () => void vi.advanceTimersByTime(DELAY - 500));
    type(hook, "2");
    await act(async () => void vi.advanceTimersByTime(DELAY - 500));
    expect(updateNote).not.toHaveBeenCalled();
    await act(async () => void vi.advanceTimersByTime(600));
    expect(updateNote).toHaveBeenCalledTimes(1);
    expect(savedText(updateNote.mock.calls[0])).toBe("x12");
  });

  it("stays dirty when saving fails, and when more was typed while it saved", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    updateNote.mockResolvedValue(false);
    const hook = await setup(note("a", "x"));
    type(hook, "1");
    await act(async () => void vi.advanceTimersByTime(DELAY + 10));
    expect(updateNote).toHaveBeenCalledTimes(1);
    expect(hook.result.current.dirty).toBe(true);

    let release: (v: boolean) => void = () => {};
    updateNote.mockImplementation(() => new Promise<boolean>((r) => (release = r)));
    type(hook, "b");
    await act(async () => void vi.advanceTimersByTime(DELAY + 10));
    expect(updateNote).toHaveBeenCalledTimes(2);
    type(hook, "2");
    await act(async () => release(true));
    expect(hook.result.current.dirty).toBe(true);
  });
});

describe("flush", () => {
  it("saves now and clears the pending timer", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const hook = await setup(note("a", "x"));
    type(hook, "1");
    let ok = false;
    await act(async () => {
      ok = await hook.result.current.flush();
    });
    expect(ok).toBe(true);
    expect(updateNote).toHaveBeenCalledTimes(1);
    expect(hook.result.current.dirty).toBe(false);
    await act(async () => void vi.advanceTimersByTime(DELAY * 2));
    expect(updateNote).toHaveBeenCalledTimes(1);
  });

  it("tells the caller when saving failed", async () => {
    updateNote.mockResolvedValue(false);
    const hook = await setup(note("a", "x"));
    type(hook, "1");
    let ok = true;
    await act(async () => {
      ok = await hook.result.current.flush();
    });
    expect(ok).toBe(false);
    expect(hook.result.current.dirty).toBe(true);
  });

  it("saves an edit that is still waiting when the editor goes away", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const hook = await setup(note("a", "x"));
    type(hook, "1");
    hook.unmount();
    expect(updateNote).toHaveBeenCalledTimes(1);
    expect(updateNote.mock.calls[0][0]).toBe("a");
    expect(savedText(updateNote.mock.calls[0])).toBe("x1");
  });

  it("does not save on unmount when nothing was edited", async () => {
    const hook = await setup(note("a", "x"));
    hook.unmount();
    expect(updateNote).not.toHaveBeenCalled();
  });

  it("flushAllEditors saves every editor that is mounted, for example when the window closes", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const one = await setup(note("a", "x"));
    const two = await setup(note("b", "y"));
    type(one, "1");
    type(two, "2");
    await act(async () => {
      await flushAllEditors();
    });
    expect(updateNote.mock.calls.map((c) => c[0]).sort()).toEqual(["a", "b"]);
  });
});

describe("switching notes", () => {
  it("saves the pending edit to the old note before showing the new one", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const hook = await setup(note("a", "first"));
    type(hook, "!");
    hook.rerender({ n: note("b", "second") });
    await waitFor(() => expect(hook.result.current.editor!.getText()).toBe("second"));
    expect(updateNote).toHaveBeenCalledTimes(1);
    expect(updateNote.mock.calls[0][0]).toBe("a");
    expect(savedText(updateNote.mock.calls[0])).toBe("first!");
    expect(hook.result.current.dirty).toBe(false);
    await act(async () => void vi.advanceTimersByTime(DELAY * 2));
    expect(updateNote).toHaveBeenCalledTimes(1);
  });

  it("does not save anything when switching without edits", async () => {
    const hook = await setup(note("a", "first"));
    hook.rerender({ n: note("b", "second") });
    await waitFor(() => expect(hook.result.current.editor!.getText()).toBe("second"));
    expect(updateNote).not.toHaveBeenCalled();
  });

  it("keeps the text when only the note's title or time changes", async () => {
    const hook = await setup(note("a", "first"));
    type(hook, "!");
    hook.rerender({ n: note("a", "first", { title: "renamed", updatedAt: 99 }) });
    expect(hook.result.current.editor!.getText()).toBe("first!");
  });
});
