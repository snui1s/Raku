// Width of the side panel (notes, search, outline, tags), in rem so it follows the interface scale.

export const SIDE_WIDTH_DEFAULT = 15.5;
export const SIDE_WIDTH_MIN = 12.5;
export const SIDE_WIDTH_MAX = 30;

/** Keep a width inside the limits, in steps of a quarter rem. Anything that is not a finite number gives the default. */
export function clampSideWidth(rem: number): number {
  if (!Number.isFinite(rem)) return SIDE_WIDTH_DEFAULT;
  const stepped = Math.round(rem * 4) / 4;
  return Math.min(SIDE_WIDTH_MAX, Math.max(SIDE_WIDTH_MIN, stepped));
}

/** Read a width saved as text. A missing or broken value gives the default. */
export function parseSideWidth(raw: unknown): number {
  if (typeof raw !== "string" || raw.trim() === "") return SIDE_WIDTH_DEFAULT;
  return clampSideWidth(Number(raw));
}
