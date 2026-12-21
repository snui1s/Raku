import { Pin } from "lucide-react";
import { ICON, barBtn } from "../ui/styles";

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
        aria-pressed={pinned}
        className={barBtn(pinned)}
      >
        <Pin size={ICON.small} className={pinned ? "fill-accent" : ""} />
      </button>
    </div>
  );
}
