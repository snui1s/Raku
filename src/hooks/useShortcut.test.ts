// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useShortcut } from "./useShortcut";

afterEach(() => vi.restoreAllMocks());

const press = (init: KeyboardEventInit) => {
  const e = new KeyboardEvent("keydown", { cancelable: true, bubbles: true, ...init });
  window.dispatchEvent(e);
  return e;
};

describe("useShortcut", () => {
  it("runs the handler on Ctrl+key and on Cmd+key, and stops the browser's own action", () => {
    const handler = vi.fn();
    renderHook(() => useShortcut("w", handler));
    expect(press({ key: "w", ctrlKey: true }).defaultPrevented).toBe(true);
    expect(press({ key: "w", metaKey: true }).defaultPrevented).toBe(true);
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it("ignores the key without Ctrl or Cmd", () => {
    const handler = vi.fn();
    renderHook(() => useShortcut("w", handler));
    expect(press({ key: "w" }).defaultPrevented).toBe(false);
    expect(handler).not.toHaveBeenCalled();
  });

  it("leaves Ctrl+Shift+key and Ctrl+Alt+key to other shortcuts", () => {
    const handler = vi.fn();
    renderHook(() => useShortcut("w", handler));
    press({ key: "W", ctrlKey: true, shiftKey: true });
    press({ key: "w", ctrlKey: true, altKey: true });
    expect(handler).not.toHaveBeenCalled();
  });

  it("matches a capital letter (caps lock) and ignores other keys", () => {
    const handler = vi.fn();
    renderHook(() => useShortcut("w", handler));
    press({ key: "W", ctrlKey: true });
    press({ key: "q", ctrlKey: true });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("works with a Thai keyboard layout, by the physical key", () => {
    const handler = vi.fn();
    renderHook(() => useShortcut("w", handler));
    expect(press({ key: "ไ", code: "KeyW", ctrlKey: true }).defaultPrevented).toBe(true);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("always calls the latest handler and stops listening when unmounted", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = renderHook(({ fn }) => useShortcut("w", fn), { initialProps: { fn: first } });
    rerender({ fn: second });
    press({ key: "w", ctrlKey: true });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    unmount();
    press({ key: "w", ctrlKey: true });
    expect(second).toHaveBeenCalledTimes(1);
  });
});
