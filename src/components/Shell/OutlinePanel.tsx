import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/react";
import { outlineOf, type OutlineItem } from "../../utils/docInfo";

interface OutlinePanelProps {
  editor: Editor | null; // the editor of the note that has the caret
}

const REFRESH_DELAY = 150; // reading the headings of a long note on every key press is not needed

/** The headings of the open note. Click one to go there. */
export function OutlinePanel({ editor }: OutlinePanelProps) {
  const [items, setItems] = useState<OutlineItem[]>([]);
  const [caret, setCaret] = useState(0);

  useEffect(() => {
    if (!editor || editor.isDestroyed) {
      setItems([]);
      return;
    }
    const read = () => setItems(outlineOf(editor.getJSON()));
    const where = () => setCaret(editor.state.selection.from);
    read();
    where();

    let timer: number | undefined;
    const onTransaction = ({ transaction }: { transaction: { docChanged: boolean } }) => {
      if (!transaction.docChanged) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(read, REFRESH_DELAY);
    };
    editor.on("transaction", onTransaction);
    editor.on("selectionUpdate", where);
    return () => {
      window.clearTimeout(timer);
      editor.off("transaction", onTransaction);
      editor.off("selectionUpdate", where);
    };
  }, [editor]);

  const go = (item: OutlineItem) => {
    if (!editor || editor.isDestroyed) return;
    editor.chain().focus().setTextSelection(item.pos + 1).run();
    const heading = editor.view.nodeDOM(item.pos) as HTMLElement | null;
    heading?.scrollIntoView?.({ block: "start", behavior: "smooth" });
  };

  // The heading the caret is under: the last one that starts before it
  let current = -1;
  items.forEach((item, i) => {
    if (item.pos < caret) current = i;
  });
  const top = items.length ? Math.min(...items.map((i) => i.level)) : 1;

  return (
    <aside className="w-full shrink-0 min-h-0 flex flex-col border-r bg-app-sidebar border-app-border" aria-label="Outline">
      <div className="h-8 shrink-0 pl-3 flex items-center text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-app-muted">
        Outline
      </div>
      <div className="flex-1 overflow-y-auto pb-3">
        {items.length === 0 ? (
          <p className="mx-3 mt-2 text-xs text-app-muted">No headings in this note. Use the heading button in the toolbar to add some.</p>
        ) : (
          <ul>
            {items.map((item, i) => (
              <li key={`${item.pos}-${item.text}`}>
                <button
                  onClick={() => go(item)}
                  data-level={item.level}
                  aria-current={i === current ? "location" : undefined}
                  title={item.text}
                  style={{ paddingLeft: `${0.75 + (item.level - top) * 0.75}rem` }}
                  className={`w-full text-left pr-3 h-(--row) flex items-center cursor-pointer truncate text-(length:--fs) transition-colors hover:bg-app-tertiary ${
                    i === current
                      ? "bg-accent/15 font-medium text-app-text shadow-[inset_2px_0_0_var(--color-accent)]"
                      : item.level === top
                        ? "text-app-text"
                        : "text-app-muted"
                  }`}
                >
                  <span className="truncate">{item.text}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
