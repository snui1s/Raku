// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { Rail } from "./Rail";

afterEach(cleanup);

const setup = (sidebarOpen = true) => {
  const onToggleSidebar = vi.fn();
  const onOpenPalette = vi.fn();
  render(<Rail sidebarOpen={sidebarOpen} onToggleSidebar={onToggleSidebar} onOpenPalette={onOpenPalette} />);
  return { onToggleSidebar, onOpenPalette };
};

describe("Rail", () => {
  it("toggles the notes panel and says whether it is open", () => {
    const { onToggleSidebar } = setup(true);
    const notes = screen.getByRole("button", { name: "Notes" });
    expect(notes.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(notes);
    expect(onToggleSidebar).toHaveBeenCalledTimes(1);
  });

  it("shows the notes button as not pressed when the panel is closed", () => {
    setup(false);
    expect(screen.getByRole("button", { name: "Notes" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("opens the search palette", () => {
    const { onOpenPalette } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(onOpenPalette).toHaveBeenCalledTimes(1);
  });
});
