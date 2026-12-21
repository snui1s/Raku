import { useRef, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { RATIO_MAX, RATIO_MIN } from "../../utils/workspace";

interface SplitterProps {
  // "vertical": a vertical bar between two columns. "horizontal": a horizontal bar between two rows.
  orientation: "vertical" | "horizontal";
  ratio: number; // size of the first pane, RATIO_MIN to RATIO_MAX
  onRatio: (ratio: number) => void;
}

const KEY_STEP = 0.02;

export function Splitter({ orientation, ratio, onRatio }: SplitterProps) {
  const bar = useRef<HTMLDivElement>(null);
  const vertical = orientation === "vertical";

  const onPointerDown = (e: ReactPointerEvent) => {
    e.preventDefault();
    const box = bar.current?.parentElement?.getBoundingClientRect();
    if (!box) return;
    document.body.style.cursor = vertical ? "col-resize" : "row-resize";

    const move = (ev: PointerEvent) => {
      const r = vertical ? (ev.clientX - box.left) / box.width : (ev.clientY - box.top) / box.height;
      onRatio(Math.min(RATIO_MAX, Math.max(RATIO_MIN, r)));
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      document.body.style.cursor = "";
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const less = vertical ? "ArrowLeft" : "ArrowUp";
    const more = vertical ? "ArrowRight" : "ArrowDown";
    if (e.key === less) onRatio(Math.max(RATIO_MIN, ratio - KEY_STEP));
    else if (e.key === more) onRatio(Math.min(RATIO_MAX, ratio + KEY_STEP));
    else if (e.key === "Home") onRatio(RATIO_MIN);
    else if (e.key === "End") onRatio(RATIO_MAX);
    else return;
    e.preventDefault();
  };

  return (
    <div
      ref={bar}
      role="separator"
      aria-orientation={vertical ? "vertical" : "horizontal"}
      aria-label="Resize panes"
      aria-valuenow={Math.round(ratio * 100)}
      aria-valuemin={Math.round(RATIO_MIN * 100)}
      aria-valuemax={Math.round(RATIO_MAX * 100)}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      // a thin line with a wider area to grab; z-10 keeps that area above the panes, which are positioned too
      className={`group relative z-10 shrink-0 bg-app-border transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none ${
        vertical ? "w-px cursor-col-resize" : "h-px cursor-row-resize"
      }`}
    >
      <span className={`absolute ${vertical ? "inset-y-0 -inset-x-1" : "inset-x-0 -inset-y-1"}`} />
    </div>
  );
}
