import { useCallback, useState } from "react";
import { SIDE_WIDTH_DEFAULT, clampSideWidth, parseSideWidth } from "../utils/sideWidth";

const STORAGE_KEY = "raku-side-width";

const load = (): number => {
  try {
    return parseSideWidth(localStorage.getItem(STORAGE_KEY));
  } catch {
    return SIDE_WIDTH_DEFAULT;
  }
};

/** The width of the side panel in rem, kept between runs. */
export function useSideWidth() {
  const [width, setWidthState] = useState<number>(load);

  const setWidth = useCallback((rem: number) => {
    const next = clampSideWidth(rem);
    setWidthState(next);
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // storage unavailable: the width just won't be remembered
    }
  }, []);

  const reset = useCallback(() => setWidth(SIDE_WIDTH_DEFAULT), [setWidth]);

  return { width, setWidth, reset };
}
