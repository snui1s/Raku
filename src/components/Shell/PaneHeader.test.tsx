// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { PaneHeader } from "./PaneHeader";

afterEach(cleanup);

describe("PaneHeader", () => {
  it("shows where the note is and when it was edited", () => {
    render(<PaneHeader folder="Work" title="Deploy checklist" edited="16 Dec, 15:32" pinned={false} onTogglePin={() => {}} />);
    const location = screen.getByRole("navigation", { name: "Location" });
    expect(location.textContent).toBe("Work /Deploy checklist");
    expect(screen.getByText("Edited 16 Dec, 15:32")).toBeTruthy();
  });

  it("leaves out the edited time when it is not given", () => {
    render(<PaneHeader folder="Inbox" title="Note" pinned={false} onTogglePin={() => {}} />);
    expect(screen.queryByText(/Edited/)).toBeNull();
  });

  it("calls a note without a title Untitled", () => {
    render(<PaneHeader folder="Inbox" title="" pinned={false} onTogglePin={() => {}} />);
    expect(screen.getByText("Untitled")).toBeTruthy();
  });

  it("pins and unpins the tab", () => {
    const onTogglePin = vi.fn();
    const { rerender } = render(<PaneHeader folder="Inbox" title="Note" pinned={false} onTogglePin={onTogglePin} />);
    fireEvent.click(screen.getByRole("button", { name: "Pin tab" }));
    expect(onTogglePin).toHaveBeenCalledTimes(1);
    rerender(<PaneHeader folder="Inbox" title="Note" pinned onTogglePin={onTogglePin} />);
    expect(screen.getByRole("button", { name: "Unpin tab" })).toBeTruthy();
  });

  it("marks the pane that has the caret", () => {
    const { container, rerender } = render(<PaneHeader folder="Inbox" title="Note" pinned={false} onTogglePin={() => {}} />);
    expect(container.querySelector("[data-focused]")).toBeNull();
    rerender(<PaneHeader folder="Inbox" title="Note" pinned={false} onTogglePin={() => {}} focused />);
    expect(container.querySelector("[data-focused]")).not.toBeNull();
  });
});
