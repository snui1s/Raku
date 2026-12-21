// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ConfirmDialog } from "./ConfirmDialog";

afterEach(cleanup);

const setup = (over: Partial<React.ComponentProps<typeof ConfirmDialog>> = {}) => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const view = render(
    <ConfirmDialog
      open
      title="Delete this note?"
      message={'"Deploy checklist" will be deleted for good.'}
      confirmLabel="Delete"
      onConfirm={onConfirm}
      onCancel={onCancel}
      {...over}
    />
  );
  return { onConfirm, onCancel, ...view };
};

describe("ConfirmDialog", () => {
  it("shows nothing while it is closed", () => {
    setup({ open: false });
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("asks the question, says what will happen, and offers Cancel and the action", () => {
    setup();
    const dialog = screen.getByRole("alertdialog", { name: "Delete this note?" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.textContent).toContain('"Deploy checklist" will be deleted for good.');
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
  });

  it("describes itself with the message, for a screen reader", () => {
    setup();
    const dialog = screen.getByRole("alertdialog");
    const id = dialog.getAttribute("aria-describedby")!;
    expect(document.getElementById(id)?.textContent).toContain("deleted for good");
  });

  it("puts the focus on Cancel, so a stray Enter does not delete", () => {
    setup();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
  });

  it("confirms only when the action button is pressed", () => {
    const { onConfirm, onCancel } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("cancels with the Cancel button", () => {
    const { onConfirm, onCancel } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("cancels with Escape", () => {
    const { onConfirm, onCancel } = setup();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("cancels when the dim area outside the box is clicked, but not when the box is", () => {
    const { onCancel } = setup();
    fireEvent.click(screen.getByRole("alertdialog").firstElementChild!);
    expect(onCancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("alertdialog"));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("keeps Tab inside the box, going round between its two buttons", () => {
    setup();
    const cancel = screen.getByRole("button", { name: "Cancel" });
    const action = screen.getByRole("button", { name: "Delete" });
    expect(document.activeElement).toBe(cancel);
    fireEvent.keyDown(cancel, { key: "Tab" });
    expect(document.activeElement).toBe(action);
    fireEvent.keyDown(action, { key: "Tab" });
    expect(document.activeElement).toBe(cancel);
    fireEvent.keyDown(cancel, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(action);
  });

  it("gives the focus back to what had it before, when it closes", () => {
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    const { rerender } = setup();
    expect(document.activeElement).not.toBe(outside);
    rerender(
      <ConfirmDialog open={false} title="t" message="m" confirmLabel="Delete" onConfirm={() => {}} onCancel={() => {}} />
    );
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });
});
