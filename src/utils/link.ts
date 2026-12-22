import type { Editor } from "@tiptap/core";

// Addresses a note may link to. Anything else (javascript:, data:, file:) is refused.
const ALLOWED_SCHEMES = ["http:", "https:", "mailto:", "tel:"];

/**
 * What the user typed, made into an address a link can use, or null when it is empty or not allowed.
 * "example.com" becomes "https://example.com", "me@example.com" becomes "mailto:me@example.com".
 */
export function normalizeHref(raw: string): string | null {
  const text = raw.trim();
  if (!text || /\s/.test(text)) return null;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(text);
  if (scheme) {
    const lower = `${scheme[1].toLowerCase()}:`;
    // "localhost:3000" and "host:80" look like a scheme but are a host and a port
    const isHostPort = /^[^/]*:\d+(\/|$)/.test(text) && !ALLOWED_SCHEMES.includes(lower);
    if (!isHostPort) return ALLOWED_SCHEMES.includes(lower) ? text : null;
  }
  if (/^[^@/\s]+@[^@/\s]+\.[^@/\s]+$/.test(text)) return `mailto:${text}`;
  return `https://${text}`;
}

/**
 * The address to open when a click in a note was a Ctrl (or Cmd) click on a link, otherwise null.
 * A plain click only puts the caret in the link, so it can be edited.
 */
export function hrefToOpen(event: MouseEvent): string | null {
  if (!(event.ctrlKey || event.metaKey) || event.button !== 0) return null;
  const target = event.target instanceof Element ? event.target : null;
  const anchor = target?.closest("a[href]");
  const href = anchor?.getAttribute("href") ?? "";
  // only addresses a link can be made with; an old note may hold anything
  return href && normalizeHref(href) === href ? href : null;
}

/** The address of the link the caret or selection is in, or "". */
export function currentHref(editor: Editor): string {
  return (editor.getAttributes("link").href as string | undefined) ?? "";
}

/**
 * Put a link on the selected text, or on the whole link the caret is in. With nothing selected and no
 * link there, the address itself is inserted as the link's text.
 */
export function applyLink(editor: Editor, href: string) {
  const chain = editor.chain().focus();
  if (editor.state.selection.empty && !editor.isActive("link")) {
    chain.insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
  } else {
    chain.extendMarkRange("link").setLink({ href }).run();
  }
}

/** Take the link off, keeping its text. */
export function removeLink(editor: Editor) {
  editor.chain().focus().extendMarkRange("link").unsetLink().run();
}
