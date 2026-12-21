// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { Header } from "./Header";

afterEach(cleanup);

const setup = (over: { canSave?: boolean; justSaved?: boolean } = {}) => {
  const onSave = vi.fn();
  render(
    <Header
      zenMode={false}
      setZenMode={vi.fn()}
      settingsMenu={<button>Settings</button>}
      toolbar={<div data-testid="toolbar" />}
      onSave={onSave}
      canSave={over.canSave ?? true}
      justSaved={over.justSaved ?? false}
    />
  );
  return { onSave };
};

describe("Header save button", () => {
  it("saves when clicked", () => {
    const { onSave } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("names the shortcut in its tooltip", () => {
    setup();
    expect(screen.getByRole("button", { name: "Save" }).getAttribute("title")).toBe("Save (Ctrl+S)");
  });

  it("is disabled when no note is open", () => {
    const { onSave } = setup({ canSave: false });
    const button = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("shows the saved state after a save", () => {
    setup({ justSaved: true });
    expect(screen.getByRole("button", { name: "Saved" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  });

  it("sits on the left, before the formatting toolbar", () => {
    setup();
    const save = screen.getByRole("button", { name: "Save" });
    const toolbar = screen.getByTestId("toolbar");
    expect(save.compareDocumentPosition(toolbar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows the toolbar it is given, before the controls on the right", () => {
    setup();
    const toolbar = screen.getByTestId("toolbar");
    const zen = screen.getByTitle("Zen mode (Ctrl+Shift+Z)");
    expect(toolbar.compareDocumentPosition(zen) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("Header right side", () => {
  it("keeps only the timer, settings and Zen mode; theme, dark mode and export live in Settings", () => {
    setup();
    for (const gone of ["Theme palette", "Switch to light mode", "Switch to dark mode", "Export & Backup"]) {
      expect(screen.queryByTitle(gone)).toBeNull();
    }
    expect(screen.getByRole("button", { name: "Settings" })).toBeTruthy();
    expect(screen.getByTitle("Zen mode (Ctrl+Shift+Z)")).toBeTruthy();
    expect(screen.getByTitle("Start focus timer")).toBeTruthy();
  });
});
