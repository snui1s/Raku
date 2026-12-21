// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { Editor } from "@tiptap/core";
import { createEditorExtensions } from "./editorExtensions";
import { findMatches, getFindState } from "./findPlugin";

let editor: Editor | null = null;
const make = (html: string) => {
  editor = new Editor({ extensions: createEditorExtensions(), content: html });
  return editor;
};
afterEach(() => {
  editor?.destroy();
  editor = null;
});

// The text under each match, to keep the expectations readable
const found = (e: Editor, query: string) => findMatches(e.state.doc, query).map((m) => e.state.doc.textBetween(m.from, m.to));
const marked = (e: Editor) => Array.from(e.view.dom.querySelectorAll(".raku-find")).map((el) => el.textContent);
const current = (e: Editor) => e.view.dom.querySelector(".raku-find-current")?.textContent;

describe("findMatches", () => {
  it("finds every match, in order, at the right positions", () => {
    const e = make("<p>one two one</p><p>three one</p>");
    const matches = findMatches(e.state.doc, "one");
    expect(matches).toHaveLength(3);
    expect(matches.every((m) => e.state.doc.textBetween(m.from, m.to) === "one")).toBe(true);
    expect(matches[0].from).toBeLessThan(matches[1].from);
  });

  it("does not care about case", () => {
    const e = make("<p>Docker docker DOCKER</p>");
    expect(found(e, "docker")).toEqual(["Docker", "docker", "DOCKER"]);
    expect(found(e, "DoCkEr")).toHaveLength(3);
  });

  it("finds text that is split by formatting", () => {
    const e = make("<p>say hel<strong>lo wor</strong>ld now</p>");
    expect(found(e, "hello world")).toEqual(["hello world"]);
  });

  it("does not match across paragraphs, line breaks or images", () => {
    const e = make("<p>one</p><p>two</p><p>a<br>b</p>");
    expect(found(e, "onetwo")).toEqual([]);
    expect(found(e, "one two")).toEqual([]);
    expect(found(e, "ab")).toEqual([]);
    expect(found(e, "a b")).toEqual([]);
  });

  it("finds Thai text", () => {
    const e = make("<p>ประชุมทีมประจำสัปดาห์ และประชุมใหญ่</p>");
    expect(found(e, "ประชุม")).toEqual(["ประชุม", "ประชุม"]);
  });

  it("finds a letter with a mark however the mark was typed", () => {
    const composed = make("<p>caf\u00e9 table</p>"); // é as one character
    expect(found(composed, "cafe\u0301")).toEqual(["caf\u00e9"]); // typed as e and an accent
    composed.destroy();
    const decomposed = make("<p>cafe\u0301 table</p>");
    expect(found(decomposed, "caf\u00e9")).toEqual(["cafe\u0301"]);
  });

  it("does not count overlapping matches twice", () => {
    const e = make("<p>aaaa</p>");
    expect(found(e, "aa")).toEqual(["aa", "aa"]);
  });

  it("finds text inside code blocks, lists and headings", () => {
    const e = make("<h2>Deploy now</h2><ul><li><p>deploy later</p></li></ul><pre><code>deploy --all</code></pre>");
    expect(found(e, "deploy")).toHaveLength(3);
  });

  it("has no matches for an empty query or text that is not there", () => {
    const e = make("<p>hello</p>");
    expect(findMatches(e.state.doc, "")).toEqual([]);
    expect(found(e, "xyz")).toEqual([]);
  });

  it("treats the query as plain text, not as a pattern", () => {
    const e = make("<p>a.c abc (x) [y] a+b</p>");
    expect(found(e, "a.c")).toEqual(["a.c"]);
    expect(found(e, "(x)")).toEqual(["(x)"]);
    expect(found(e, "[y]")).toEqual(["[y]"]);
    expect(found(e, "a+b")).toEqual(["a+b"]);
  });
});

describe("find in the editor", () => {
  it("marks every match and the current one", () => {
    const e = make("<p>one two one three one</p>");
    e.commands.setFindQuery("one");
    expect(marked(e)).toEqual(["one", "one", "one"]);
    expect(current(e)).toBe("one");
    expect(getFindState(e.state)).toMatchObject({ query: "one", current: 0 });
    expect(getFindState(e.state)?.matches).toHaveLength(3);
  });

  it("starts at the first match after the caret", () => {
    const e = make("<p>one two one three one</p>");
    e.commands.setTextSelection(10); // after the second 'one' starts
    e.commands.setFindQuery("one");
    expect(getFindState(e.state)?.current).toBe(2);
    e.commands.setTextSelection(e.state.doc.content.size - 1);
    e.commands.setFindQuery("one");
    expect(getFindState(e.state)?.current).toBe(0); // nothing after the caret: wrap to the first
  });

  it("moves to the next and previous match, and wraps around", () => {
    const e = make("<p>x a x b x</p>");
    e.commands.setTextSelection(1);
    e.commands.setFindQuery("x");
    const at = () => getFindState(e.state)?.current;
    expect(at()).toBe(0);
    e.commands.findNext();
    expect(at()).toBe(1);
    e.commands.findNext();
    e.commands.findNext();
    expect(at()).toBe(0);
    e.commands.findPrevious();
    expect(at()).toBe(2);
  });

  it("does nothing to move when there is nothing found", () => {
    const e = make("<p>hello</p>");
    e.commands.setFindQuery("zzz");
    expect(e.commands.findNext()).toBe(false);
    expect(marked(e)).toEqual([]);
  });

  it("clears the marks", () => {
    const e = make("<p>one one</p>");
    e.commands.setFindQuery("one");
    e.commands.clearFind();
    expect(marked(e)).toEqual([]);
    expect(getFindState(e.state)).toMatchObject({ query: "", matches: [] });
  });

  it("follows the text as it is edited", () => {
    const e = make("<p>one one</p>");
    e.commands.setFindQuery("one");
    expect(marked(e)).toHaveLength(2);
    e.chain().focus("end").insertContent(" one").run();
    expect(marked(e)).toHaveLength(3);
    e.commands.setContent("<p>nothing here</p>");
    expect(marked(e)).toEqual([]);
  });

  it("keeps the current match inside the range when matches go away", () => {
    const e = make("<p>x x x</p>");
    e.commands.setTextSelection(1);
    e.commands.setFindQuery("x");
    e.commands.findNext();
    e.commands.findNext();
    expect(getFindState(e.state)?.current).toBe(2);
    e.commands.setContent("<p>x</p>");
    expect(getFindState(e.state)?.current).toBe(0);
  });

  it("selects the current match when asked, so typing continues there", () => {
    const e = make("<p>aa bb aa</p>");
    e.commands.setTextSelection(1);
    e.commands.setFindQuery("bb");
    e.commands.selectFindMatch();
    const { from, to } = e.state.selection;
    expect(e.state.doc.textBetween(from, to)).toBe("bb");
  });

  it("changes nothing in the document", () => {
    const e = make("<p>one <strong>two</strong> one</p>");
    const before = JSON.stringify(e.getJSON());
    e.commands.setFindQuery("one");
    e.commands.findNext();
    e.commands.clearFind();
    expect(JSON.stringify(e.getJSON())).toBe(before);
    expect(e.getHTML()).not.toContain("raku-find");
  });
});
