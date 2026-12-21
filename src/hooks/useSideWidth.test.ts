// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useSideWidth } from "./useSideWidth";
import { SIDE_WIDTH_DEFAULT, SIDE_WIDTH_MAX } from "../utils/sideWidth";

const KEY = "raku-side-width";

beforeEach(() => localStorage.clear());

describe("useSideWidth", () => {
  it("starts at the default width", () => {
    expect(renderHook(() => useSideWidth()).result.current.width).toBe(SIDE_WIDTH_DEFAULT);
  });

  it("starts from the saved width", () => {
    localStorage.setItem(KEY, "22");
    expect(renderHook(() => useSideWidth()).result.current.width).toBe(22);
  });

  it("starts at the default when the saved value is broken", () => {
    localStorage.setItem(KEY, "wide");
    expect(renderHook(() => useSideWidth()).result.current.width).toBe(SIDE_WIDTH_DEFAULT);
  });

  it("changes the width, keeps it inside the limits, and saves it", () => {
    const { result } = renderHook(() => useSideWidth());
    act(() => result.current.setWidth(20));
    expect(result.current.width).toBe(20);
    expect(localStorage.getItem(KEY)).toBe("20");
    act(() => result.current.setWidth(999));
    expect(result.current.width).toBe(SIDE_WIDTH_MAX);
    expect(localStorage.getItem(KEY)).toBe(String(SIDE_WIDTH_MAX));
  });

  it("goes back to the default", () => {
    const { result } = renderHook(() => useSideWidth());
    act(() => result.current.setWidth(25));
    act(() => result.current.reset());
    expect(result.current.width).toBe(SIDE_WIDTH_DEFAULT);
  });

  it("still works when the storage is not available", () => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new Error("full");
    };
    try {
      const { result } = renderHook(() => useSideWidth());
      act(() => result.current.setWidth(21));
      expect(result.current.width).toBe(21);
    } finally {
      Storage.prototype.setItem = original;
    }
  });
});
