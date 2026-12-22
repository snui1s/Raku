import { useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { Minus, Plus } from "lucide-react";
import { AVAILABLE_FONT_SIZES } from "../../constants/app";
import { parseFontSize } from "../../utils/fontSize";
import { selectionFontSize } from "../../utils/fontSizeStep";
import { shortcut } from "../../utils/platform";
import { ICON, menuItem, menuPanel, toolBtn } from "../ui/styles";

interface FontSizeControlProps {
  editor: Editor;
  open: boolean; // the list of sizes is showing
  onOpenChange: (open: boolean) => void;
}

const stepBtn = `${toolBtn()} min-w-6! px-1!`;

/** Font size of the selected text: - and + one px at a time, and a box to type a size that also offers a
 * list of common sizes while it has the focus. */
export function FontSizeControl({ editor, open, onOpenChange }: FontSizeControlProps) {
  // What is typed in the box while it has the focus; null shows the size of the selection. The ref is read
  // by the blur that follows when the editor takes the focus back, which would see an old render's value.
  const [draft, setDraftState] = useState<string | null>(null);
  const draftRef = useRef<string | null>(null);
  const setDraft = (value: string | null) => {
    draftRef.current = value;
    setDraftState(value);
  };
  const current = selectionFontSize(editor.state);
  const shown = draft ?? (current === null ? "–" : String(current));

  const step = (delta: number) => {
    editor.chain().focus().stepFontSize(delta).run();
    setDraft(null);
  };

  const commit = (focusEditor: boolean) => {
    const typed = draftRef.current;
    const px = typed === null ? null : parseFontSize(typed);
    setDraft(null);
    if (px === null) return;
    const chain = editor.chain();
    (focusEditor ? chain.focus() : chain).setFontSizePx(px).run();
  };

  return (
    <div className="relative flex items-center">
      <button onClick={() => step(-1)} className={stepBtn} aria-label="Smaller text" title={`Smaller text (${shortcut("Mod+Shift+<")})`}>
        <Minus size={ICON.inline} />
      </button>
      <input
        aria-label="Font size"
        title="Font size (px)"
        inputMode="numeric"
        value={shown}
        aria-haspopup="menu"
        aria-expanded={open}
        // A size is picked from the list or typed, so a right-click here has no text menu and does not open the list
        data-no-context-menu
        onMouseDown={(e) => {
          if (e.button === 2) e.preventDefault();
        }}
        onFocus={(e) => {
          setDraft(current === null ? "" : String(current));
          e.currentTarget.select();
          onOpenChange(true);
        }}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit(true);
          } else if (e.key === "Escape") {
            e.preventDefault();
            setDraft(null);
            onOpenChange(false);
            editor.commands.focus();
          } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            editor.commands.stepFontSize(e.key === "ArrowUp" ? 1 : -1);
            const now = selectionFontSize(editor.state);
            setDraft(now === null ? "" : String(now));
          }
        }}
        onBlur={() => {
          commit(false);
          onOpenChange(false);
        }}
        className="h-6 w-9 rounded border border-transparent bg-transparent text-center text-xs tabular-nums text-app-text outline-none transition-[border-color,background-color] duration-(--motion-ui) ease-(--ease-out) hover:border-app-border focus:border-accent focus:bg-app-main"
      />
      <button onClick={() => step(1)} className={stepBtn} aria-label="Bigger text" title={`Bigger text (${shortcut("Mod+Shift+>")})`}>
        <Plus size={ICON.inline} />
      </button>
      {open && (
        <div role="menu" aria-label="Font sizes" className={`${menuPanel} absolute top-full left-0 mt-1 p-1 min-w-24 max-h-72 overflow-y-auto origin-top-left`}>
          {AVAILABLE_FONT_SIZES.map((px) => (
            <button
              key={px}
              role="menuitemradio"
              aria-checked={current === px}
              aria-label={String(px)}
              className={`${menuItem(current === px)} justify-between tabular-nums`}
              // keep the focus in the box until the click lands, or the list would close first
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setDraft(null); // what was typed in the box is not applied after this
                editor.chain().focus().setFontSizePx(px).run();
                onOpenChange(false);
              }}
            >
              <span>{px}px</span>
              {current === px && <span className="text-xs text-accent">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
