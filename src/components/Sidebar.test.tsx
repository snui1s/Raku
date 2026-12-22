// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { Sidebar } from "./Sidebar";
import type { Note, Folder } from "../hooks/useNotes";

vi.mock("../assets/logo.svg", () => ({ default: "logo.svg" }));

const folders: Folder[] = [{ id: "f1", name: "Work", color: "#F25C54" }];
const notes: Note[] = [
  { id: "n1", title: "Loose note", content: "", createdAt: 1, updatedAt: 3, folderId: null, tags: [] },
  { id: "n2", title: "Filed note", content: "", createdAt: 1, updatedAt: 2, folderId: "f1", tags: [] },
];

type Over = Partial<React.ComponentProps<typeof Sidebar>>;

const setup = (noteList: Note[] = notes, over: Over = {}) => {
  const moveNote = vi.fn();
  const handleSelectNote = vi.fn();
  const togglePinNote = vi.fn();
  const deleteNote = vi.fn();
  const setRenameValue = vi.fn();
  const setRenamingNoteId = vi.fn();
  render(
    <Sidebar
      notes={noteList}
      folders={folders}
      activeNoteId="n1"
      renamingNoteId={null}
      renameValue=""
      setSidebarOpen={() => {}}
      createNote={() => {}}
      handleSelectNote={handleSelectNote}
      setRenameValue={setRenameValue}
      setRenamingNoteId={setRenamingNoteId}
      renameNote={() => {}}
      deleteNote={deleteNote}
      togglePinNote={togglePinNote}
      moveNote={moveNote}
      createFolder={() => {}}
      renameFolder={() => {}}
      deleteFolder={() => {}}
      onOpenPalette={() => {}}
      {...over}
    />
  );
  return { moveNote, handleSelectNote, togglePinNote, deleteNote, setRenameValue, setRenamingNoteId };
};

// jsdom has no layout, so point elementFromPoint at the element we "drop" on
const dropOn = (el: Element | null) => {
  document.elementFromPoint = () => el as Element;
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  document.body.classList.remove("raku-dragging");
});

describe("Sidebar note dates", () => {
  it("preserves today's time, yesterday, recent days and older dates", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 10, 12, 30));
    setup([0, 1, 3, 8].map((days, index) => ({
      ...notes[0], id: `date-${index}`, title: `Note ${index}`,
      updatedAt: new Date(2026, 10, 10 - days, 12, 30).getTime(),
    })));
    for (const label of ["Today 12:30", "Yesterday", "3 days ago", "2 Nov"]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });
});

describe("Sidebar drag and drop", () => {
  it("dragging a note onto a folder moves it", () => {
    const { moveNote, handleSelectNote } = setup();
    const note = screen.getByText("Loose note").closest("button")!;
    const folder = document.querySelector('[data-drop="f1"]')!;

    fireEvent.pointerDown(note, { button: 0, clientX: 10, clientY: 10 });
    dropOn(folder);
    fireEvent.pointerMove(window, { clientX: 60, clientY: 60 });
    fireEvent.pointerUp(window, { clientX: 60, clientY: 60 });
    fireEvent.click(note); // the click that follows a drag must not select the note

    expect(moveNote).toHaveBeenCalledWith("n1", "f1");
    expect(handleSelectNote).not.toHaveBeenCalled();
  });

  it("dragging a filed note onto the Inbox clears its folder", () => {
    const { moveNote } = setup();
    const note = screen.getByText("Filed note").closest("button")!;

    fireEvent.pointerDown(note, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(window, { clientX: 40, clientY: 40 });
    dropOn(document.querySelector('[data-drop="inbox"]'));
    fireEvent.pointerMove(window, { clientX: 50, clientY: 50 });
    fireEvent.pointerUp(window, { clientX: 50, clientY: 50 });

    expect(moveNote).toHaveBeenCalledWith("n2", null);
  });

  it("a plain click still selects the note and does not move it", () => {
    const { moveNote, handleSelectNote } = setup();
    const note = screen.getByText("Loose note").closest("button")!;
    fireEvent.pointerDown(note, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(window, { clientX: 11, clientY: 11 });
    fireEvent.click(note);
    expect(handleSelectNote).toHaveBeenCalledWith("n1");
    expect(moveNote).not.toHaveBeenCalled();
  });

  it("dropping outside any target, or on the same folder, does nothing", () => {
    const { moveNote } = setup();
    const note = screen.getByText("Filed note").closest("button")!;
    fireEvent.pointerDown(note, { button: 0, clientX: 10, clientY: 10 });
    dropOn(document.querySelector('[data-drop="f1"]'));
    fireEvent.pointerMove(window, { clientX: 50, clientY: 50 });
    fireEvent.pointerUp(window, { clientX: 50, clientY: 50 });
    expect(moveNote).not.toHaveBeenCalled();
  });

  it("Escape cancels a drag", () => {
    const { moveNote } = setup();
    const note = screen.getByText("Loose note").closest("button")!;
    fireEvent.pointerDown(note, { button: 0, clientX: 10, clientY: 10 });
    dropOn(document.querySelector('[data-drop="f1"]'));
    fireEvent.pointerMove(window, { clientX: 60, clientY: 60 });
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.pointerUp(window, { clientX: 60, clientY: 60 });
    expect(moveNote).not.toHaveBeenCalled();
    expect(document.body.classList.contains("raku-dragging")).toBe(false);
  });
});

describe("Sidebar folder menu", () => {
  const rightClickFolder = () => {
    const header = screen.getByText("Work").closest("div.group")!;
    return { header, notPrevented: fireEvent.contextMenu(header, { button: 2, clientX: 40, clientY: 50 }) };
  };

  it("opens on a right-click on the folder, where the pointer is", () => {
    setup();
    const { notPrevented } = rightClickFolder();
    expect(notPrevented).toBe(false);
    const menu = screen.getByRole("menu", { name: "Actions for Work" });
    expect((menu.parentElement as HTMLElement).style.left).toBe("40px");
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual([
      "New note here",
      "Rename",
      "Delete folder (notes move to Inbox)",
    ]);
  });

  it("makes a note in the folder", () => {
    const createNote = vi.fn();
    setup(notes, { createNote });
    rightClickFolder();
    fireEvent.click(screen.getByRole("menuitem", { name: "New note here" }));
    expect(createNote).toHaveBeenCalledWith("f1");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("starts renaming the folder", () => {
    setup();
    rightClickFolder();
    fireEvent.click(screen.getByRole("menuitem", { name: "Rename" }));
    expect(screen.getByDisplayValue("Work")).toBeTruthy();
  });

  it("asks before deleting the folder", () => {
    const deleteFolder = vi.fn();
    setup(notes, { deleteFolder });
    rightClickFolder();
    fireEvent.click(screen.getByRole("menuitem", { name: /Delete folder/ }));
    expect(deleteFolder).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(deleteFolder).not.toHaveBeenCalled();
    rightClickFolder();
    fireEvent.click(screen.getByRole("menuitem", { name: /Delete folder/ }));
    fireEvent.click(screen.getByRole("button", { name: "Delete folder" }));
    expect(deleteFolder).toHaveBeenCalledWith("f1");
  });

  it("leaves the right-click on the rename box to the text menu", () => {
    setup();
    rightClickFolder();
    fireEvent.click(screen.getByRole("menuitem", { name: "Rename" }));
    const box = screen.getByDisplayValue("Work");
    expect(fireEvent.contextMenu(box, { button: 2 })).toBe(true);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("Sidebar note menu", () => {
  // the ellipsis button of a note, by the title of the note
  const trigger = (title: string) => {
    // a pinned note is listed twice (Pinned and where it lives); the first is enough
    const row = screen.getAllByText(title)[0].closest("div.group")!;
    return row.querySelector<HTMLButtonElement>('button[aria-label="Note actions"]')!;
  };
  const open = (title: string) => {
    fireEvent.click(trigger(title));
    return screen.getByRole("menu");
  };
  const itemNames = () => screen.getAllByRole("menuitem").map((i) => i.textContent?.trim());

  it("gives every note one ellipsis button instead of a row of small buttons", () => {
    setup();
    expect(screen.getAllByRole("button", { name: "Note actions" })).toHaveLength(2);
    for (const name of ["Delete", "Rename", "Move to folder", "Pin to top"]) {
      expect(screen.queryByTitle(name)).toBeNull();
    }
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("opens the same menu on a right-click, where the pointer is", () => {
    setup();
    const row = screen.getByText("Loose note").closest("div.group")!;
    const notPrevented = fireEvent.contextMenu(row, { button: 2, clientX: 70, clientY: 90 });
    expect(notPrevented).toBe(false);
    const menu = screen.getByRole("menu");
    expect(menu.style.left).toBe("70px");
    expect(menu.style.top).toBe("94px");
    expect(itemNames()).toContain("Rename");
  });

  it("keeps the text menu for the rename box instead of the note menu", () => {
    setup(notes, { renamingNoteId: "n1", renameValue: "Loose note" });
    const box = screen.getByDisplayValue("Loose note");
    const notPrevented = fireEvent.contextMenu(box, { button: 2 });
    expect(notPrevented).toBe(true);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("says it opens a menu, and whether it is open", () => {
    setup();
    const t = trigger("Loose note");
    expect(t.getAttribute("aria-haspopup")).toBe("menu");
    expect(t.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(t);
    expect(t.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(t);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("offers Pin, Folder, Rename and Delete, in that order", () => {
    setup();
    open("Loose note");
    expect(itemNames()).toEqual(["Pin to top", "Move to folder", "Rename", "Delete"]);
  });

  it("says Unpin for a note that is pinned", () => {
    setup([{ ...notes[0], isPinned: true }]);
    open("Loose note");
    expect(itemNames()[0]).toBe("Unpin");
  });

  it("offers to open the note in the other pane only where there is one", () => {
    setup(notes, { onOpenBeside: vi.fn() });
    open("Loose note");
    expect(itemNames()[0]).toBe("Open in the other pane");
  });

  it("does not select the note when its menu is opened", () => {
    const { handleSelectNote } = setup();
    open("Loose note");
    expect(handleSelectNote).not.toHaveBeenCalled();
  });

  it("pins the note, and closes", () => {
    const { togglePinNote } = setup();
    open("Loose note");
    fireEvent.click(screen.getByRole("menuitem", { name: "Pin to top" }));
    expect(togglePinNote).toHaveBeenCalledWith("n1");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("starts renaming with the current title, and closes", () => {
    const { setRenameValue, setRenamingNoteId } = setup();
    open("Filed note");
    fireEvent.click(screen.getByRole("menuitem", { name: "Rename" }));
    expect(setRenameValue).toHaveBeenCalledWith("Filed note");
    expect(setRenamingNoteId).toHaveBeenCalledWith("n2");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("asks to delete the note, and closes", () => {
    const { deleteNote } = setup();
    open("Loose note");
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(deleteNote).toHaveBeenCalledWith("n1");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("opens the note in the other pane", () => {
    const onOpenBeside = vi.fn();
    setup(notes, { onOpenBeside });
    open("Loose note");
    fireEvent.click(screen.getByRole("menuitem", { name: "Open in the other pane" }));
    expect(onOpenBeside).toHaveBeenCalledWith("n1");
  });

  it("shows the folders after Move to folder, and moves the note", () => {
    const { moveNote } = setup();
    open("Loose note");
    fireEvent.click(screen.getByRole("menuitem", { name: "Move to folder" }));
    const options = screen.getAllByRole("menuitemradio");
    expect(options.map((o) => o.textContent?.trim())).toEqual(["Inbox", "Work"]);
    expect(options[0].getAttribute("aria-checked")).toBe("true"); // a loose note is in the Inbox
    expect(options[1].getAttribute("aria-checked")).toBe("false");
    fireEvent.click(options[1]);
    expect(moveNote).toHaveBeenCalledWith("n1", "f1");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("moves a filed note back to the Inbox", () => {
    const { moveNote } = setup();
    open("Filed note");
    fireEvent.click(screen.getByRole("menuitem", { name: "Move to folder" }));
    const options = screen.getAllByRole("menuitemradio");
    expect(options[1].getAttribute("aria-checked")).toBe("true");
    fireEvent.click(options[0]);
    expect(moveNote).toHaveBeenCalledWith("n2", null);
  });

  it("puts the focus on the first item, and moves it with the arrow keys", () => {
    setup();
    const menu = open("Loose note");
    const items = screen.getAllByRole("menuitem");
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(menu, { key: "ArrowUp" });
    fireEvent.keyDown(menu, { key: "ArrowUp" });
    expect(document.activeElement).toBe(items[items.length - 1]);
    fireEvent.keyDown(menu, { key: "Home" });
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(menu, { key: "End" });
    expect(document.activeElement).toBe(items[items.length - 1]);
  });

  it("closes with Escape and gives the focus back to the ellipsis button", () => {
    setup();
    const menu = open("Loose note");
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger("Loose note"));
  });

  it("closes when something else is clicked", () => {
    setup();
    open("Loose note");
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("opens the menu of one row only, for a pinned note that is listed twice", () => {
    setup([{ ...notes[0], isPinned: true }]);
    const buttons = screen.getAllByRole("button", { name: "Note actions" });
    expect(buttons).toHaveLength(2); // under Pinned, and in the Inbox
    fireEvent.click(buttons[1]);
    expect(screen.getAllByRole("menu")).toHaveLength(1);
    expect(buttons[1].getAttribute("aria-expanded")).toBe("true");
    expect(buttons[0].getAttribute("aria-expanded")).toBe("false");
  });

  it("closes when the page scrolls or is resized, because the menu does not move with the list", () => {
    setup();
    open("Loose note");
    fireEvent.scroll(window);
    expect(screen.queryByRole("menu")).toBeNull();
    open("Loose note");
    fireEvent(window, new Event("resize"));
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("has only one menu open: opening another closes the first", () => {
    setup();
    open("Loose note");
    fireEvent.mouseDown(trigger("Filed note"));
    fireEvent.click(trigger("Filed note"));
    expect(screen.getAllByRole("menu")).toHaveLength(1);
    expect(trigger("Filed note").getAttribute("aria-expanded")).toBe("true");
    expect(trigger("Loose note").getAttribute("aria-expanded")).toBe("false");
  });
});
