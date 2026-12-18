// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useNarrow } from "./useNarrow";

const resizeTo = (width: number) =>
  act(() => {
    Object.defineProperty(window, "innerWidth", { value: width, configurable: true });
    window.dispatchEvent(new Event("resize"));
  });

afterEach(() => resizeTo(1024));

describe("useNarrow", () => {
  it("starts from the width of the window", () => {
    Object.defineProperty(window, "innerWidth", { value: 800, configurable: true });
    expect(renderHook(() => useNarrow()).result.current).toBe(true);
    Object.defineProperty(window, "innerWidth", { value: 1200, configurable: true });
    expect(renderHook(() => useNarrow()).result.current).toBe(false);
  });

  it("follows the window when it is resized", () => {
    resizeTo(1200);
    const { result } = renderHook(() => useNarrow());
    expect(result.current).toBe(false);
    resizeTo(899);
    expect(result.current).toBe(true);
    resizeTo(900);
    expect(result.current).toBe(false);
  });

  it("uses the limit it is given", () => {
    resizeTo(1000);
    expect(renderHook(() => useNarrow(1100)).result.current).toBe(true);
    expect(renderHook(() => useNarrow(1000)).result.current).toBe(false);
  });

  it("stops listening when it is removed", () => {
    resizeTo(1200);
    const { result, unmount } = renderHook(() => useNarrow());
    unmount();
    resizeTo(500);
    expect(result.current).toBe(false);
  });
});
