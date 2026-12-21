import { describe, it, expect } from "vitest";
import {
  defaultWorkspace,
  loadWorkspace,
  orderedTabs,
  serializeWorkspace,
  workspaceReducer as reduce,
  type Workspace,
} from "./workspace";

const base = (over: Partial<Workspace> = {}): Workspace => ({
  tabs: ["a", "b", "c"],
  pinned: [],
  panes: ["a", "b"],
  active: 0,
  layout: "cols",
  ratio: 0.5,
  ...over,
});

describe("open", () => {
  it("adds a tab and shows the note in the focused pane", () => {
    const w = reduce(base(), { type: "open", id: "d" });
    expect(w.tabs).toEqual(["a", "b", "c", "d"]);
    expect(w.panes).toEqual(["d", "b"]);
    expect(w.active).toBe(0);
  });

  it("shows the note in the pane that was asked for", () => {
    const w = reduce(base(), { type: "open", id: "c", target: 1 });
    expect(w.panes).toEqual(["a", "c"]);
    expect(w.active).toBe(1);
  });

  it("does not duplicate a tab", () => {
    const w = reduce(base(), { type: "open", id: "c" });
    expect(w.tabs).toEqual(["a", "b", "c"]);
  });

  it("focuses the pane that already shows the note instead of showing it twice", () => {
    const w = reduce(base(), { type: "open", id: "b" });
    expect(w.panes).toEqual(["a", "b"]);
    expect(w.active).toBe(1);
  });

  it("always uses the first pane when there is only one", () => {
    const w = reduce(base({ layout: "single", active: 0 }), { type: "open", id: "c", target: 1 });
    expect(w.panes[0]).toBe("c");
    expect(w.active).toBe(0);
  });

  it("brings a note that only the hidden pane shows into view", () => {
    const w = reduce(base({ layout: "single" }), { type: "open", id: "b" });
    expect(w.panes).toEqual(["b", "a"]);
    expect(w.active).toBe(0);
  });

  it("fills an empty workspace", () => {
    const w = reduce(defaultWorkspace(""), { type: "open", id: "x" });
    expect(w.tabs).toEqual(["x"]);
    expect(w.panes[0]).toBe("x");
  });
});

describe("close", () => {
  it("removes the tab", () => {
    const w = reduce(base(), { type: "close", id: "c" });
    expect(w.tabs).toEqual(["a", "b"]);
    expect(w.panes).toEqual(["a", "b"]);
  });

  it("replaces a pane that showed the closed note with another tab", () => {
    const w = reduce(base(), { type: "close", id: "a" });
    expect(w.tabs).toEqual(["b", "c"]);
    expect(w.panes).toEqual(["c", "b"]);
  });

  it("picks the tab after the closed one, like a browser", () => {
    const w = reduce(base({ tabs: ["a", "b", "c", "d"], panes: ["b", "a"], active: 0 }), { type: "close", id: "b" });
    expect(w.panes[0]).toBe("c");
  });

  it("picks the tab before it when the closed one was last", () => {
    const w = reduce(base({ tabs: ["a", "b", "c", "d"], panes: ["d", "a"], active: 0 }), { type: "close", id: "d" });
    expect(w.panes[0]).toBe("c");
  });

  it("leaves the pane empty when no other tab is free", () => {
    const w = reduce(base({ tabs: ["a", "b"] }), { type: "close", id: "a" });
    expect(w.panes).toEqual([null, "b"]);
    expect(w.active).toBe(1);
  });

  it("leaves an empty workspace after the last tab", () => {
    const w = reduce(base({ tabs: ["a"], panes: ["a", null], layout: "single" }), { type: "close", id: "a" });
    expect(w.tabs).toEqual([]);
    expect(w.panes).toEqual([null, null]);
  });

  it("also forgets the pin", () => {
    const w = reduce(base({ pinned: ["a"] }), { type: "close", id: "a" });
    expect(w.pinned).toEqual([]);
  });

  it("ignores a note that is not open", () => {
    const w = base();
    expect(reduce(w, { type: "close", id: "zzz" })).toEqual(w);
  });
});

describe("pin", () => {
  it("moves the tab to the front of the ordered tabs and back", () => {
    const pinned = reduce(base(), { type: "pin", id: "c" });
    expect(orderedTabs(pinned)).toEqual(["c", "a", "b"]);
    const unpinned = reduce(pinned, { type: "pin", id: "c" });
    expect(orderedTabs(unpinned)).toEqual(["a", "b", "c"]);
  });

  it("does not pin a note that has no tab", () => {
    expect(reduce(base(), { type: "pin", id: "zzz" }).pinned).toEqual([]);
  });
});

describe("layout", () => {
  it("fills the second pane when splitting from one pane", () => {
    const w = reduce(base({ layout: "single", panes: ["a", null] }), { type: "layout", layout: "cols" });
    expect(w.layout).toBe("cols");
    expect(w.panes).toEqual(["a", "b"]);
  });

  it("keeps the second pane empty when there is no other tab", () => {
    const w = reduce(base({ layout: "single", tabs: ["a"], panes: ["a", null] }), { type: "layout", layout: "rows" });
    expect(w.panes).toEqual(["a", null]);
  });

  it("shows the focused note when going back to one pane", () => {
    const w = reduce(base({ active: 1 }), { type: "layout", layout: "single" });
    expect(w.panes[0]).toBe("b");
    expect(w.active).toBe(0);
  });

  it("swaps the panes and keeps the focus on the same note", () => {
    const w = reduce(base({ active: 0 }), { type: "swap" });
    expect(w.panes).toEqual(["b", "a"]);
    expect(w.active).toBe(1);
  });

  it("clamps the split ratio", () => {
    expect(reduce(base(), { type: "ratio", ratio: 0.05 }).ratio).toBe(0.2);
    expect(reduce(base(), { type: "ratio", ratio: 3 }).ratio).toBe(0.8);
    expect(reduce(base(), { type: "ratio", ratio: 0.35 }).ratio).toBe(0.35);
  });

  it("ignores a ratio that is not a number", () => {
    expect(reduce(base({ ratio: 0.4 }), { type: "ratio", ratio: Number.NaN }).ratio).toBe(0.4);
  });

  it("gives back the same workspace when the pane already has the focus", () => {
    const w = base({ active: 1 });
    expect(reduce(w, { type: "focus", pane: 1 })).toBe(w);
  });

  it("only focuses a pane that is on screen", () => {
    expect(reduce(base(), { type: "focus", pane: 1 }).active).toBe(1);
    expect(reduce(base({ layout: "single" }), { type: "focus", pane: 1 }).active).toBe(0);
  });
});

describe("replace", () => {
  it("swaps in a whole workspace", () => {
    const next = base({ tabs: ["z"], panes: ["z", null], layout: "single" });
    expect(reduce(base(), { type: "replace", workspace: next })).toBe(next);
  });
});

describe("loadWorkspace", () => {
  const ids = ["a", "b", "c"];

  it("starts with the fallback note when nothing was saved", () => {
    expect(loadWorkspace(null, ids, "b")).toEqual(defaultWorkspace("b"));
  });

  it.each(["", "{broken", "[]", "null", '"text"', "42"])("starts fresh for %j", (raw) => {
    expect(loadWorkspace(raw, ids, "a")).toEqual(defaultWorkspace("a"));
  });

  it("restores a saved workspace", () => {
    const saved = base({ pinned: ["c"], layout: "rows", ratio: 0.3, active: 1 });
    expect(loadWorkspace(serializeWorkspace(saved), ids, "a")).toEqual(saved);
  });

  it("drops notes that no longer exist", () => {
    const saved = base({ tabs: ["a", "gone", "b"], pinned: ["gone", "a"], panes: ["gone", "b"] });
    const w = loadWorkspace(serializeWorkspace(saved), ids, "a");
    expect(w.tabs).toEqual(["a", "b"]);
    expect(w.pinned).toEqual(["a"]);
    expect(w.panes).toEqual(["a", "b"]);
  });

  it("never shows one note in both panes", () => {
    const w = loadWorkspace(JSON.stringify({ ...base(), panes: ["a", "a"] }), ids, "a");
    expect(w.panes[0]).toBe("a");
    expect(w.panes[1]).not.toBe("a");
  });

  it("falls back to the default values for fields with the wrong type", () => {
    const w = loadWorkspace(JSON.stringify({ ...base(), layout: "grid", ratio: "wide", active: 7 }), ids, "a");
    expect(w.layout).toBe("single");
    expect(w.ratio).toBe(0.5);
    expect(w.active).toBe(0);
  });

  it("clamps a saved ratio", () => {
    expect(loadWorkspace(JSON.stringify({ ...base(), ratio: 9 }), ids, "a").ratio).toBe(0.8);
  });

  it("is empty when there are no notes at all", () => {
    expect(loadWorkspace(null, [], "")).toEqual(defaultWorkspace(""));
    expect(defaultWorkspace("").panes).toEqual([null, null]);
  });

  it("puts a note that a pane shows into the tabs", () => {
    const w = loadWorkspace(JSON.stringify({ ...base(), tabs: ["a"], panes: ["a", "b"] }), ids, "a");
    expect(w.tabs).toContain("b");
  });
});
