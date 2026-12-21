import {
  Sun,
  Moon,
  Palette,
  Check,
  Maximize2,
  Minus,
  Plus,
  Save,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { shortcut } from "../utils/platform";
import type { ReactNode } from "react";
import { usePomodoro } from "../hooks/usePomodoro";
import { THEMES } from "../constants/themes";
import { ICON, menuItem, menuLabel, menuPanel, toolBtn } from "./ui/styles";

interface HeaderProps {
  isDark: boolean;
  setIsDark: (isDark: boolean) => void;
  currentTheme: string;
  setCurrentTheme: (theme: string) => void;
  zenMode: boolean;
  setZenMode: (zen: boolean) => void;
  exportMenu: ReactNode;
  settingsMenu: ReactNode;
  // The formatting toolbar, shown between the save button and the controls on the right
  toolbar: ReactNode;
  onSave: () => void;
  canSave: boolean;
  // true for a moment after a successful save
  justSaved: boolean;
}

const iconBtn = toolBtn();

export function Header({
  isDark,
  setIsDark,
  currentTheme,
  setCurrentTheme,
  zenMode,
  setZenMode,
  exportMenu,
  settingsMenu,
  toolbar,
  onSave,
  canSave,
  justSaved,
}: HeaderProps) {
  const { isRunning, startPomodoro, adjustMinutes, formatPomodoro } =
    usePomodoro();

  const [themeOpen, setThemeOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        themeMenuRef.current &&
        !themeMenuRef.current.contains(event.target as Node)
      ) {
        setThemeOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const activeThemeObj = THEMES.find((t) => t.id === currentTheme);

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

      {/* Theme Picker */}
      <div className="relative" ref={themeMenuRef}>
        <button
          onClick={() => setThemeOpen(!themeOpen)}
          className={`${iconBtn} relative`}
          title="Theme palette"
        >
          <Palette size={ICON.bar} />
          <span
            className="absolute bottom-1 right-1 w-2 h-2 rounded-full ring-2 ring-app-main"
            style={{ backgroundColor: activeThemeObj?.accent || "#F25C54" }}
          />
        </button>

        {themeOpen && (
          <div className={`${menuPanel} absolute top-full right-0 mt-2 p-1.5 min-w-55 z-100 origin-top-right`}>
            <div className={menuLabel}>Theme</div>
            <div className="space-y-0.5 mt-1">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setCurrentTheme(t.id);
                    setThemeOpen(false);
                  }}
                  className={`${menuItem(currentTheme === t.id)} justify-between text-xs font-medium`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: t.accent }}
                    />
                    <span>{t.name}</span>
                  </div>
                  {currentTheme === t.id && (
                    <Check size={ICON.small} className="text-accent shrink-0" />
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <button
        onClick={() => setIsDark(!isDark)}
        className={iconBtn}
        title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      >
        {isDark ? <Sun size={ICON.bar} /> : <Moon size={ICON.bar} />}
      </button>

      {exportMenu}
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
