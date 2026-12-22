import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { menuItem, menuPanel } from "./ui/styles";

export type ContextMenuItem =
  | "separator"
  | {
      label: string;
      /** Shown on the right, for example "Ctrl+C". */
      hint?: string;
      disabled?: boolean;
      run: () => void | Promise<void>;
    };

interface ContextMenuProps {
  /** Where the pointer was. */
  x: number;
  y: number;
  items: ContextMenuItem[];
  label: string;
  onClose: () => void;
  /** Opened from the keyboard (the menu key): the focus goes into the menu. A mouse click leaves it where it was. */
  fromKeyboard?: boolean;
}

const EDGE = 8;

/** A small menu that opens at the pointer. It replaces the browser's own right-click menu. */
export function ContextMenu({ x, y, items, label, onClose, fromKeyboard = false }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  // Keep the whole menu on screen: slide left, or open upward when there is no room below
  useLayoutEffect(() => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const left = Math.max(EDGE, Math.min(x, window.innerWidth - box.width - EDGE));
    const top = y + box.height > window.innerHeight - EDGE ? Math.max(EDGE, y - box.height) : y;
    setPos({ left, top });
  }, [x, y, items]);

  useEffect(() => {
    if (fromKeyboard) ref.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus();
  }, [fromKeyboard]);

  // The menu does not follow the page, so anything that moves it away closes it
  useEffect(() => {
    const onPress = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("mousedown", onPress, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    window.addEventListener("blur", onClose);
    return () => {
      document.removeEventListener("mousedown", onPress, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("blur", onClose);
    };
  }, [onClose]);

  const onMenuKeyDown = (e: React.KeyboardEvent) => {
    const rows = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [])];
    if (rows.length === 0) return;
    const at = rows.indexOf(document.activeElement as HTMLElement);
    let next: number | null = null;
    if (e.key === "ArrowDown") next = at < 0 ? 0 : (at + 1) % rows.length;
    else if (e.key === "ArrowUp") next = at <= 0 ? rows.length - 1 : at - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = rows.length - 1;
    if (next === null) return;
    e.preventDefault();
    rows[next].focus();
  };

  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      onKeyDown={onMenuKeyDown}
      // A click on a row must not take the caret or the selection away from the text it acts on
      onMouseDown={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
      style={{ position: "fixed", left: pos.left, top: pos.top }}
      className={`${menuPanel} min-w-44 p-1.5 text-xs origin-top-left`}
    >
      {items.map((item, i) =>
        item === "separator" ? (
          <div key={`sep-${i}`} role="separator" className="my-1 h-px bg-app-border" />
        ) : (
          <button
            key={item.label}
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              onClose();
              void item.run();
            }}
            className={`${menuItem()} justify-between disabled:opacity-40 disabled:pointer-events-none`}
          >
            <span>{item.label}</span>
            {item.hint && <span className="font-mono text-[0.6875rem] text-app-muted">{item.hint}</span>}
          </button>
        ),
      )}
    </div>,
    document.body,
  );
}
