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
    const menu = screen.getByRole("menu").parentElement as HTMLElement;
    expect(menu.style.left).toBe("50px");
    expect(menu.style.top).toBe("60px");
  });

  it("sits above every dialog, so a right-click in a dialog's box can be used", () => {
    setup([{ label: "Paste", run: vi.fn() }]);
    // dialogs use z-100 and the palette z-200
    expect((screen.getByRole("menu").parentElement as HTMLElement).className).toContain("z-[400]");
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

  it("shows a tick on a choice that is on, and says so to a screen reader", () => {
    setup([
      { label: "Bold", checked: true, run: vi.fn() },
      { label: "Italic", checked: false, run: vi.fn() },
    ]);
    const bold = screen.getByRole("menuitemcheckbox", { name: "Bold" });
    expect(bold.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("menuitemcheckbox", { name: "Italic" }).getAttribute("aria-checked")).toBe("false");
    expect(bold.querySelector("svg")).toBeTruthy();
  });

  describe("submenus", () => {
    const items = (): ContextMenuItem[] => [
      { label: "Copy", run: vi.fn() },
      {
        label: "Format",
        submenu: [
          { label: "Bold", run: vi.fn() },
          { label: "Italic", run: vi.fn() },
        ],
      },
    ];

    it("opens beside its row when the pointer moves onto it, and closes when it moves to another row", () => {
      setup(items());
      expect(screen.queryByRole("menuitem", { name: "Bold" })).toBeNull();
      const format = screen.getByRole("menuitem", { name: "Format" });
      expect(format.getAttribute("aria-haspopup")).toBe("menu");
      fireEvent.mouseEnter(format);
      expect(screen.getByRole("menuitem", { name: "Bold" })).toBeTruthy();
      expect(format.getAttribute("aria-expanded")).toBe("true");
      fireEvent.mouseEnter(screen.getByRole("menuitem", { name: "Copy" }));
      expect(screen.queryByRole("menuitem", { name: "Bold" })).toBeNull();
    });

    it("runs an item of the submenu and closes the whole menu", () => {
      const list = items();
      const sub = (list[1] as { submenu: { run: () => void }[] }).submenu;
      const { onClose } = setup(list);
      fireEvent.click(screen.getByRole("menuitem", { name: "Format" }));
      fireEvent.click(screen.getByRole("menuitem", { name: "Italic" }));
      expect(sub[1].run).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("opens with the right arrow, moves inside it, and the left arrow goes back to its row", () => {
      setup(items(), true);
      const root = screen.getByRole("menu");
      fireEvent.keyDown(root, { key: "ArrowDown" });
      expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Format" }));
      fireEvent.keyDown(document.activeElement as Element, { key: "ArrowRight" });
      expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Bold" }));
      fireEvent.keyDown(document.activeElement as Element, { key: "ArrowDown" });
      expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Italic" }));
      fireEvent.keyDown(document.activeElement as Element, { key: "ArrowLeft" });
      expect(screen.queryByRole("menuitem", { name: "Italic" })).toBeNull();
      expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Format" }));
    });

    it("a press inside the submenu does not close the menu", () => {
      const { onClose } = setup(items());
      fireEvent.click(screen.getByRole("menuitem", { name: "Format" }));
      fireEvent.mouseDown(screen.getByRole("menuitem", { name: "Bold" }));
      expect(onClose).not.toHaveBeenCalled();
    });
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
