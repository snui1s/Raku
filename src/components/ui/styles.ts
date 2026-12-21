// The one shared look for buttons, menus and dialogs. Every bar uses these, so heights, icon sizes,
// hover, press feedback and motion match everywhere. Durations and easing are tokens from index.css.

/** Icon sizes: the editing toolbar, header and rail use `bar`; tab bar, panel headers and menus `small`;
 * icons inside a tab, a chip or a list row `inline`. */
export const ICON = { bar: 16, small: 14, inline: 12 } as const;

// Colours fade over --motion-ui; a press scales to 0.97 over the same time, only when the user has not
// asked for less motion. Nothing changes size, padding or weight on hover or when switched on.
const shape =
  "inline-flex shrink-0 items-center justify-center gap-1 rounded-md " +
  "transition-[background-color,color,scale] duration-(--motion-ui) ease-(--ease-out) " +
  "motion-safe:active:scale-[0.97] in-[.raku-no-motion]:active:scale-100 disabled:opacity-40 disabled:pointer-events-none";
const idle =
  "text-app-muted hover:bg-app-tertiary hover:text-app-text focus-visible:bg-app-tertiary focus-visible:text-app-text";
const on = "bg-accent/15 text-accent";

/** 28px: the editing toolbar and the header. Icon: ICON.bar. Pass `true` for a switched-on toggle. */
export const toolBtn = (active = false) => `${shape} h-7 min-w-7 px-1.5 ${active ? on : idle}`;
/** 24px: the tab bar, the panel headers, the note header. Icon: ICON.small. */
export const barBtn = (active = false) => `${shape} h-6 min-w-6 px-1 ${active ? on : idle}`;
/** 24px square for a small control inside a tab or a list row. Icon: ICON.inline. */
export const inlineBtn = `${shape} h-6 w-6 ${idle}`;

/** A floating menu. Add an origin-* class so it grows from its trigger. */
export const menuPanel =
  "raku-pop z-50 rounded-xl border border-app-border bg-app-dropdown text-app-text shadow-float backdrop-blur-xl";
/** A row in a menu: no transition, the pointer sweeps across many of them. Pass `true` for the current choice. */
export const menuItem = (current = false) =>
  `w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-left text-sm hover:bg-app-tertiary focus-visible:bg-app-tertiary ${
    current ? "bg-app-tertiary text-accent" : "text-app-text"
  }`;
/** Small uppercase heading inside a menu or a panel. */
export const menuLabel = "px-3 py-1 text-[0.625rem] font-bold uppercase tracking-wider text-app-muted";

// Dialog buttons: one primary per dialog; a destructive action uses the danger look instead.
const dialogBase =
  "flex-1 h-9 px-4 rounded-lg text-sm font-medium transition-[background-color,opacity,scale] duration-(--motion-ui) ease-(--ease-out) motion-safe:active:scale-[0.97] in-[.raku-no-motion]:active:scale-100 disabled:opacity-50";
export const primaryBtn = `${dialogBase} bg-accent text-on-accent hover:bg-accent-hover focus-visible:bg-accent-hover`;
export const secondaryBtn = `${dialogBase} bg-app-tertiary text-app-text hover:bg-app-border focus-visible:bg-app-border`;
export const dangerBtn = `${dialogBase} bg-danger text-on-danger hover:opacity-90 focus-visible:opacity-90`;
