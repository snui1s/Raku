import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronRight } from "lucide-react";
import { ICON, menuItem, menuPanel } from "./ui/styles";

export type ContextMenuItem =
  | "separator"
  | {
      label: string;
      /** Shown on the right, for example "Ctrl+C". */
      hint?: string;
      disabled?: boolean;
      /** A choice that is on or off (a format, the kind of block): shows a tick when on. */
      checked?: boolean;
      /** What it does. Not used when the item opens a submenu. */
      run?: () => void | Promise<void>;
      /** Items that open beside this one. */
      submenu?: ContextMenuItem[];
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
const ROW = '[role^="menuitem"]:not(:disabled)';

/** One list of items. A row with a submenu opens another Panel beside it. */
function Panel({
  items,
  label,
  onClose,
  focusFirst,
  onLeave,
}: {
  items: ContextMenuItem[];
  label: string;
  onClose: () => void;
  focusFirst?: boolean;
  /** Left arrow: close this panel and give the focus back to the row that opened it. */
  onLeave?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [focusSub, setFocusSub] = useState(false);
  const anyChecked = items.some((i) => i !== "separator" && i.checked !== undefined);

  useEffect(() => {
    if (focusFirst) ref.current?.querySelector<HTMLElement>(`:scope > ${ROW}, :scope > div > ${ROW}`)?.focus();
  }, [focusFirst]);

  const rowsHere = () =>
    [...(ref.current?.querySelectorAll<HTMLElement>(ROW) ?? [])].filter((r) => r.closest('[role="menu"]') === ref.current);

  const onKeyDown = (e: React.KeyboardEvent) => {
    // Keys belong to the panel the focus is in, not to the ones it sits inside
    if ((e.target as HTMLElement).closest('[role="menu"]') !== ref.current) return;
    const rows = rowsHere();
    const at = rows.indexOf(document.activeElement as HTMLElement);
    let next: number | null = null;
    if (e.key === "ArrowDown") next = at < 0 ? 0 : (at + 1) % rows.length;
    else if (e.key === "ArrowUp") next = at <= 0 ? rows.length - 1 : at - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = rows.length - 1;
    else if (e.key === "ArrowRight" && at >= 0 && rows[at].getAttribute("aria-haspopup") === "menu") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(rows[at].dataset.label ?? null);
      setFocusSub(true);
      return;
    } else if (e.key === "ArrowLeft" && onLeave) {
      e.preventDefault();
      e.stopPropagation();
      onLeave();
      return;
    }
    if (next === null || rows.length === 0) return;
    e.preventDefault();
    rows[next].focus();
  };

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="flex flex-col"
    >
      {items.map((item, i) => {
        if (item === "separator") return <div key={`sep-${i}`} role="separator" className="my-1 h-px bg-app-border" />;
        const hasSub = !!item.submenu;
        const isOpen = hasSub && open === item.label;
        return (
          <div key={item.label} className="relative">
            <button
              role={item.checked !== undefined ? "menuitemcheckbox" : "menuitem"}
              aria-checked={item.checked}
              aria-haspopup={hasSub ? "menu" : undefined}
              aria-expanded={hasSub ? isOpen : undefined}
              data-label={item.label}
              disabled={item.disabled}
              // Moving over a row opens its submenu, or closes the one that was open
              onMouseEnter={() => {
                if (item.disabled) return;
                setFocusSub(false);
                setOpen(hasSub ? item.label : null);
              }}
              onClick={() => {
                if (hasSub) {
                  setFocusSub(false);
                  setOpen(item.label);
                  return;
                }
                onClose();
                void item.run?.();
              }}
              className={`${menuItem(isOpen)} justify-between disabled:opacity-40 disabled:pointer-events-none`}
            >
              <span className="flex items-center gap-2">
                {anyChecked && (
                  <span className="w-3.5 shrink-0">{item.checked && <Check size={ICON.small} className="text-accent" />}</span>
                )}
                {item.label}
              </span>
              {hasSub ? (
                <ChevronRight size={ICON.small} className="text-app-muted" />
              ) : (
                item.hint && <span className="font-mono text-[0.6875rem] text-app-muted">{item.hint}</span>
              )}
            </button>
            {isOpen && item.submenu && (
              <Submenu
                items={item.submenu}
                label={item.label}
                onClose={onClose}
                focusFirst={focusSub}
                onLeave={() => {
                  setOpen(null);
                  ref.current?.querySelector<HTMLElement>(`[data-label="${CSS.escape(item.label)}"]`)?.focus();
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

/** A panel beside the row that opened it, or on its left when there is no room on the right. */
function Submenu(props: React.ComponentProps<typeof Panel>) {
  const ref = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({ left: "100%", top: -6 });

  useLayoutEffect(() => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const parent = ref.current?.parentElement?.getBoundingClientRect();
    if (!parent) return;
    const toLeft = parent.right + box.width + EDGE > window.innerWidth;
    // slide up when the bottom would be cut off
    const over = parent.top - 6 + box.height - (window.innerHeight - EDGE);
    setStyle({
      ...(toLeft ? { right: "100%" } : { left: "100%" }),
      top: -6 - Math.max(0, over),
    });
  }, []);

  return (
    <div ref={ref} style={{ position: "absolute", ...style }} className={`${menuPanel} min-w-40 p-1.5 text-xs`}>
      <Panel {...props} />
    </div>
  );
}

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

  return createPortal(
    <div
      ref={ref}
      // A click on a row must not take the caret or the selection away from the text it acts on
      onMouseDown={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
      style={{ position: "fixed", left: pos.left, top: pos.top }}
      className={`${menuPanel} z-[400]! min-w-44 p-1.5 text-xs origin-top-left`}
    >
      <Panel items={items} label={label} onClose={onClose} focusFirst={fromKeyboard} />
    </div>,
    document.body,
  );
}
