// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { TagChips } from "./TagChips";

afterEach(cleanup);

const setup = (tags: string[] = [], suggestions: string[] = []) => {
  const onChange = vi.fn<(tags: string[]) => void>();
  render(<TagChips tags={tags} suggestions={suggestions} onChange={onChange} />);
  return { onChange };
};

const openInput = () => {
  fireEvent.click(screen.getByRole("button", { name: "Add tag" }));
  return screen.getByRole("combobox", { name: "New tag" });
};
const type = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } });
const enter = (input: HTMLElement) => fireEvent.keyDown(input, { key: "Enter" });

describe("TagChips", () => {
  it("shows each tag of the note, and a button to add one", () => {
    setup(["docker", "ด่วน"]);
    expect(screen.getByText("docker")).toBeTruthy();
    expect(screen.getByText("ด่วน")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add tag" })).toBeTruthy();
  });

  it("is a labelled list, so a screen reader says what the tags are", () => {
    setup(["a", "b"]);
    const list = screen.getByRole("list", { name: "Tags" });
    expect(list.querySelectorAll("li")).toHaveLength(2);
  });

  it("adds a tag when Enter is pressed, cleaned", () => {
    const { onChange } = setup(["a"]);
    const input = openInput();
    type(input, "  #สรุป ประชุม ");
    enter(input);
    expect(onChange).toHaveBeenCalledWith(["a", "สรุป ประชุม"]);
  });

  it("keeps the box open and empty after adding, for the next tag", () => {
    setup();
    const input = openInput() as HTMLInputElement;
    type(input, "one");
    enter(input);
    expect(input.value).toBe("");
    expect(document.activeElement).toBe(input);
  });

  it("adds a tag when a comma is typed", () => {
    const { onChange } = setup();
    const input = openInput();
    fireEvent.keyDown(input, { key: "," });
    expect(onChange).not.toHaveBeenCalled(); // nothing typed yet
    type(input, "work");
    fireEvent.keyDown(input, { key: "," });
    expect(onChange).toHaveBeenCalledWith(["work"]);
  });

  it("does nothing for an empty tag, or one the note already has", () => {
    const { onChange } = setup(["docker"]);
    const input = openInput();
    enter(input);
    type(input, "   ");
    enter(input);
    type(input, "Docker");
    enter(input);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("closes the box on Escape without adding what was typed", () => {
    const { onChange } = setup();
    const input = openInput();
    type(input, "half");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("combobox", { name: "New tag" })).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("adds what was typed when the box loses focus", () => {
    const { onChange } = setup();
    const input = openInput();
    type(input, "later");
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith(["later"]);
    expect(screen.queryByRole("combobox", { name: "New tag" })).toBeNull();
  });

  it("removes a tag with its button", () => {
    const { onChange } = setup(["a", "b", "c"]);
    fireEvent.click(screen.getByRole("button", { name: "Remove tag b" }));
    expect(onChange).toHaveBeenCalledWith(["a", "c"]);
  });

  it("removes the last tag with Backspace in an empty box", () => {
    const { onChange } = setup(["a", "b"]);
    const input = openInput();
    fireEvent.keyDown(input, { key: "Backspace" });
    expect(onChange).toHaveBeenCalledWith(["a"]);
  });

  it("does not remove a tag with Backspace while something is typed", () => {
    const { onChange } = setup(["a"]);
    const input = openInput();
    type(input, "x");
    fireEvent.keyDown(input, { key: "Backspace" });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("does not add a tag while an input method is composing (Thai and other IME)", () => {
    const { onChange } = setup();
    const input = openInput();
    type(input, "ภาษา");
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("offers the tags of other notes that this note does not have yet", () => {
    setup(["docker"], ["docker", "work", "ด่วน"]);
    openInput();
    const options = [...document.querySelectorAll("datalist option")].map((o) => o.getAttribute("value"));
    expect(options).toEqual(["work", "ด่วน"]);
  });

  it("limits the length of a tag in the box", () => {
    setup();
    const input = openInput() as HTMLInputElement;
    expect(input.maxLength).toBeGreaterThan(0);
  });
});
