// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { applyLink, currentHref, hrefToOpen, normalizeHref, removeLink } from "./link";

describe("normalizeHref", () => {
  it("keeps an address that already has an allowed scheme", () => {
    expect(normalizeHref("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
    expect(normalizeHref("http://example.com")).toBe("http://example.com");
    expect(normalizeHref("mailto:me@example.com")).toBe("mailto:me@example.com");
    expect(normalizeHref("tel:+66123456")).toBe("tel:+66123456");
  });

  it("adds https:// to a bare address and mailto: to an email", () => {
    expect(normalizeHref("example.com")).toBe("https://example.com");
    expect(normalizeHref("www.example.com/path")).toBe("https://www.example.com/path");
    expect(normalizeHref("me@example.com")).toBe("mailto:me@example.com");
    expect(normalizeHref("localhost:3000")).toBe("https://localhost:3000");
  });

  it("ignores spaces around it", () => {
    expect(normalizeHref("  example.com  ")).toBe("https://example.com");
  });

  it("refuses an empty address, one with spaces, and schemes that can run code or read files", () => {
    expect(normalizeHref("")).toBeNull();
    expect(normalizeHref("   ")).toBeNull();
    expect(normalizeHref("not a link")).toBeNull();
    expect(normalizeHref("javascript:alert(1)")).toBeNull();
    expect(normalizeHref("JavaScript:alert(1)")).toBeNull();
    expect(normalizeHref("data:text/html,<b>x</b>")).toBeNull();
    expect(normalizeHref("file:///C:/secret.txt")).toBeNull();
  });
});

describe("hrefToOpen", () => {
  const click = (html: string, init: MouseEventInit) => {
    const host = document.createElement("div");
    host.innerHTML = html;
    document.body.appendChild(host);
    let result: string | null = null;
    host.addEventListener("click", (e) => {
      result = hrefToOpen(e);
    });
    (host.querySelector("a, span") as HTMLElement).dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0, ...init }));
    host.remove();
    return result;
  };

  it("gives the address for a Ctrl click or a Cmd click on a link, also on text inside it", () => {
    expect(click(`<a href="https://example.com">x</a>`, { ctrlKey: true })).toBe("https://example.com");
    expect(click(`<a href="https://example.com">x</a>`, { metaKey: true })).toBe("https://example.com");
    expect(click(`<a href="https://example.com"><span>x</span></a>`, { ctrlKey: true })).toBe("https://example.com");
  });

  it("gives nothing for a plain click, which only puts the caret in the link", () => {
    expect(click(`<a href="https://example.com">x</a>`, {})).toBeNull();
  });

  it("gives nothing off a link, for another button, or for an address that is not allowed", () => {
    expect(click(`<span>x</span>`, { ctrlKey: true })).toBeNull();
    expect(click(`<a href="https://example.com">x</a>`, { ctrlKey: true, button: 2 })).toBeNull();
    expect(click(`<a href="javascript:alert(1)">x</a>`, { ctrlKey: true })).toBeNull();
  });
});

describe("links in a note", () => {
  let editor: Editor;
  const make = (html: string) => {
    editor = new Editor({ extensions: [StarterKit], content: html });
    return editor;
  };
  afterEach(() => editor?.destroy());

  it("puts a link on the selected text", () => {
    make("<p>hello world</p>");
    editor.commands.setTextSelection({ from: 1, to: 6 });
    applyLink(editor, "https://example.com");
    expect(editor.getHTML()).toContain('<a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com">hello</a> world');
  });

  it("inserts the address as a link when nothing is selected", () => {
    make("<p>hello</p>");
    editor.commands.setTextSelection(6);
    applyLink(editor, "https://example.com");
    expect(editor.getHTML()).toContain(">https://example.com</a>");
    expect(editor.getText()).toBe("hellohttps://example.com");
  });

  it("changes the address of the whole link when the caret is in it", () => {
    make('<p><a href="https://old.example">some link</a> after</p>');
    editor.commands.setTextSelection(4);
    expect(currentHref(editor)).toBe("https://old.example");
    applyLink(editor, "https://new.example");
    const html = editor.getHTML();
    expect(html).toContain("https://new.example");
    expect(html).not.toContain("old.example");
    expect(editor.getText()).toBe("some link after");
  });

  it("takes the link off and keeps the text", () => {
    make('<p><a href="https://example.com">some link</a> after</p>');
    editor.commands.setTextSelection(3);
    removeLink(editor);
    expect(editor.getHTML()).toBe("<p>some link after</p>");
  });

  it("has no address when the caret is not in a link", () => {
    make("<p>plain</p>");
    expect(currentHref(editor)).toBe("");
  });
});
