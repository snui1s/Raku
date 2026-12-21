import { useEffect, useRef, useState } from "react";
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { Check, Copy } from "lucide-react";
import { ICON } from "../ui/styles";
import { copyText } from "../../utils/clipboard";
import { LANGUAGES, canonicalLanguage } from "../../utils/highlight";

type CopyState = "idle" | "copied" | "failed";

/** A code block with a header (language, line count, Copy) and a line number gutter. The colours come from highlight.ts. */
export function CodeBlockView({ node, updateAttributes }: NodeViewProps) {
  const [copy, setCopy] = useState<CopyState>("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const language = canonicalLanguage(node.attrs.language as string | null);
  const text = node.textContent;
  const lines = text.split("\n").length;

  const onCopy = async () => {
    const ok = await copyText(text);
    setCopy(ok ? "copied" : "failed");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopy("idle"), 1600);
  };

  return (
    <NodeViewWrapper className="cb">
      <div className="cb-h" contentEditable={false}>
        <select
          value={language}
          aria-label="Code language"
          onChange={(e) => updateAttributes({ language: e.target.value === "plain" ? null : e.target.value })}
        >
          {LANGUAGES.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </select>
        <span className="cb-count">
          {lines} {lines === 1 ? "line" : "lines"}
        </span>
        <button type="button" onClick={onCopy} aria-label="Copy code" className={copy === "failed" ? "failed" : ""}>
          {/* the button keeps its place; the new label fades in (one state change, not a swap) */}
          <span key={copy} className="inline-flex items-center gap-1 transition-opacity duration-(--motion-ui) ease-(--ease-out) starting:opacity-0">
            {copy === "copied" ? <Check size={ICON.inline} /> : <Copy size={ICON.inline} />}
            {copy === "copied" ? "Copied" : copy === "failed" ? "Copy failed" : "Copy"}
          </span>
        </button>
      </div>
      <div className="cb-body">
        <div className="cb-gutter" aria-hidden="true" contentEditable={false}>
          {Array.from({ length: lines }, (_, i) => (
            <span key={i}>{i + 1}</span>
          ))}
        </div>
        <pre>
          <NodeViewContent as="div" className="cb-code" />
        </pre>
      </div>
    </NodeViewWrapper>
  );
}
