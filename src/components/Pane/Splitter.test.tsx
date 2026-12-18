// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { Splitter } from "./Splitter";

afterEach(cleanup);

// jsdom has no layout, so the container of the bar is given a size by hand
const box = (width: number, height: number) =>
  ({ left: 100, top: 50, width, height, right: 100 + width, bottom: 50 + height, x: 100, y: 50, toJSON: () => ({}) }) as DOMRect;

const setup = (orientation: "vertical" | "horizontal" = "vertical", ratio = 0.5) => {
  const onRatio = vi.fn();
  const { container } = render(
    <div data-testid="area">
      <Splitter orientation={orientation} ratio={ratio} onRatio={onRatio} />
    </div>
  );
  const area = container.firstElementChild as HTMLElement;
  area.getBoundingClientRect = () => box(1000, 600);
  return { onRatio, bar: screen.getByRole("separator") };
};

const drag = (bar: HTMLElement, to: { x?: number; y?: number }) => {
  fireEvent.pointerDown(bar, { clientX: 600, clientY: 350 });
  fireEvent(window, new MouseEvent("pointermove", { clientX: to.x ?? 600, clientY: to.y ?? 350 }));
  fireEvent(window, new MouseEvent("pointerup"));
};

describe("Splitter", () => {
  it("is a separator that says how the panes are split", () => {
    const { bar } = setup("vertical", 0.4);
    expect(bar.getAttribute("aria-orientation")).toBe("vertical");
    expect(bar.getAttribute("aria-valuenow")).toBe("40");
    expect(bar.getAttribute("aria-valuemin")).toBe("20");
    expect(bar.getAttribute("aria-valuemax")).toBe("80");
    expect(bar.tabIndex).toBe(0);
  });

  it("follows the pointer between two columns", () => {
    const { bar, onRatio } = setup("vertical");
    drag(bar, { x: 400 }); // (400 - left 100) / width 1000
    expect(onRatio).toHaveBeenLastCalledWith(0.3);
  });

  it("follows the pointer between two rows", () => {
    const { bar, onRatio } = setup("horizontal");
    drag(bar, { y: 230 }); // (230 - top 50) / height 600
    expect(onRatio).toHaveBeenLastCalledWith(0.3);
  });

  it("does not go past the limits", () => {
    const { bar, onRatio } = setup("vertical");
    drag(bar, { x: 5000 });
    expect(onRatio).toHaveBeenLastCalledWith(0.8);
    drag(bar, { x: -500 });
    expect(onRatio).toHaveBeenLastCalledWith(0.2);
  });

  it("stops following the pointer once it is released", () => {
    const { bar, onRatio } = setup("vertical");
    drag(bar, { x: 400 });
    onRatio.mockClear();
    fireEvent(window, new MouseEvent("pointermove", { clientX: 800 }));
    expect(onRatio).not.toHaveBeenCalled();
  });

  it("moves with the arrow keys, and jumps with Home and End", () => {
    const { bar, onRatio } = setup("vertical", 0.5);
    fireEvent.keyDown(bar, { key: "ArrowRight" });
    expect(onRatio).toHaveBeenLastCalledWith(0.52);
    fireEvent.keyDown(bar, { key: "ArrowLeft" });
    expect(onRatio).toHaveBeenLastCalledWith(0.48);
    fireEvent.keyDown(bar, { key: "Home" });
    expect(onRatio).toHaveBeenLastCalledWith(0.2);
    fireEvent.keyDown(bar, { key: "End" });
    expect(onRatio).toHaveBeenLastCalledWith(0.8);
  });

  it("uses the up and down arrows between two rows, and ignores the others", () => {
    const { bar, onRatio } = setup("horizontal", 0.5);
    fireEvent.keyDown(bar, { key: "ArrowDown" });
    expect(onRatio).toHaveBeenLastCalledWith(0.52);
    onRatio.mockClear();
    fireEvent.keyDown(bar, { key: "ArrowLeft" });
    fireEvent.keyDown(bar, { key: "a" });
    expect(onRatio).not.toHaveBeenCalled();
  });

  it("does not step past the limits with the keys", () => {
    const { bar, onRatio } = setup("vertical", 0.79);
    fireEvent.keyDown(bar, { key: "ArrowRight" });
    expect(onRatio).toHaveBeenLastCalledWith(0.8);
  });
});
