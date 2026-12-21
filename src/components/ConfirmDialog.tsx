import { useEffect, useId, useRef } from "react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string; // names the result, like "Delete"
  onConfirm: () => void;
  onCancel: () => void;
}

/** A question that has to be answered before the app goes on. The focus starts on Cancel, so a stray Enter does nothing. */
export function ConfirmDialog({ open, title, message, confirmLabel, onConfirm, onCancel }: ConfirmDialogProps) {
  const titleId = useId();
  const messageId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  // Take the focus when it opens, give it back to where it was when it closes
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    return () => {
      if (before && document.contains(before)) before.focus();
    };
  }, [open]);

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onCancel();
    } else if (e.key === "Tab") {
      // Only two buttons: keep the focus going round between them
      e.preventDefault();
      const to = document.activeElement === cancelRef.current ? confirmRef.current : cancelRef.current;
      to?.focus();
    }
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onKeyDown={onKeyDown}
      // A click on the dim area (not on the box) cancels
      onClick={(e) => e.target === e.currentTarget && onCancel()}
      className="raku-fade fixed inset-0 z-100 flex items-center justify-center bg-black/40 backdrop-blur-sm"
    >
      <div className="raku-pop mx-4 w-full max-w-sm rounded-2xl border border-app-border bg-app-dropdown p-6 text-app-text shadow-2xl">
        <h2 id={titleId} className="text-base font-semibold">
          {title}
        </h2>
        <p id={messageId} className="mt-1 text-sm text-app-muted break-words">
          {message}
        </p>
        <div className="mt-6 flex gap-2">
          <button
            ref={cancelRef}
            onClick={onCancel}
            className="flex-1 cursor-pointer rounded-lg bg-app-tertiary px-4 py-2 text-sm font-medium text-app-text transition-colors hover:bg-app-border"
          >
            Cancel
          </button>
          <button
            ref={confirmRef}
            onClick={onConfirm}
            className="flex-1 cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
