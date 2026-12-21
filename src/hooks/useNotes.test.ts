// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";

const execute = vi.fn();
const doc = (text: string) =>
  JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
const original = doc("hello");

vi.mock("@tauri-apps/plugin-sql", () => ({ default: class {} }));
vi.mock("../services/db", () => ({
  initDatabase: async () => ({
    db: { execute: (...args: unknown[]) => execute(...args) },
    notes: [{ id: "n1", title: "hello", content: original, createdAt: 0, updatedAt: 1, tags: ["old"] }],
    folders: [],
    activeNoteId: "n1",
  }),
}));

import { useNotes } from "./useNotes";

const setup = async () => {
  const hook = renderHook(() => useNotes());
  await waitFor(() => expect(hook.result.current.isLoaded).toBe(true));
  // the note list reaches notesRef through an effect after the load
  await waitFor(() => expect(hook.result.current.notes).toHaveLength(1));
  return hook;
};

beforeEach(() => {
  execute.mockReset();
  execute.mockResolvedValue(undefined);
});

describe("updateNote result", () => {
  it("returns true and writes when the content changed", async () => {
    const { result } = await setup();
    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.updateNote("n1", doc("changed"));
    });
    expect(ok).toBe(true);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute.mock.calls[0][0]).toContain("UPDATE notes");
    expect(result.current.saveError).toBeNull();
  });

  it("returns true without writing when nothing changed", async () => {
    const { result } = await setup();
    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.updateNote("n1", original);
    });
    expect(ok).toBe(true);
    expect(execute).not.toHaveBeenCalled();
  });

  it("returns false and reports the error when the write fails", async () => {
    execute.mockRejectedValue(new Error("disk full"));
    const { result } = await setup();
    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.updateNote("n1", doc("changed"));
    });
    expect(ok).toBe(false);
    expect(result.current.saveError).toContain("Could not save note");
  });

  it("returns false for a note that does not exist", async () => {
    const { result } = await setup();
    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.updateNote("missing", doc("x"));
    });
    expect(ok).toBe(false);
    expect(execute).not.toHaveBeenCalled();
  });
});

describe("setTags", () => {
  it("writes the cleaned list as JSON, without touching the edit time", async () => {
    const { result } = await setup();
    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.setTags("n1", [" #docker ", "สรุป ประชุม", "Docker", ""]);
    });
    expect(ok).toBe(true);
    expect(result.current.notes[0].tags).toEqual(["docker", "สรุป ประชุม"]);
    expect(result.current.notes[0].updatedAt).toBe(1);
    expect(execute).toHaveBeenCalledTimes(1);
    const [sql, params] = execute.mock.calls[0];
    expect(sql).toBe("UPDATE notes SET tags = $1 WHERE id = $2");
    expect(params).toEqual([JSON.stringify(["docker", "สรุป ประชุม"]), "n1"]);
    expect(result.current.saveError).toBeNull();
  });

  it("writes nothing when the tags did not change", async () => {
    const { result } = await setup();
    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.setTags("n1", [" old "]);
    });
    expect(ok).toBe(true);
    expect(execute).not.toHaveBeenCalled();
  });

  it("can remove every tag", async () => {
    const { result } = await setup();
    await act(async () => {
      await result.current.setTags("n1", []);
    });
    expect(result.current.notes[0].tags).toEqual([]);
    expect(execute.mock.calls[0][1]).toEqual(["[]", "n1"]);
  });

  it("reports a failed write and puts the old tags back", async () => {
    execute.mockRejectedValue(new Error("disk full"));
    const { result } = await setup();
    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.setTags("n1", ["new"]);
    });
    expect(ok).toBe(false);
    expect(result.current.saveError).toContain("Could not save tags");
    expect(result.current.notes[0].tags).toEqual(["old"]);
  });

  it("returns false for a note that does not exist", async () => {
    const { result } = await setup();
    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.setTags("missing", ["x"]);
    });
    expect(ok).toBe(false);
    expect(execute).not.toHaveBeenCalled();
  });
});
