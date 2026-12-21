import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { SIDE_WIDTH_MAX, SIDE_WIDTH_MIN, clampSideWidth } from "../../utils/sideWidth";

interface SideResizerProps {
  width: number; // of the side panel, in rem
  onWidth: (rem: number) => void;
  onDragging: (dragging: boolean) => void; // the panel should not animate while it follows the pointer
  onReset: () => void;
}

const KEY_STEP = 1; // rem

const rootPx = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

/** A bar at the right edge of the side panel. Drag it, or use the arrow keys, to change the width. */
export function SideResizer({ width, onWidth, onDragging, onReset }: SideResizerProps) {
  const onPointerDown = (e: ReactPointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = width;
    const px = rootPx();
    document.body.style.cursor = "col-resize";
    onDragging(true);

    const move = (ev: PointerEvent) => onWidth(clampSideWidth(startWidth + (ev.clientX - startX) / px));
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      document.body.style.cursor = "";
      onDragging(false);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") onWidth(clampSideWidth(width - KEY_STEP));
    else if (e.key === "ArrowRight") onWidth(clampSideWidth(width + KEY_STEP));
    else if (e.key === "Home") onWidth(SIDE_WIDTH_MIN);
    else if (e.key === "End") onWidth(SIDE_WIDTH_MAX);
    else if (e.key === "Enter") onReset();
    else return;
    e.preventDefault();
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize side panel"
      aria-valuenow={Math.round(width * 16)}
      aria-valuemin={SIDE_WIDTH_MIN * 16}
      aria-valuemax={SIDE_WIDTH_MAX * 16}
      title="Drag to resize, double-click to reset"
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={onReset}
      // no width of its own (the panel has its own border); the wide grab area sits above both sides
      className="group relative z-10 w-0 shrink-0 cursor-col-resize focus-visible:outline-none"
    >
      <span className="absolute inset-y-0 -left-1 w-2 transition-colors group-hover:bg-accent/40 group-focus-visible:bg-accent/60 group-active:bg-accent/60" />
    </div>
  );
}
