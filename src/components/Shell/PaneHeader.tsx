import { Pin } from "lucide-react";

interface PaneHeaderProps {
  folder: string;
  title: string;
  edited?: string; // already formatted; left out when the setting hides it
  pinned: boolean;
  onTogglePin: () => void;
  focused?: boolean; // with two panes: this is the one with the caret
}

export function PaneHeader({ folder, title, edited, pinned, onTogglePin, focused = false }: PaneHeaderProps) {
  return (
    <div
      data-focused={focused || undefined}
      className={`h-8 shrink-0 flex items-center gap-2 pl-4 pr-2 border-b border-app-border font-mono text-[0.71875rem] text-app-muted ${
        focused ? "shadow-[inset_0_-1px_0_var(--color-accent)]" : ""
      }`}
    >
      <nav aria-label="Location" className="flex items-center gap-1.5 min-w-0">
        <span className="shrink-0">{folder} /</span>
        <strong className="truncate font-medium text-app-text">{title || "Untitled"}</strong>
      </nav>
      <span className="flex-1" />
      {edited && <span className="whitespace-nowrap">Edited {edited}</span>}
      <button
        onClick={onTogglePin}
        aria-label={pinned ? "Unpin tab" : "Pin tab"}
        title={pinned ? "Unpin tab" : "Pin tab"}
        className={`w-6 h-6 grid place-items-center rounded cursor-pointer transition-colors hover:bg-app-tertiary ${
          pinned ? "text-accent" : "text-app-muted hover:text-app-text"
        }`}
      >
        <Pin size={13} className={pinned ? "fill-accent" : ""} />
      </button>
    </div>
  );
}
