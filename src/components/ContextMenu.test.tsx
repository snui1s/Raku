// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ContextMenu, type ContextMenuItem } from "./ContextMenu";

afterEach(cleanup);

const setup = (items: ContextMenuItem[], fromKeyboard = false) => {
  const onClose = vi.fn();
  render(<ContextMenu x={50} y={60} label="Text actions" items={items} onClose={onClose} fromKeyboard={fromKeyboard} />);
  return { onClose };
};

describe("ContextMenu", () => {
  it("lists its items with their key hints, and a separator", () => {
    setup([{ label: "Copy", hint: "Ctrl+C", run: vi.fn() }, "separator", { label: "Select all", run: vi.fn() }]);
    expect(screen.getByRole("menu", { name: "Text actions" })).toBeTruthy();
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["CopyCtrl+C", "Select all"]);
    expect(screen.getByRole("separator")).toBeTruthy();
  });

  it("opens at the pointer", () => {
    setup([{ label: "Copy", run: vi.fn() }]);
    const menu = screen.getByRole("menu");
    expect(menu.style.left).toBe("50px");
    expect(menu.style.top).toBe("60px");
  });

  it("runs an item and closes", () => {
    const run = vi.fn();
    const { onClose } = setup([{ label: "Copy", run }]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Copy" }));
    expect(run).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not run a disabled item", () => {
    const run = vi.fn();
    setup([{ label: "Cut", disabled: true, run }]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Cut" }));
    expect(run).not.toHaveBeenCalled();
  });

  it("closes on Escape, on a press outside, and on scroll, but not on a press inside", () => {
    const { onClose } = setup([{ label: "Copy", run: vi.fn() }]);
    fireEvent.mouseDown(screen.getByRole("menuitem"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.mouseDown(document.body);
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.scroll(window);
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("keeps a press on a row from taking the focus off the text", () => {
    setup([{ label: "Copy", run: vi.fn() }]);
    const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    screen.getByRole("menuitem").dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
  });

  it("opened from the keyboard, focuses the first enabled item and moves with the arrow keys", () => {
    setup(
      [
        { label: "Cut", disabled: true, run: vi.fn() },
        { label: "Copy", run: vi.fn() },
        { label: "Paste", run: vi.fn() },
      ],
      true,
    );
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Copy" }));
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Paste" }));
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Copy" }));
    fireEvent.keyDown(screen.getByRole("menu"), { key: "End" });
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Paste" }));
  });

  it("with the mouse, leaves the focus where it was", () => {
    const outside = document.createElement("input");
    document.body.appendChild(outside);
    outside.focus();
    setup([{ label: "Copy", run: vi.fn() }]);
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });
});
