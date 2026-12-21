// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { CommandPalette, type PaletteCommand } from "./CommandPalette";
import type { Note } from "../hooks/useNotes";

afterEach(cleanup);

const content = (text: string) =>
  JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

const notes: Note[] = [
  { id: "a", title: "Shopping", content: content("buy milk and eggs"), createdAt: 0, updatedAt: 10, tags: [] },
  { id: "b", title: "Milk run", content: content("nothing here"), createdAt: 0, updatedAt: 5, tags: [] },
];

const setup = (commands?: PaletteCommand[], onExport = vi.fn()) => {
  const onSelectNote = vi.fn();
  render(
    <CommandPalette
      open
      onClose={vi.fn()}
      notes={notes}
      folders={[]}
      onSelectNote={onSelectNote}
      onNewNote={vi.fn()}
      onNewFolder={vi.fn()}
      onToggleTheme={vi.fn()}
      onZen={vi.fn()}
      onExport={onExport}
      commands={commands}
    />
  );
  return { onSelectNote, input: screen.getByLabelText("Search notes or run a command") };
};

describe("CommandPalette note search", () => {
  it("finds a note by a word in its text and shows the text around it", () => {
    const { input } = setup();
    fireEvent.change(input, { target: { value: "eggs" } });
    expect(screen.getByText("Shopping")).toBeTruthy();
    expect(screen.getByText("buy milk and eggs")).toBeTruthy();
    expect(screen.queryByText("Milk run")).toBeNull();
  });

  it("lists the title match before the text match", () => {
    const { input } = setup();
    fireEvent.change(input, { target: { value: "milk" } });
    const names = screen.getAllByRole("button").map((b) => b.textContent ?? "");
    expect(names[0]).toContain("Milk run");
    expect(names[1]).toContain("Shopping");
  });

  it("opens the note that Enter is on", () => {
    const { input, onSelectNote } = setup();
    fireEvent.change(input, { target: { value: "milk" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelectNote).toHaveBeenCalledWith("b");
  });
});

describe("CommandPalette export command", () => {
  it("is called Export or back up, because export and backup live in Settings", () => {
    const onExport = vi.fn();
    const { input } = setup(undefined, onExport);
    fireEvent.change(input, { target: { value: ">export" } });
    expect(screen.queryByText("Export note")).toBeNull();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onExport).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Export or back up")).toBeTruthy();
  });
});

describe("CommandPalette commands", () => {
  const make = () => {
    const layout = vi.fn();
    const save = vi.fn();
    const commands: PaletteCommand[] = [
      { key: "layout", label: "Layout: side by side", hint: "Ctrl+\\", run: layout },
      { key: "save", label: "Save the note", run: save },
    ];
    return { layout, save, commands };
  };

  it("keeps the extra commands out of the way until you type >", () => {
    const { commands } = make();
    const { input } = setup(commands);
    expect(screen.queryByText("Layout: side by side")).toBeNull();
    fireEvent.change(input, { target: { value: "lay" } });
    expect(screen.queryByText("Layout: side by side")).toBeNull();
  });

  it("lists every command, and no notes, for a lone >", () => {
    const { commands } = make();
    const { input } = setup(commands);
    fireEvent.change(input, { target: { value: ">" } });
    expect(screen.getByText("Layout: side by side")).toBeTruthy();
    expect(screen.getByText("Save the note")).toBeTruthy();
    expect(screen.getByText("New note")).toBeTruthy(); // the built-in commands too
    expect(screen.queryByText("Shopping")).toBeNull();
  });

  it("filters the commands by what follows the >, whatever the case", () => {
    const { commands } = make();
    const { input } = setup(commands);
    fireEvent.change(input, { target: { value: "> SAVE" } });
    expect(screen.getByText("Save the note")).toBeTruthy();
    expect(screen.queryByText("Layout: side by side")).toBeNull();
    expect(screen.queryByText("New note")).toBeNull();
  });

  it("does not search notes in command mode, even for a word that is in one", () => {
    const { commands } = make();
    const { input } = setup(commands);
    fireEvent.change(input, { target: { value: ">milk" } });
    expect(screen.queryByText("Shopping")).toBeNull();
    expect(screen.getByText("No results")).toBeTruthy();
  });

  it("runs a command with Enter and shows its hint", () => {
    const { commands, layout, save } = make();
    const { input } = setup(commands);
    fireEvent.change(input, { target: { value: ">layout" } });
    expect(screen.getByText("Ctrl+\\")).toBeTruthy();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(layout).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
  });

  it("still finds notes for a query without >", () => {
    const { commands } = make();
    const { input } = setup(commands);
    fireEvent.change(input, { target: { value: "milk" } });
    expect(screen.getByText("Shopping")).toBeTruthy();
  });
});
