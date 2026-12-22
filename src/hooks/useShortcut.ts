import { useEffect, useRef } from "react";

/**
 * Run `handler` when Ctrl+key (Cmd+key on a Mac) is pressed anywhere in the window.
 * Shift and Alt variants are left to other shortcuts. The browser's own action is stopped.
 */
export function useShortcut(key: string, handler: () => void) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      if (e.key.toLowerCase() !== key.toLowerCase()) return;
      e.preventDefault();
      handlerRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [key]);
}
