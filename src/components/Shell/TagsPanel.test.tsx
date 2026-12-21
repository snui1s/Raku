// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { TagsPanel } from "./TagsPanel";
import type { Note } from "../../hooks/useNotes";

afterEach(cleanup);

const n = (id: string, title: string, tags: string[], updatedAt = 1): Note => ({
  id,
  title,
  content: "",
  createdAt: 0,
  updatedAt,
  tags,
});

const notes = [
  n("a", "Deploy checklist", ["docker", "work"], 3),
  n("b", "Docker cheatsheet", ["docker"], 2),
  n("c", "สรุปประชุมทีม", ["work", "ด่วน"], 1),
  n("d", "No tags here", []),
];

const setup = (list: Note[] = notes, activeId: string | null = "a") => {
  const onOpen = vi.fn();
  render(<TagsPanel notes={list} activeId={activeId} onOpen={onOpen} />);
  return { onOpen };
};

describe("TagsPanel", () => {
  it("lists every tag with the number of notes, most used first", () => {
    setup();
    const rows = screen.getAllByRole("button", { name: /notes?$/ });
    expect(rows.map((r) => r.textContent)).toEqual(["docker2", "work2", "ด่วน1"]);
  });

  it("says so when no note has a tag", () => {
    setup([n("a", "x", [])]);
    expect(screen.getByText(/No tags yet/)).toBeTruthy();
  });

  it("shows the notes of a tag when it is clicked, newest first", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "work, 2 notes" }));
    const rows = screen.getAllByRole("listitem");
    expect(rows.map((r) => r.textContent)).toEqual(["Deploy checklist", "สรุปประชุมทีม"]);
  });

  it("shows the notes of the same tag again as closed when it is clicked twice", () => {
    setup();
    const tag = screen.getByRole("button", { name: "work, 2 notes" });
    fireEvent.click(tag);
    fireEvent.click(tag);
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    expect(tag.getAttribute("aria-expanded")).toBe("false");
  });

  it("opens a note when it is clicked", () => {
    const { onOpen } = setup();
    fireEvent.click(screen.getByRole("button", { name: "docker, 2 notes" }));
    fireEvent.click(screen.getByRole("button", { name: "Docker cheatsheet" }));
    expect(onOpen).toHaveBeenCalledWith("b");
  });

  it("marks the note that is open", () => {
    setup([...notes], "b");
    fireEvent.click(screen.getByRole("button", { name: "docker, 2 notes" }));
    const open = screen.getByRole("button", { name: "Docker cheatsheet" });
    expect(open.getAttribute("aria-current")).toBe("true");
    expect(screen.getByRole("button", { name: "Deploy checklist" }).getAttribute("aria-current")).toBeNull();
  });

  it("uses the singular for one note", () => {
    setup();
    expect(screen.getByRole("button", { name: "ด่วน, 1 note" })).toBeTruthy();
  });

  it("finds a tag by typing in the filter box", () => {
    setup();
    fireEvent.change(screen.getByRole("textbox", { name: "Filter tags" }), { target: { value: "DOC" } });
    expect(screen.getAllByRole("button", { name: /notes?$/ }).map((r) => r.getAttribute("aria-label"))).toEqual([
      "docker, 2 notes",
    ]);
  });

  it("says when the filter finds nothing", () => {
    setup();
    fireEvent.change(screen.getByRole("textbox", { name: "Filter tags" }), { target: { value: "zzz" } });
    expect(screen.getByText(/No tag matches/)).toBeTruthy();
  });

  it("closes the notes of a tag that no longer exists", () => {
    const { rerender } = render(<TagsPanel notes={notes} activeId="a" onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "ด่วน, 1 note" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    rerender(<TagsPanel notes={[n("c", "สรุปประชุมทีม", ["work"])]} activeId="c" onOpen={vi.fn()} />);
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });
});
