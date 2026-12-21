// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { NotePane, clickNeedsEditorFocus, type PaneState } from "./NotePane";
import type { Note } from "../../hooks/useNotes";
import { DEFAULT_SETTINGS, type Settings } from "../../utils/settings";

afterEach(cleanup);

const note: Note = {
  id: "a",
  title: "Deploy checklist",
  content: JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "hello pane" }] }] }),
  createdAt: 1,
  updatedAt: 1_700_000_000_000,
  folderId: null,
  tags: [],
};

const setup = (over: Partial<React.ComponentProps<typeof NotePane>> = {}, settings: Settings = DEFAULT_SETTINGS) => {
  const onState = vi.fn<(index: 0 | 1, state: PaneState | null) => void>();
  const props = {
    index: 0 as const,
    note: note as Note | null,
    focused: true,
    showFocus: false,
    zen: false,
    folderName: "Work",
    pinned: false,
    settings,
    updateNote: vi.fn().mockResolvedValue(true),
    zoomBy: vi.fn(),
    onFocus: vi.fn(),
    onTogglePin: vi.fn(),
    onNewNote: vi.fn(),
    onTags: vi.fn(),
    onState,
    ...over,
  };
  const view = render(<NotePane {...props} />);
  return { ...props, onState, ...view };
};

describe("clickNeedsEditorFocus", () => {
  const make = (html: string) => {
    const main = document.createElement("main");
    main.innerHTML = html;
    document.body.append(main);
    return main;
  };

  it("is true for the empty paper around the note", () => {
    const main = make('<div class="paper"><div class="ProseMirror"><p>x</p></div></div>');
    expect(clickNeedsEditorFocus(main.querySelector(".paper"))).toBe(true);
    expect(clickNeedsEditorFocus(main)).toBe(true);
    main.remove();
  });

  it("is false inside the note, where the editor or the control handles the click itself", () => {
    const main = make('<div class="ProseMirror"><p>text</p><div contenteditable="false"><select><option>Bash</option></select><button>Copy</button></div></div>');
    expect(clickNeedsEditorFocus(main.querySelector("p"))).toBe(false);
    expect(clickNeedsEditorFocus(main.querySelector("select"))).toBe(false);
    expect(clickNeedsEditorFocus(main.querySelector("button"))).toBe(false);
    main.remove();
  });

  it("is false for a control outside the note too", () => {
    const main = make('<button>New note</button><input />');
    expect(clickNeedsEditorFocus(main.querySelector("button"))).toBe(false);
    expect(clickNeedsEditorFocus(main.querySelector("input"))).toBe(false);
    main.remove();
  });

  it("is false for something that is not an element", () => {
    expect(clickNeedsEditorFocus(null)).toBe(false);
  });
});

describe("NotePane tags", () => {
  it("shows the tags of the note, and saves a new one through onTags", async () => {
    const { onTags } = setup({ note: { ...note, tags: ["docker"] } });
    expect(screen.getByRole("list", { name: "Tags" }).textContent).toContain("docker");
    fireEvent.click(screen.getByRole("button", { name: "Add tag" }));
    const box = screen.getByRole("combobox", { name: "New tag" });
    fireEvent.change(box, { target: { value: "ด่วน" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onTags).toHaveBeenCalledWith(["docker", "ด่วน"]);
    await waitFor(() => expect(screen.getByText("hello pane")).toBeTruthy());
  });

  it("offers the tags of other notes while typing", () => {
    setup({ tagSuggestions: ["work", "docker"] });
    fireEvent.click(screen.getByRole("button", { name: "Add tag" }));
    expect([...document.querySelectorAll("datalist option")].map((o) => o.getAttribute("value"))).toEqual(["work", "docker"]);
  });

  it("hides the tags in zen mode", () => {
    setup({ zen: true, note: { ...note, tags: ["docker"] } });
    expect(screen.queryByRole("list", { name: "Tags" })).toBeNull();
  });
});

describe("NotePane", () => {
  it("shows the note in an editor, under a header with its place", async () => {
    setup();
    await waitFor(() => expect(screen.getByText("hello pane")).toBeTruthy());
    expect(screen.getByRole("navigation", { name: "Location" }).textContent).toContain("Deploy checklist");
    expect(screen.getByRole("region", { name: "Note: Deploy checklist" })).toBeTruthy();
  });

  it("tells the app about its editor, and that it is gone when it closes", async () => {
    const { onState, unmount } = setup({ index: 1 });
    await waitFor(() => {
      const states = onState.mock.calls.map((c) => c[1] as PaneState | null);
      expect(states.some((s) => s?.editor)).toBe(true);
    });
    expect(onState.mock.calls[0][0]).toBe(1);
    unmount();
    expect(onState.mock.calls[onState.mock.calls.length - 1]).toEqual([1, null]);
  });

  it("asks to be the focused pane when it is clicked", () => {
    const { onFocus } = setup();
    fireEvent.mouseDown(screen.getByRole("region"));
    expect(onFocus).toHaveBeenCalled();
  });

  it("zooms with Ctrl and the wheel, and ignores the wheel on its own", async () => {
    const { zoomBy } = setup();
    const main = screen.getByRole("main");
    fireEvent.wheel(main, { deltaY: -100 });
    expect(zoomBy).not.toHaveBeenCalled();
    fireEvent.wheel(main, { deltaY: -100, ctrlKey: true });
    expect(zoomBy).toHaveBeenCalledWith(5);
  });

  it("pins and unpins from the header", () => {
    const { onTogglePin } = setup({ pinned: true });
    fireEvent.click(screen.getByRole("button", { name: "Unpin tab" }));
    expect(onTogglePin).toHaveBeenCalledTimes(1);
  });

  it("marks itself only when there are two panes and it has the caret", () => {
    const { container, rerender, ...rest } = setup({ showFocus: true, focused: true });
    expect(container.querySelector("[data-focused]")).not.toBeNull();
    rerender(<NotePane {...rest} showFocus focused={false} />);
    expect(container.querySelector("[data-focused]")).toBeNull();
  });

  it("passes the gutter setting on to the editor, and turns it off in Zen mode", () => {
    const { container, rerender, ...rest } = setup({}, { ...DEFAULT_SETTINGS, gutter: "dashes" });
    expect(container.querySelector("[data-gutter]")?.getAttribute("data-gutter")).toBe("dashes");
    rerender(<NotePane {...rest} zen />);
    expect(container.querySelector("[data-gutter]")?.getAttribute("data-gutter")).toBe("off");
    expect(screen.queryByRole("navigation", { name: "Location" })).toBeNull();
  });

  it("draws the notebook margin line only while the line gutter is on, and not in Zen mode", () => {
    const main = (c: HTMLElement) => c.querySelector("main")!;
    const { container, rerender, ...rest } = setup({}, { ...DEFAULT_SETTINGS, gutter: "numbers" });
    expect(main(container).hasAttribute("data-margin-line")).toBe(true);
    rerender(<NotePane {...rest} settings={{ ...DEFAULT_SETTINGS, gutter: "dashes" }} />);
    expect(main(container).hasAttribute("data-margin-line")).toBe(true);
    rerender(<NotePane {...rest} settings={{ ...DEFAULT_SETTINGS, gutter: "off" }} />);
    expect(main(container).hasAttribute("data-margin-line")).toBe(false);
    rerender(<NotePane {...rest} settings={{ ...DEFAULT_SETTINGS, gutter: "numbers" }} zen />);
    expect(main(container).hasAttribute("data-margin-line")).toBe(false);
  });

  it("offers a new note when it has nothing to show", () => {
    const { onNewNote } = setup({ note: null });
    expect(screen.getByText("No note is open")).toBeTruthy();
    expect(screen.queryByRole("main")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "New note" }));
    expect(onNewNote).toHaveBeenCalledTimes(1);
  });

  it("shows the search box when asked, and closes it through its handler", () => {
    const onCloseFind = vi.fn();
    setup({ findOpen: true, onCloseFind });
    expect(screen.getByRole("search")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close find" }));
    expect(onCloseFind).toHaveBeenCalledTimes(1);
  });

  it("has no search box by default, and none without a note", () => {
    setup();
    expect(screen.queryByRole("search")).toBeNull();
    cleanup();
    setup({ note: null, findOpen: true });
    expect(screen.queryByRole("search")).toBeNull();
  });
});
