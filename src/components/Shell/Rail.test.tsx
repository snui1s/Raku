// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { Rail, type SideView } from "./Rail";

afterEach(cleanup);

const setup = (view: SideView = "notes", open = true) => {
  const onView = vi.fn();
  render(<Rail view={view} open={open} onView={onView} />);
  return { onView };
};

const pressed = () =>
  ["Notes", "Search", "Outline", "Tags"].filter((n) => screen.getByRole("button", { name: n }).getAttribute("aria-pressed") === "true");

describe("Rail", () => {
  it("has a button for each view", () => {
    setup();
    expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Notes", "Search", "Outline", "Tags"]);
  });

  it("shows which view is open", () => {
    setup("search", true);
    expect(pressed()).toEqual(["Search"]);
  });

  it("shows nothing as pressed when the panel is closed", () => {
    setup("outline", false);
    expect(pressed()).toEqual([]);
  });

  it("asks for the view that was clicked, also the one that is open (the app closes it then)", () => {
    const { onView } = setup("notes", true);
    fireEvent.click(screen.getByRole("button", { name: "Outline" }));
    expect(onView).toHaveBeenLastCalledWith("outline");
    fireEvent.click(screen.getByRole("button", { name: "Notes" }));
    expect(onView).toHaveBeenLastCalledWith("notes");
  });

  it("names the shortcut for searching all notes", () => {
    setup();
    expect(screen.getByRole("button", { name: "Search" }).getAttribute("title")).toContain("Ctrl+Shift+F");
  });
});
