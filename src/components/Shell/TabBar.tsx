import { Columns2, FileText, Pin, Plus, Rows2, Square, X } from "lucide-react";
import type { Layout } from "../../utils/workspace";
import { shortcut } from "../../utils/platform";
import { ICON, barBtn, inlineBtn } from "../ui/styles";

export interface TabInfo {
  id: string;
  title: string;
  pinned: boolean;
  dirty: boolean;
}

interface TabBarProps {
  tabs: TabInfo[]; // in display order (pinned first)
  activeId: string | null;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onNew: () => void;
  layout: Layout;
  onLayout: (layout: Layout) => void;
  // The note shown in the other pane when two are on screen, so its tab can say so
  alsoShownId?: string | null;
  // The window is too narrow for two panes: only "One pane" can be chosen
  narrow?: boolean;
  // Right-click on a tab: the app shows its menu
  onTabContextMenu?: (id: string, e: React.MouseEvent) => void;
}

function Torii() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className="w-[1.0625rem] h-[1.0625rem]">
      <path d="M4 12 C4 8, 32 4, 60 12" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      <rect x="8" y="16" width="48" height="5" rx="1" fill="currentColor" />
      <rect x="12" y="20" width="7" height="40" rx="1" fill="currentColor" />
      <rect x="45" y="20" width="7" height="40" rx="1" fill="currentColor" />
    </svg>
  );
}

export function TabBar({ tabs, activeId, onSelect, onClose, onNew, layout, onLayout, alsoShownId = null, narrow = false, onTabContextMenu }: TabBarProps) {
  return (
    <div
      role="tablist"
      aria-label="Open notes"
      className="h-9 shrink-0 flex items-stretch overflow-x-auto bg-app-sidebar border-b border-app-border"
    >
      {/* as wide as the rail below it (less its 1px border), so the logo sits on the rail's column */}
      <span className="w-[calc(var(--rail)-1px)] shrink-0 grid place-items-center text-logo" aria-hidden="true">
        <Torii />
      </span>

      {tabs.map((tab) => {
        const selected = tab.id === activeId;
        const alsoShown = !selected && tab.id === alsoShownId;
        const title = tab.title || "Untitled";
        return (
          <div
            key={tab.id}
            role="tab"
            aria-selected={selected}
            onContextMenu={(e) => {
              if (!onTabContextMenu) return;
              e.preventDefault();
              onTabContextMenu(tab.id, e);
            }}
            data-also-shown={alsoShown || undefined}
            className={`group flex items-center min-w-0 shrink-0 border-r border-app-border text-xs ${
              tab.pinned ? "" : "max-w-52"
            } ${
              selected
                ? "bg-app-main text-app-text shadow-[inset_0_2px_0_var(--color-accent)]"
                : alsoShown
                  ? "text-app-text shadow-[inset_0_2px_0_var(--color-app-muted)] hover:bg-app-tertiary"
                  : "text-app-muted hover:bg-app-tertiary hover:text-app-text"
            }`}
          >
            <button
              onClick={() => onSelect(tab.id)}
              title={title}
              className={`flex items-center gap-1.5 h-full min-w-0 cursor-pointer ${tab.pinned ? "px-3" : "pl-3 pr-1"}`}
            >
              {tab.pinned ? <Pin size={ICON.inline} aria-label={`${title} (pinned)`} /> : <FileText size={ICON.inline} />}
              {!tab.pinned && <span className="truncate">{title}</span>}
              {tab.pinned && tab.dirty && <i className="w-1.5 h-1.5 rounded-full bg-accent" aria-label="Unsaved" />}
            </button>
            {!tab.pinned && (
              <button
                onClick={() => onClose(tab.id)}
                aria-label={`Close ${title}`}
                title="Close"
                className={`${inlineBtn} mr-1`}
              >
                {tab.dirty ? (
                  <i className="w-1.5 h-1.5 rounded-full bg-accent" aria-label="Unsaved changes" />
                ) : (
                  <X size={ICON.inline} />
                )}
              </button>
            )}
          </div>
        );
      })}

      <button
        onClick={onNew}
        aria-label="New note"
        title="New note"
        className="w-9 shrink-0 grid place-items-center text-app-muted transition-[background-color,color] duration-(--motion-ui) ease-(--ease-out) hover:bg-app-tertiary hover:text-app-text focus-visible:bg-app-tertiary focus-visible:text-app-text"
      >
        <Plus size={ICON.small} />
      </button>

      <span className="flex-1" />
      <div role="group" aria-label="Layout" className="shrink-0 flex items-center gap-0.5 px-2">
        {([
          ["single", "One pane", Square],
          ["cols", "Side by side", Columns2],
          ["rows", "Stacked", Rows2],
        ] as const).map(([id, label, Icon]) => {
          const unavailable = narrow && id !== "single";
          return (
            <button
              key={id}
              onClick={() => onLayout(id)}
              disabled={unavailable}
              aria-label={label}
              aria-pressed={layout === id}
              title={unavailable ? "Needs a window at least 900px wide" : `${label} (${shortcut("Mod+\\")})`}
              // a disabled one still takes the pointer, so its title can say why
              className={`${barBtn(layout === id)} disabled:pointer-events-auto disabled:cursor-not-allowed`}
            >
              <Icon size={ICON.small} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
