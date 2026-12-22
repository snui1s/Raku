// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { SearchPanel } from "./SearchPanel";
import type { Folder, Note } from "../../hooks/useNotes";

afterEach(cleanup);

const content = (text: string) =>
  JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

const notes: Note[] = [
  { id: "a", title: "Shopping", content: content("buy milk and eggs"), createdAt: 0, updatedAt: 10, folderId: "f1", tags: [] },
  { id: "b", title: "Milk run", content: content("nothing here"), createdAt: 0, updatedAt: 5, tags: [] },
  { id: "c", title: "ประชุมทีม", content: content("วาระ: ย้ายเซิร์ฟเวอร์"), createdAt: 0, updatedAt: 1, tags: [] },
];
const folders: Folder[] = [{ id: "f1", name: "Home", color: "#f00" }];

const setup = (activeId: string | null = null) => {
  const onOpen = vi.fn();
  render(<SearchPanel notes={notes} folders={folders} activeId={activeId} onOpen={onOpen} />);
  const input = screen.getByRole("textbox", { name: "Search all notes" });
  return { onOpen, input, type: (v: string) => fireEvent.change(input, { target: { value: v } }) };
};

describe("SearchPanel", () => {
  it("asks for a word before it shows anything, and has the focus", () => {
    const { input } = setup();
    expect(screen.getByText(/Type to search/)).toBeTruthy();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    expect(document.activeElement).toBe(input);
  });

  it("lists the notes that match, the title matches first", () => {
    const { type } = setup();
    type("milk");
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain("Milk run");
    expect(rows[1].textContent).toContain("Shopping");
    expect(screen.getByText("2 notes")).toBeTruthy();
  });

  it("shows the text around a match in the text, with the match marked", () => {
    const { type } = setup();
    type("eggs");
    const mark = document.querySelector("mark");
    expect(mark?.textContent).toBe("eggs");
    expect(screen.getByRole("listitem").textContent).toContain("buy milk and eggs");
  });

  it("marks the match in a title", () => {
    const { type } = setup();
    type("run");
    expect(document.querySelector("mark")?.textContent).toBe("run");
  });

  it("names the folder of each note, and Inbox for a loose one", () => {
    const { type } = setup();
    type("milk");
    expect(screen.getByText("Home")).toBeTruthy();
    expect(screen.getByText("Inbox")).toBeTruthy();
  });

  it("finds Thai text", () => {
    const { type } = setup();
    type("เซิร์ฟเวอร์");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("listitem").textContent).toContain("ประชุมทีม");
  });

  it("says when nothing matches", () => {
    const { type } = setup();
    type("zzzz");
    expect(screen.getByText("No notes match.")).toBeTruthy();
  });

  it("opens a note when it is clicked", () => {
    const { onOpen, type } = setup();
    type("milk");
    fireEvent.click(screen.getByText("Shopping"));
    expect(onOpen).toHaveBeenCalledWith("a");
  });

  it("opens the first match with Enter, and the one under the arrows", () => {
    const { onOpen, input, type } = setup();
    type("milk");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onOpen).toHaveBeenLastCalledWith("b");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onOpen).toHaveBeenLastCalledWith("a");
    fireEvent.keyDown(input, { key: "ArrowDown" }); // already the last
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onOpen).toHaveBeenLastCalledWith("a");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onOpen).toHaveBeenLastCalledWith("b");
  });

  it("does nothing on Enter when there is no match", () => {
    const { onOpen, input, type } = setup();
    type("zzzz");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("marks the note that is open", () => {
    const { type } = setup("a");
    type("milk");
    const open = screen.getAllByRole("button").find((b) => /\bfont-medium\b/.test(b.className));
    expect(open?.textContent).toContain("Shopping");
  });

  it("starts from the seed, and a new seed replaces what was typed", () => {
    const first = render(<SearchPanel notes={notes} folders={folders} activeId={null} onOpen={vi.fn()} seed={{ text: "milk", token: 1 }} />);
    const box = screen.getByRole("textbox", { name: "Search all notes" }) as HTMLInputElement;
    expect(box.value).toBe("milk");
    fireEvent.change(box, { target: { value: "typed by hand" } });
    first.rerender(<SearchPanel notes={notes} folders={folders} activeId={null} onOpen={vi.fn()} seed={{ text: "milk", token: 1 }} />);
    expect(box.value).toBe("typed by hand");
    first.rerender(<SearchPanel notes={notes} folders={folders} activeId={null} onOpen={vi.fn()} seed={{ text: "milk", token: 2 }} />);
    expect(box.value).toBe("milk");
  });

  it("takes the focus back, with its text selected, each time it is asked for", () => {
    const { rerender } = render(<SearchPanel notes={notes} folders={folders} activeId={null} onOpen={vi.fn()} focusToken={1} />);
    const box = screen.getByRole("textbox", { name: "Search all notes" }) as HTMLInputElement;
    fireEvent.change(box, { target: { value: "milk" } });
    box.blur();
    expect(document.activeElement).not.toBe(box);
    rerender(<SearchPanel notes={notes} folders={folders} activeId={null} onOpen={vi.fn()} focusToken={2} />);
    expect(document.activeElement).toBe(box);
    expect(box.selectionStart).toBe(0);
    expect(box.selectionEnd).toBe(4);
  });
});
