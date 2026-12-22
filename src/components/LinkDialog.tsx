import { useEffect, useId, useRef, useState } from "react";
import { primaryBtn, secondaryBtn } from "./ui/styles";
import { normalizeHref } from "../utils/link";

interface LinkDialogProps {
  open: boolean;
  /** The address the link has now, or "" for a new link. */
  href: string;
  onApply: (href: string) => void;
  /** Shown only for a link that exists. */
  onRemove?: () => void;
  onCancel: () => void;
}

/** Asks for a web address. A wrong one is explained in the box and the dialog stays open. */
export function LinkDialog({ open, href, onApply, onRemove, onCancel }: LinkDialogProps) {
  const titleId = useId();
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(href);
  const [wrong, setWrong] = useState(false);

  // Each time it opens: start from the current address, with it selected, and give the focus back on close
  useEffect(() => {
    if (!open) return;
    setValue(href);
    setWrong(false);
    const before = document.activeElement as HTMLElement | null;
    input.current?.focus();
    input.current?.select();
    return () => {
      if (before && document.contains(before)) before.focus();
    };
  }, [open, href]);

  if (!open) return null;

  const submit = () => {
    const clean = normalizeHref(value);
    if (!clean) {
      setWrong(true);
      input.current?.focus();
      return;
    }
    onApply(clean);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        // the app's Ctrl shortcuts (new note, close tab, search) stay out while the dialog is up
        if (e.ctrlKey || e.metaKey) e.stopPropagation();
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          onCancel();
        }
      }}
      onClick={(e) => e.target === e.currentTarget && onCancel()}
      className="raku-fade fixed inset-0 z-100 flex items-center justify-center bg-scrim backdrop-blur-sm"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="raku-pop origin-center mx-4 w-full max-w-sm rounded-2xl border border-app-border bg-app-dropdown p-6 text-app-text shadow-float"
      >
        <h2 id={titleId} className="text-base font-semibold">
          {href ? "Edit link" : "Add a link"}
        </h2>
        <label className="mt-3 block text-xs text-app-muted" htmlFor={`${titleId}-url`}>
          Web address
        </label>
        <input
          id={`${titleId}-url`}
          ref={input}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setWrong(false);
          }}
          placeholder="example.com"
          inputMode="url"
          autoComplete="off"
          aria-invalid={wrong}
          aria-describedby={wrong ? errorId : undefined}
          className="mt-1 h-9 w-full rounded-lg border border-app-border bg-app-main px-3 text-sm text-app-text outline-none transition-[border-color] duration-(--motion-ui) ease-(--ease-out) focus:border-accent aria-invalid:border-danger"
        />
        {wrong && (
          <p id={errorId} role="alert" className="mt-1 text-xs text-danger">
            Use a web address like example.com, or an email address.
          </p>
        )}
        <div className="mt-6 flex gap-2">
          <button type="button" onClick={onCancel} className={secondaryBtn}>
            Cancel
          </button>
          {onRemove && (
            <button type="button" onClick={onRemove} className={secondaryBtn}>
              Remove link
            </button>
          )}
          <button type="submit" className={primaryBtn}>
            {href ? "Save link" : "Add link"}
          </button>
        </div>
      </form>
    </div>
  );
}
