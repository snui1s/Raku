// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { SideResizer } from "./SideResizer";
import { SIDE_WIDTH_DEFAULT, SIDE_WIDTH_MAX, SIDE_WIDTH_MIN } from "../../utils/sideWidth";

afterEach(cleanup);

// the root font size is 16px in jsdom, so 1rem = 16px
const setup = (width = 15.5) => {
  const onWidth = vi.fn();
  const onDragging = vi.fn();
  const onReset = vi.fn();
  render(<SideResizer width={width} onWidth={onWidth} onDragging={onDragging} onReset={onReset} />);
  return { onWidth, onDragging, onReset, bar: screen.getByRole("separator") };
};

const drag = (bar: HTMLElement, from: number, to: number) => {
  fireEvent.pointerDown(bar, { clientX: from });
  fireEvent(window, new MouseEvent("pointermove", { clientX: to }));
  fireEvent(window, new MouseEvent("pointerup"));
};

describe("SideResizer", () => {
  it("is a vertical separator that says how wide the panel is", () => {
    const { bar } = setup(20);
    expect(bar.getAttribute("aria-orientation")).toBe("vertical");
    expect(bar.getAttribute("aria-label")).toBe("Resize side panel");
    expect(bar.getAttribute("aria-valuenow")).toBe("320");
    expect(bar.getAttribute("aria-valuemin")).toBe(String(SIDE_WIDTH_MIN * 16));
    expect(bar.getAttribute("aria-valuemax")).toBe(String(SIDE_WIDTH_MAX * 16));
    expect(bar.tabIndex).toBe(0);
  });

  it("widens by as much as the pointer moves", () => {
    const { bar, onWidth } = setup(15.5);
    drag(bar, 300, 364); // 64px = 4rem
    expect(onWidth).toHaveBeenLastCalledWith(19.5);
  });

  it("narrows when the pointer moves left", () => {
    const { bar, onWidth } = setup(20);
    drag(bar, 400, 336);
    expect(onWidth).toHaveBeenLastCalledWith(16);
  });

  it("does not go past the limits", () => {
    const { bar, onWidth } = setup(15.5);
    drag(bar, 300, 5000);
    expect(onWidth).toHaveBeenLastCalledWith(SIDE_WIDTH_MAX);
    drag(bar, 300, -5000);
    expect(onWidth).toHaveBeenLastCalledWith(SIDE_WIDTH_MIN);
  });

  it("says when a drag starts and when it ends", () => {
    const { bar, onDragging } = setup();
    fireEvent.pointerDown(bar, { clientX: 300 });
    expect(onDragging).toHaveBeenLastCalledWith(true);
    fireEvent(window, new MouseEvent("pointerup"));
    expect(onDragging).toHaveBeenLastCalledWith(false);
  });

  it("stops following the pointer once it is released", () => {
    const { bar, onWidth } = setup();
    drag(bar, 300, 364);
    const calls = onWidth.mock.calls.length;
    fireEvent(window, new MouseEvent("pointermove", { clientX: 600 }));
    expect(onWidth.mock.calls.length).toBe(calls);
  });

  it("changes with the arrow keys, and goes to the ends with Home and End", () => {
    const { bar, onWidth } = setup(20);
    fireEvent.keyDown(bar, { key: "ArrowRight" });
    expect(onWidth).toHaveBeenLastCalledWith(21);
    fireEvent.keyDown(bar, { key: "ArrowLeft" });
    expect(onWidth).toHaveBeenLastCalledWith(19);
    fireEvent.keyDown(bar, { key: "Home" });
    expect(onWidth).toHaveBeenLastCalledWith(SIDE_WIDTH_MIN);
    fireEvent.keyDown(bar, { key: "End" });
    expect(onWidth).toHaveBeenLastCalledWith(SIDE_WIDTH_MAX);
  });

  it("leaves other keys alone", () => {
    const { bar, onWidth } = setup();
    const notHandled = fireEvent.keyDown(bar, { key: "a" });
    expect(notHandled).toBe(true);
    expect(onWidth).not.toHaveBeenCalled();
  });

  it("goes back to the usual width on a double click or Enter", () => {
    const { bar, onReset } = setup(25);
    fireEvent.doubleClick(bar);
    expect(onReset).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(bar, { key: "Enter" });
    expect(onReset).toHaveBeenCalledTimes(2);
  });

  it("knows what the usual width is", () => {
    expect(SIDE_WIDTH_DEFAULT).toBe(15.5);
  });
});
