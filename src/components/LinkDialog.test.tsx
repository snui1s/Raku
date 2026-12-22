// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { LinkDialog } from "./LinkDialog";

afterEach(cleanup);

const setup = (over: Partial<React.ComponentProps<typeof LinkDialog>> = {}) => {
  const onApply = vi.fn();
  const onCancel = vi.fn();
  const onRemove = vi.fn();
  render(<LinkDialog open href="" onApply={onApply} onCancel={onCancel} {...over} />);
  return { onApply, onCancel, onRemove, box: () => screen.getByLabelText("Web address") as HTMLInputElement };
};

describe("LinkDialog", () => {
  it("renders nothing when closed", () => {
    setup({ open: false });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("starts with the box focused, empty for a new link", () => {
    const { box } = setup();
    expect(screen.getByRole("heading", { name: "Add a link" })).toBeTruthy();
    expect(document.activeElement).toBe(box());
    expect(box().value).toBe("");
  });

  it("starts from the current address when editing, and offers Remove link", () => {
    const { box, onRemove } = setup({ href: "https://old.example", onRemove: undefined });
    expect(screen.getByRole("heading", { name: "Edit link" })).toBeTruthy();
    expect(box().value).toBe("https://old.example");
    expect(screen.queryByRole("button", { name: "Remove link" })).toBeNull();
    cleanup();
    const again = setup({ href: "https://old.example", onRemove });
    fireEvent.click(screen.getByRole("button", { name: "Remove link" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(again.onApply).not.toHaveBeenCalled();
  });

  it("applies the cleaned-up address on Enter or on the button", () => {
    const { box, onApply } = setup();
    fireEvent.change(box(), { target: { value: " example.com " } });
    fireEvent.submit(box().closest("form")!);
    expect(onApply).toHaveBeenLastCalledWith("https://example.com");
    fireEvent.click(screen.getByRole("button", { name: "Add link" }));
    expect(onApply).toHaveBeenCalledTimes(2);
  });

  it("explains a wrong address, keeps the box, and clears the message when typing again", () => {
    const { box, onApply } = setup();
    fireEvent.change(box(), { target: { value: "javascript:alert(1)" } });
    fireEvent.submit(box().closest("form")!);
    expect(onApply).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("web address");
    expect(box().getAttribute("aria-invalid")).toBe("true");
    fireEvent.change(box(), { target: { value: "example.com" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps Ctrl shortcuts from reaching the app behind it", () => {
    const behind = vi.fn();
    window.addEventListener("keydown", behind);
    const { box } = setup();
    fireEvent.keyDown(box(), { key: "w", ctrlKey: true });
    fireEvent.keyDown(box(), { key: "n", metaKey: true });
    expect(behind).not.toHaveBeenCalled();
    window.removeEventListener("keydown", behind);
  });

  it("cancels on Escape, on Cancel and on a click outside the box", () => {
    const { onCancel } = setup();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("dialog"));
    expect(onCancel).toHaveBeenCalledTimes(3);
  });
});
