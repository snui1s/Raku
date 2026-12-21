// Tags of a note: short labels, kept as a JSON list of text in the database (column notes.tags).
// Everything here is pure, so it can be unit tested.

export const MAX_TAG_LENGTH = 40;

// The key two spellings of a tag share when they count as the same tag (case and Unicode form do not matter)
export const tagKey = (tag: string): string => tag.normalize("NFC").toLocaleLowerCase();
const keyOf = tagKey;

const clean = (raw: string): string =>
  raw
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^#+/, "")
    .trim()
    .slice(0, MAX_TAG_LENGTH)
    .trim();

/** Trim, drop empty ones and a leading #, merge repeats (first spelling and order win). Never throws. */
export function normalizeTags(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== "string") continue;
    const tag = clean(item);
    if (!tag) continue;
    const key = keyOf(tag);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
  }
  return out;
}

/** Read what the database holds in notes.tags (a JSON list). Anything unreadable is "no tags". */
export function parseTags(raw: unknown): string[] {
  if (typeof raw !== "string" || raw === "") return [];
  try {
    return normalizeTags(JSON.parse(raw));
  } catch {
    return [];
  }
}

/** The text to store in notes.tags */
export const tagsToText = (tags: string[]): string => JSON.stringify(normalizeTags(tags));

export const withTag = (tags: string[], tag: string): string[] => normalizeTags([...tags, tag]);

export const withoutTag = (tags: string[], tag: string): string[] => {
  const key = keyOf(clean(tag));
  return tags.filter((t) => keyOf(t) !== key);
};

/** How many notes use each tag: most used first, then by name. Tags that differ only by case are one. */
export function countTags(notes: { tags: string[] }[]): { tag: string; count: number }[] {
  const counts = new Map<string, { tag: string; count: number }>();
  for (const note of notes) {
    for (const tag of normalizeTags(note.tags)) {
      const key = keyOf(tag);
      const entry = counts.get(key);
      if (entry) entry.count += 1;
      else counts.set(key, { tag, count: 1 });
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
