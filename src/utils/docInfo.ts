// Facts about a note, worked out from its Tiptap JSON or its plain text. Pure, so it can be unit tested.

interface JsonNode {
  type?: string;
  text?: string;
  attrs?: { level?: number };
  content?: JsonNode[];
}

export interface OutlineItem {
  level: number;
  text: string;
  pos: number; // ProseMirror position just before the heading
}

// Nodes that have no content and take one position (everything else that is empty takes two)
const LEAF_TYPES = new Set(["image", "hardBreak", "horizontalRule"]);

const isNode = (v: unknown): v is JsonNode => typeof v === "object" && v !== null && !Array.isArray(v);

const sizeOf = (n: JsonNode): number => {
  if (n.type === "text") return n.text?.length ?? 0;
  if (Array.isArray(n.content)) return 2 + n.content.reduce((sum, c) => sum + (isNode(c) ? sizeOf(c) : 0), 0);
  return LEAF_TYPES.has(n.type ?? "") ? 1 : 2;
};

const textOf = (n: JsonNode): string =>
  n.type === "text" ? (n.text ?? "") : (n.content ?? []).map((c) => (isNode(c) ? textOf(c) : "")).join("");

// Headings of a note in reading order, with the position the editor can scroll to
export function outlineOf(json: unknown): OutlineItem[] {
  const out: OutlineItem[] = [];

  const walk = (nodes: JsonNode[], start: number) => {
    let pos = start;
    for (const n of nodes) {
      if (!isNode(n)) continue;
      if (n.type === "heading") {
        const text = textOf(n).trim();
        if (text) out.push({ level: n.attrs?.level ?? 1, text, pos });
      }
      if (Array.isArray(n.content) && n.type !== "text") walk(n.content, pos + 1);
      pos += sizeOf(n);
    }
  };

  if (isNode(json) && Array.isArray(json.content)) walk(json.content, 0);
  return out;
}

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("th", { granularity: "word" }) : null;

// Words and characters of plain text. Thai has no spaces, so words come from the browser's dictionary
// when it has one. Line breaks between blocks are not characters.
export function statsOf(text: string): { words: number; chars: number } {
  const chars = Array.from(text.replace(/[\r\n]/g, "")).length;
  const words = segmenter
    ? Array.from(segmenter.segment(text)).filter((s) => s.isWordLike).length
    : text.split(/\s+/).filter(Boolean).length;
  return { words, chars };
}
