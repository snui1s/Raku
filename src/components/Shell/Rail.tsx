import { FileText, ListTree, Search, Tag } from "lucide-react";
import { shortcut } from "../../utils/platform";
import { ICON } from "../ui/styles";

export type SideView = "notes" | "search" | "outline" | "tags";

interface RailProps {
  view: SideView; // what the side panel shows
  open: boolean; // whether the side panel is on screen
  onView: (view: SideView) => void;
}

const VIEWS = [
  { id: "notes", label: "Notes", title: "Notes", Icon: FileText },
  { id: "search", label: "Search", title: `Search all notes (${shortcut("Mod+Shift+F")})`, Icon: Search },
  { id: "outline", label: "Outline", title: "Headings of this note", Icon: ListTree },
  { id: "tags", label: "Tags", title: "Notes by tag", Icon: Tag },
] as const;

const btn =
  "relative w-9 h-9 grid place-items-center rounded-md text-app-muted transition-[background-color,color] duration-(--motion-ui) ease-(--ease-out) hover:bg-app-tertiary hover:text-app-text focus-visible:bg-app-tertiary focus-visible:text-app-text";

export function Rail({ view, open, onView }: RailProps) {
  return (
    <nav aria-label="Views" className="w-(--rail) shrink-0 flex flex-col items-center gap-0.5 py-1.5 border-r border-app-border bg-app-sidebar">
      {VIEWS.map(({ id, label, title, Icon }) => {
        const pressed = open && view === id;
        return (
          <button
            key={id}
            onClick={() => onView(id)}
            aria-label={label}
            aria-pressed={pressed}
            title={title}
            className={`${btn} ${pressed ? "text-app-text before:absolute before:left-[-0.1875rem] before:top-2 before:bottom-2 before:w-0.5 before:rounded before:bg-accent" : ""}`}
          >
            <Icon size={ICON.bar} />
          </button>
        );
      })}
    </nav>
  );
}
