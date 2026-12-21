// Font size of text in a note, in px. Pure, so it can be unit tested.

export const FONT_SIZE_MIN = 8;
export const FONT_SIZE_MAX = 96;

/** The size of body text at 100% paper zoom (see .ProseMirror in index.css). */
export const BODY_FONT_SIZE = 17;

// Heading sizes relative to the body, the same as h1-h4 in index.css
const HEADING_EM: Record<number, number> = { 1: 1.88, 2: 1.41, 3: 1.18, 4: 1.035 };

export const clampFontSize = (px: number): number =>
  Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, Math.round(px)));

/** Read "18px", "18" or the zoomed "calc(18px * ...)" the editor writes. Anything else is null. */
export function parseFontSize(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const m = value.trim().match(/^(?:calc\(\s*)?(\d+(?:\.\d+)?)(px)?(?:\s*\*.*\))?$/);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** The size text has when it has no size of its own: the body size, or the size of its heading. */
export function baseFontSize(blockType: string, level?: number): number {
  if (blockType === "heading" && level && HEADING_EM[level]) return Math.round(BODY_FONT_SIZE * HEADING_EM[level]);
  return BODY_FONT_SIZE;
}

/** The CSS for a size, so it grows with the paper zoom like the rest of the note. */
export const fontSizeCss = (px: number): string => `calc(${px}px * var(--zoom, 1))`;
