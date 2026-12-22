import { useEffect, useRef } from "react";
import { Settings as SettingsIcon, RotateCcw, Check } from "lucide-react";
import { ICON, barBtn, menuPanel, toolBtn } from "./ui/styles";
import {
  AUTOSAVE_DELAYS,
  DENSITIES,
  GUTTERS,
  LINE_HEIGHTS,
  PaperWidth,
  Settings,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
  UI_SCALES,
} from "../utils/settings";
import { THEMES } from "../constants/themes";
import { shortcut } from "../utils/platform";

interface SettingsMenuProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  resetZoom: () => void;
  reset: () => void;
  isDark: boolean;
  setIsDark: (dark: boolean) => void;
  currentTheme: string;
  setCurrentTheme: (id: string) => void;
  version: string;
  // Export of the open note and backup of every note; left out when there is none
  exportSection?: React.ReactNode;
}

const WIDTHS: { id: PaperWidth; label: string }[] = [
  { id: "narrow", label: "Narrow" },
  { id: "medium", label: "Medium" },
  { id: "wide", label: "Wide" },
  { id: "full", label: "Full" },
];

const SHORTCUTS: [string, string][] = [
  ["Search / jump to note", shortcut("Mod+K")],
  ["New note", shortcut("Mod+N")],
  ["Close tab", shortcut("Mod+W")],
  ["Zoom paper", `${shortcut("Mod")} + Scroll`],
  ["Zoom in / out / reset", `${shortcut("Mod")} + / - / 0`],
  ["Zen mode", shortcut("Mod+Shift+Z")],
  ["Show / hide toolbar", shortcut("Mod+Shift+T")],
  ["Bigger / smaller text", `${shortcut("Mod+Shift+>")} / ${shortcut("Mod+Shift+<")}`],
];

function Section({
  title,
  children,
  id,
}: {
  title: string;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="px-3 py-2.5">
      <h3 className="mb-2 text-[0.625rem] font-bold uppercase tracking-widest text-app-muted">
        {title}
      </h3>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-app-text">{label}</span>
      {children}
    </div>
  );
}

function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex p-0.5 rounded-xl bg-app-tertiary"
    >
      {options.map((o) => (
        <button
          key={String(o.id)}
          role="radio"
          aria-checked={o.id === value}
          onClick={() => onChange(o.id)}
          className={`px-2.5 py-1 rounded-[calc(var(--radius-xl)-2px)] text-xs transition-[background-color,color] duration-(--motion-ui) ease-(--ease-out) ${
            o.id === value
              ? "bg-app-main text-app-text shadow-sm"
              : "text-app-muted hover:text-app-text focus-visible:text-app-text"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative w-9 h-5 rounded-full transition-colors duration-(--motion-ui) ease-(--ease-out) ${
        checked ? "bg-accent" : "bg-app-tertiary border border-app-border"
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-(--motion-ui) ease-(--ease-in-out) ${
          checked ? "translate-x-4" : ""
        }`}
      />
    </button>
  );
}

export function SettingsMenu({
  open,
  setOpen,
  settings,
  update,
  resetZoom,
  reset,
  isDark,
  setIsDark,
  currentTheme,
  setCurrentTheme,
  version,
  exportSection,
}: SettingsMenuProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  return (
    <div className="relative" ref={rootRef}>
      <button
        onClick={() => setOpen(!open)}
        className={toolBtn(open)}
        title="Settings"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <SettingsIcon size={ICON.bar} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Settings"
          className={`${menuPanel} absolute right-0 top-full mt-2 w-90 max-h-[75vh] overflow-y-auto z-100 origin-top-right divide-y divide-app-border`}
        >
          <Section title="Paper">
            <div>
              <Row label="Zoom">
                <div className="flex items-center gap-2">
                  <span className="w-10 text-right text-xs font-mono tabular-nums text-app-muted">
                    {settings.paperZoom}%
                  </span>
                  <button
                    onClick={resetZoom}
                    disabled={settings.paperZoom === 100}
                    className={barBtn()}
                    title={`Reset zoom (${shortcut("Mod+0")})`}
                    aria-label="Reset zoom"
                  >
                    <RotateCcw size={ICON.inline} />
                  </button>
                </div>
              </Row>
              <input
                type="range"
                min={ZOOM_MIN}
                max={ZOOM_MAX}
                step={ZOOM_STEP}
                value={settings.paperZoom}
                onChange={(e) => update({ paperZoom: Number(e.target.value) })}
                aria-label="Paper zoom"
                className="w-full mt-2 accent-(--raku-accent)"
              />
            </div>
            <Row label="Width">
              <Segmented
                label="Paper width"
                value={settings.paperWidth}
                options={WIDTHS}
                onChange={(v) => update({ paperWidth: v })}
              />
            </Row>
            <Row label="Line gutter">
              <Segmented
                label="Line gutter"
                value={settings.gutter}
                options={GUTTERS}
                onChange={(v) => update({ gutter: v })}
              />
            </Row>
            <Row label="Density">
              <Segmented
                label="Density"
                value={settings.density}
                options={DENSITIES}
                onChange={(v) => update({ density: v })}
              />
            </Row>
            <Row label="Line spacing">
              <Segmented
                label="Line spacing"
                value={settings.lineHeight}
                options={LINE_HEIGHTS.map((l) => ({
                  id: l.value,
                  label: l.label,
                }))}
                onChange={(v) => update({ lineHeight: v })}
              />
            </Row>
          </Section>

          <Section title="Writing">
            <Row label="Auto-save after">
              <Segmented
                label="Auto-save delay"
                value={settings.autosaveDelay}
                options={AUTOSAVE_DELAYS.map((a) => ({
                  id: a.value,
                  label: a.label,
                }))}
                onChange={(v) => update({ autosaveDelay: v })}
              />
            </Row>
            <Row label="Spell check">
              <Toggle
                label="Spell check"
                checked={settings.spellcheck}
                onChange={(v) => update({ spellcheck: v })}
              />
            </Row>
            <Row label="Show edit time">
              <Toggle
                label="Show edit time"
                checked={settings.showNoteInfo}
                onChange={(v) => update({ showNoteInfo: v })}
              />
            </Row>
          </Section>

          <Section title="Appearance">
            <Row label="Interface scale">
              <Segmented
                label="Interface scale"
                value={settings.uiScale}
                options={UI_SCALES.map((s) => ({ id: s, label: `${s}%` }))}
                onChange={(v) => update({ uiScale: v })}
              />
            </Row>
            <Row label="Dark mode">
              <Toggle label="Dark mode" checked={isDark} onChange={setIsDark} />
            </Row>
            <Row label="Reduce animations">
              <Toggle
                label="Reduce animations"
                checked={settings.reduceMotion}
                onChange={(v) => update({ reduceMotion: v })}
              />
            </Row>
            <div>
              <span className="text-sm text-app-text">Theme</span>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setCurrentTheme(t.id)}
                    title={t.name}
                    aria-label={t.name}
                    aria-pressed={currentTheme === t.id}
                    className={`h-9 rounded-lg flex items-center justify-center border transition-[scale,border-color] duration-(--motion-ui) ease-(--ease-out) hover:scale-105 focus-visible:scale-105 ${
                      currentTheme === t.id
                        ? "border-app-text"
                        : "border-app-border"
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: t.accent }}
                    >
                      {currentTheme === t.id && (
                        <Check size={ICON.inline} className="text-white" />
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </Section>

          {exportSection && (
            <Section id="settings-export" title="Export & backup">
              {exportSection}
            </Section>
          )}

          <Section title="Shortcuts">
            <ul className="space-y-1.5">
              {SHORTCUTS.map(([name, keys]) => (
                <li
                  key={name}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-app-text">{name}</span>
                  <kbd className="text-[0.6875rem] font-mono px-1.5 py-0.5 rounded-md border border-app-border text-app-muted">
                    {keys}
                  </kbd>
                </li>
              ))}
            </ul>
          </Section>

          <div className="flex items-center justify-between px-3 py-2.5 text-xs text-app-muted">
            <span className="font-mono">Raku v{version}</span>
            <button
              onClick={reset}
              className={`${barBtn()} px-2.5!`}
            >
              Reset to defaults
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
