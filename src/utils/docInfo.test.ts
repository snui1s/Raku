// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { Editor } from "@tiptap/core";
import { createEditorExtensions } from "./editorExtensions";
import { outlineOf, statsOf } from "./docInfo";

let editor: Editor | null = null;
const make = (html: string) => {
  editor = new Editor({ extensions: createEditorExtensions(), content: html });
  return editor;
};
afterEach(() => {
  editor?.destroy();
  editor = null;
});

describe("outlineOf", () => {
  it("lists the headings in order with their level and text", () => {
    const e = make("<h1>Title</h1><p>text</p><h2>First</h2><p>more</p><h3>Deep</h3>");
    expect(outlineOf(e.getJSON()).map(({ level, text }) => ({ level, text }))).toEqual([
      { level: 1, text: "Title" },
      { level: 2, text: "First" },
      { level: 3, text: "Deep" },
    ]);
  });

  it("gives positions that point at the heading nodes of a real document", () => {
    const e = make("<p>intro</p><h2>Alpha</h2><ul><li><p>item</p></li></ul><h2>Beta</h2><blockquote><h3>Quoted</h3></blockquote>");
    const items = outlineOf(e.getJSON());
    expect(items).toHaveLength(3);
    for (const item of items) {
      const node = e.state.doc.nodeAt(item.pos);
      expect(node?.type.name).toBe("heading");
      expect(node?.textContent).toBe(item.text);
    }
  });

  it("counts images and other leaf nodes when working out positions", () => {
    const e = make('<p>a<br>b</p><img src="local-image:x.png"><hr><h2>After</h2>');
    const [item] = outlineOf(e.getJSON());
    expect(e.state.doc.nodeAt(item.pos)?.textContent).toBe("After");
  });

  it("keeps text that has marks inside a heading", () => {
    const e = make("<h2>Hello <strong>bold</strong> and <em>soft</em></h2>");
    expect(outlineOf(e.getJSON())[0].text).toBe("Hello bold and soft");
  });

  it("handles Thai headings", () => {
    const e = make("<h2>สรุปประชุมทีม</h2><h2>การตัดสินใจ</h2>");
    const items = outlineOf(e.getJSON());
    expect(items.map((i) => i.text)).toEqual(["สรุปประชุมทีม", "การตัดสินใจ"]);
    expect(e.state.doc.nodeAt(items[1].pos)?.textContent).toBe("การตัดสินใจ");
  });

  it("skips headings that have no text", () => {
    const e = make("<h2></h2><h2>Real</h2>");
    expect(outlineOf(e.getJSON()).map((i) => i.text)).toEqual(["Real"]);
  });

  it.each([null, undefined, 42, "text", [], {}, { type: "doc" }, { type: "doc", content: [] }])(
    "returns nothing for %j",
    (input) => {
      expect(outlineOf(input)).toEqual([]);
    }
  );
});

describe("statsOf", () => {
  it("counts words and characters", () => {
    expect(statsOf("hello big world")).toEqual({ words: 3, chars: 15 });
  });

  it("is zero for empty or blank text", () => {
    expect(statsOf("")).toEqual({ words: 0, chars: 0 });
    expect(statsOf("  \n \n")).toEqual({ words: 0, chars: 3 });
  });

  it("does not count the line breaks between blocks as characters", () => {
    expect(statsOf("ab\n\ncd")).toEqual({ words: 2, chars: 4 });
  });

  it("splits Thai text, which has no spaces, into words", () => {
    expect(statsOf("ประชุมทีมประจำสัปดาห์").words).toBeGreaterThan(1);
  });

  it("counts a Thai letter with its vowel and tone marks as separate characters, the way an editor does", () => {
    expect(statsOf("ที่").chars).toBe(3);
  });

  it("counts mixed Thai and English", () => {
    const { words } = statsOf("Deploy ทุกคืนเวลา 02:00 ok");
    expect(words).toBeGreaterThanOrEqual(4);
  });

  it("counts an emoji as one character", () => {
    expect(statsOf("a😀b").chars).toBe(3);
  });
});
