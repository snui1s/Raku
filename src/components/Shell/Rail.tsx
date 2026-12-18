import { FileText, Search } from "lucide-react";

interface RailProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onOpenPalette: () => void;
}

const btn =
  "relative w-9 h-9 grid place-items-center rounded-md cursor-pointer transition-colors text-app-muted hover:bg-app-tertiary hover:text-app-text";

export function Rail({ sidebarOpen, onToggleSidebar, onOpenPalette }: RailProps) {
  return (
    <nav aria-label="Views" className="w-[2.625rem] shrink-0 flex flex-col items-center gap-0.5 py-1.5 border-r border-app-border bg-app-sidebar">
      <button
        onClick={onToggleSidebar}
        aria-label="Notes"
        aria-pressed={sidebarOpen}
        title={sidebarOpen ? "Hide notes" : "Show notes"}
        className={`${btn} ${sidebarOpen ? "text-app-text before:absolute before:left-[-0.1875rem] before:top-2 before:bottom-2 before:w-0.5 before:rounded before:bg-accent" : ""}`}
      >
        <FileText size={17} />
      </button>
      <button onClick={onOpenPalette} aria-label="Search" title="Search or jump to" className={btn}>
        <Search size={17} />
      </button>
    </nav>
  );
}
