// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ExportActions } from "./ExportMenu";

vi.mock("../services/backup", () => ({
  createBackup: vi.fn(),
  restoreBackup: vi.fn(),
}));

afterEach(cleanup);

describe("ExportActions", () => {
  it("offers export and backup without a trigger of its own", () => {
    render(<ExportActions activeNote={null} editor={null} />);
    for (const name of ["Markdown", "PDF", "Backup", "Restore"]) {
      expect(screen.getByRole("button", { name: new RegExp(name) })).toBeTruthy();
    }
    expect(screen.queryByTitle("Export & Backup")).toBeNull();
  });

  it("groups them under This note and All notes", () => {
    render(<ExportActions activeNote={null} editor={null} />);
    expect(screen.getByText("This note")).toBeTruthy();
    expect(screen.getByText("All notes")).toBeTruthy();
  });

  it("disables note exports without an active note but keeps backup usable", () => {
    render(<ExportActions activeNote={null} editor={null} />);
    expect((screen.getByRole("button", { name: /Markdown/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: /PDF/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: /Backup/ }) as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole("button", { name: /Restore/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("opens the file picker for Restore", () => {
    const { container } = render(<ExportActions activeNote={null} editor={null} />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const click = vi.spyOn(input, "click");
    fireEvent.click(screen.getByRole("button", { name: /Restore/ }));
    expect(click).toHaveBeenCalled();
  });
});
