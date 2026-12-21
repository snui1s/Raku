import { Check, Maximize2, Minus, Plus, Save } from "lucide-react";
import { shortcut } from "../utils/platform";
import type { ReactNode } from "react";
import { usePomodoro } from "../hooks/usePomodoro";
import { ICON, toolBtn } from "./ui/styles";

interface HeaderProps {
  zenMode: boolean;
  setZenMode: (zen: boolean) => void;
  // The settings menu; the theme, dark mode and export and backup live in it
  settingsMenu: ReactNode;
  // The formatting toolbar, shown between the save button and the controls on the right
  toolbar: ReactNode;
  onSave: () => void;
  canSave: boolean;
  // true for a moment after a successful save
  justSaved: boolean;
}

export function Header({
  zenMode,
  setZenMode,
  settingsMenu,
  toolbar,
  onSave,
  canSave,
  justSaved,
}: HeaderProps) {
  const { isRunning, startPomodoro, adjustMinutes, formatPomodoro } =
    usePomodoro();

  // The left padding puts the Save button on the rail's column: (rail - its 1px border - 28px button) / 2
  return (
    <header className="min-h-10 shrink-0 flex items-center gap-1 pl-[calc((var(--rail)-1px-1.75rem)/2)] pr-2 py-1 relative z-50 border-b border-app-border bg-app-main">
      <button
        onClick={onSave}
        disabled={!canSave}
        className={toolBtn(justSaved)}
        title={justSaved ? "Saved" : `Save (${shortcut("Mod+S")})`}
        aria-label={justSaved ? "Saved" : "Save"}
      >
        <span key={justSaved ? "saved" : "save"} className="grid transition-opacity duration-(--motion-ui) ease-(--ease-out) starting:opacity-0">
          {justSaved ? <Check size={ICON.bar} /> : <Save size={ICON.bar} />}
        </span>
      </button>
      <div className="w-px h-5 bg-app-border mx-1" />
      {toolbar}

      <div className="flex-1" />

      {/* Pomodoro */}
      <div
        className={`flex items-center h-7 mx-1 rounded-md border text-xs font-mono transition-[background-color,border-color,color] duration-(--motion-ui) ease-(--ease-out) ${
          isRunning
            ? "bg-accent border-accent text-on-accent"
            : "border-app-border text-app-muted hover:border-accent"
        }`}
      >
        {!isRunning && (
          <button
            onClick={() => adjustMinutes(-5)}
            className="w-6 grid place-items-center h-full hover:text-accent focus-visible:text-accent transition-colors duration-(--motion-ui) ease-(--ease-out)"
            title="-5 min"
            aria-label="Decrease minutes"
          >
            <Minus size={ICON.inline} />
          </button>
        )}
        <button
          onClick={startPomodoro}
          className="flex items-center px-2.5 h-full tabular-nums"
          title={isRunning ? "Stop focus timer" : "Start focus timer"}
        >
          {formatPomodoro()}
        </button>
        {!isRunning && (
          <button
            onClick={() => adjustMinutes(5)}
            className="w-6 grid place-items-center h-full hover:text-accent focus-visible:text-accent transition-colors duration-(--motion-ui) ease-(--ease-out)"
            title="+5 min"
            aria-label="Increase minutes"
          >
            <Plus size={ICON.inline} />
          </button>
        )}
      </div>

      {settingsMenu}

      <button
        onClick={() => setZenMode(!zenMode)}
        aria-pressed={zenMode}
        className={toolBtn(zenMode)}
        title={`Zen mode (${shortcut("Mod+Shift+Z")})`}
      >
        <Maximize2 size={ICON.bar} />
      </button>
    </header>
  );
}
