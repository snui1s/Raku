// Dev-only, interactive preview of the "dense" layout taken as far as it goes. Sample notes, not real data.
// Run `bun run dev`, then open /preview-dense.html. Start in a look with #light, #dark-green, #light-blue, #dark-vermilion.
// Try: Ctrl+K (notes; type > for commands), Ctrl+F (find in note), Ctrl+\ (split), Ctrl+B (sidebar), Ctrl+S, ? (shortcuts).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Bold,
  Check,
  ChevronDown,
  ChevronRight,
  Code,
  Columns2,
  Copy,
  FileText,
  Heading1,
  Highlighter,
  Italic,
  Keyboard,
  List,
  ListChecks,
  ListTree,
  Moon,
  Pin,
  Plus,
  Quote,
  Rows2,
  Save,
  Search,
  Settings,
  Square,
  Strikethrough,
  Sun,
  Tag,
  Underline,
  X,
} from "lucide-react";
import "./dense-full.css";

type Mode = "dark" | "light";
type Accent = "amber" | "green" | "blue" | "vermilion";
type Density = "comfortable" | "compact";
type Layout = "single" | "cols" | "rows";
type SideView = "notes" | "search" | "tags" | "outline";

type Block =
  | { t: "p"; x: string }
  | { t: "h2"; x: string }
  | { t: "quote"; x: string }
  | { t: "code"; x: string; lang: string }
  | { t: "ul"; items: string[] }
  | { t: "tasks"; items: [boolean, string][] };

interface Note {
  id: string;
  title: string;
  folder: string;
  date: string;
  modified: string;
  tags: string[];
  blocks: Block[];
}

const SEED: Note[] = [
  {
    id: "deploy", title: "Deploy checklist", folder: "Work", date: "2 Dec", modified: "2 Dec, 17:40", tags: ["ops", "checklist"],
    blocks: [
      { t: "p", x: "Run these in order on the staging host before touching production. ถ้าขั้นไหนล้ม ให้หยุดแล้วแจ้งทีมทันที" },
      { t: "h2", x: "Steps" },
      { t: "tasks", items: [[true, "Pull the latest image"], [false, "Run the database migrations"], [false, "ตรวจ health check ของทุกบริการ"]] },
      { t: "code", lang: "bash", x: "# staging host\ndocker compose pull\ndocker compose up -d --remove-orphans\ndocker compose ps" },
      { t: "h2", x: "Rollback" },
      { t: "quote", x: "Never deploy on a Friday afternoon." },
      { t: "p", x: "Run the same commands again with the previous tag, then check the logs." },
    ],
  },
  {
    id: "docker", title: "Docker cheatsheet", folder: "Work", date: "27 Nov", modified: "27 Nov, 11:02", tags: ["docker", "cheatsheet"],
    blocks: [
      { t: "p", x: "Commands I keep forgetting." },
      { t: "h2", x: "Cleanup" },
      { t: "code", lang: "bash", x: "docker system df\ndocker image prune -a --filter \"until=72h\"" },
      { t: "h2", x: "Logs" },
      { t: "code", lang: "bash", x: "docker compose logs -f --tail=100 api" },
      { t: "p", x: "ใช้ --tail เสมอ ไม่งั้นล็อกยาวจนเลื่อนไม่ไหว" },
    ],
  },
  {
    id: "nginx", title: "Nginx reverse proxy", folder: "Work", date: "21 Nov", modified: "21 Nov, 09:15", tags: ["ops", "nginx"],
    blocks: [
      { t: "p", x: "Minimal config for putting the app behind nginx." },
      { t: "h2", x: "Server block" },
      { t: "code", lang: "nginx", x: "server {\n  listen 80;\n  server_name app.example.com;\n  location / {\n    proxy_pass http://127.0.0.1:8080;\n  }\n}" },
      { t: "h2", x: "Reload" },
      { t: "code", lang: "bash", x: "nginx -t && systemctl reload nginx" },
    ],
  },
  {
    id: "sql", title: "Useful SQL", folder: "Work", date: "18 Nov", modified: "18 Nov, 15:30", tags: ["sql"],
    blocks: [
      { t: "p", x: "Queries for the weekly report." },
      { t: "code", lang: "sql", x: "-- notes touched in the last week\nSELECT id, title FROM notes\nWHERE updated_at > date('now', '-7 day')\nORDER BY updated_at DESC LIMIT 20;" },
    ],
  },
  {
    id: "meeting", title: "สรุปประชุมทีม", folder: "Work", date: "26 Nov", modified: "26 Nov, 16:45", tags: ["meeting"],
    blocks: [
      { t: "p", x: "ประชุมทีมประจำสัปดาห์ เรื่องย้ายเซิร์ฟเวอร์และแผนสำรองข้อมูล" },
      { t: "h2", x: "Decisions" },
      { t: "ul", items: ["ย้ายเซิร์ฟเวอร์เช้าวันเสาร์", "Backup ทุกคืนเวลา 02:00", "Owner: Nok"] },
      { t: "quote", x: "ถ้าไม่มี rollback plan ก็ไม่ย้าย" },
    ],
  },
  {
    id: "vendors", title: "Vendor contacts", folder: "Work", date: "25 Nov", modified: "25 Nov, 10:20", tags: ["contacts"],
    blocks: [
      { t: "p", x: "Who to call, and how fast they answer." },
      { t: "ul", items: ["Network: support@example.com", "Hosting: ticket portal, 4 hour SLA", "ใบเสนอราคา: ติดต่อฝ่ายจัดซื้อ"] },
    ],
  },
  {
    id: "kickoff", title: "Kickoff with design", folder: "Meeting notes", date: "28 Oct", modified: "28 Oct, 14:00", tags: ["meeting", "design"],
    blocks: [
      { t: "p", x: "First call with the design team about the new onboarding." },
      { t: "h2", x: "Next" },
      { t: "tasks", items: [[true, "Share the current flow"], [false, "Pick two reference apps"], [false, "นัดรีวิวรอบสอง"]] },
    ],
  },
  {
    id: "garden", title: "Garden plan · แผนสวนหลังบ้าน", folder: "Inbox", date: "Yesterday", modified: "17 Dec, 09:29", tags: ["personal"],
    blocks: [
      { t: "p", x: "This spring the back corner becomes a small herb bed. ช่วงแรกขอลองปลูกแค่สามอย่างก่อน แล้วค่อยดูว่าแดดพอไหม" },
      { t: "h2", x: "Before the weekend" },
      { t: "tasks", items: [[true, "Measure the bed: 1.2 × 2.4 m"], [false, "ซื้อดินผสมและปุ๋ยคอก"], [false, "Order seeds: basil, mint, โหระพา"]] },
      { t: "quote", x: "Water in the morning, never at noon." },
    ],
  },
  {
    id: "buy", title: "Things to buy", folder: "Inbox", date: "9 Dec", modified: "9 Dec, 18:05", tags: ["personal", "todo"],
    blocks: [
      { t: "tasks", items: [[false, "Printer paper"], [true, "USB-C cable"], [false, "กาแฟดริป"]] },
      { t: "p", x: "Check the price at two shops before ordering online." },
    ],
  },
];

const FOLDERS = ["Work", "Meeting notes", "Inbox"];
const ACCENTS: { id: Accent; label: string }[] = [
  { id: "amber", label: "Amber" },
  { id: "green", label: "Green" },
  { id: "blue", label: "Blue" },
  { id: "vermilion", label: "Vermilion" },
];

const plain = (n: Note) =>
  n.blocks
    .map((b) => ("x" in b ? b.x : b.t === "tasks" ? b.items.map((i) => i[1]).join(" ") : b.items.join(" ")))
    .join("\n");

const excerpt = (text: string, q: string) => {
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text.slice(0, 80);
  const from = Math.max(0, i - 24);
  return (from > 0 ? "…" : "") + text.slice(from, i + q.length + 56).replace(/\n/g, " ");
};

function Mark({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

/* ---- tiny syntax colouring for the code blocks ---- */
const SQL_KW = /\b(SELECT|FROM|WHERE|ORDER BY|DESC|ASC|AND|OR|LIMIT|INSERT|INTO|VALUES|UPDATE|SET|JOIN|ON)\b/;
function tokens(line: string, lang: string): ReactNode {
  if (/^\s*(#|--|\/\/)/.test(line)) return <span className="tk-c">{line}</span>;
  if (lang === "sql") {
    return line.split(SQL_KW).map((part, i) => (i % 2 ? <span key={i} className="tk-kw">{part}</span> : part));
  }
  const m = line.match(/^(\s*)(\S+)(.*)$/);
  if (!m) return line;
  const rest = m[3].split(/(\s-{1,2}[\w-]+)/).map((part, i) => (i % 2 ? <span key={i} className="tk-flag">{part}</span> : part));
  return (
    <>
      {m[1]}
      <span className="tk-cmd">{m[2]}</span>
      {rest}
    </>
  );
}

function CodeBlock({ x, lang, onCopy }: { x: string; lang: string; onCopy: (t: string) => void }) {
  return (
    <div className="cb" contentEditable={false} suppressContentEditableWarning>
      <div className="cb-h">
        <span>{lang}</span>
        <button onClick={() => onCopy(x)} aria-label="Copy code"><Copy size={12} />Copy</button>
      </div>
      <pre>
        {x.split("\n").map((l, i) => (
          <span className="ln" key={i}>{tokens(l, lang)}</span>
        ))}
      </pre>
    </div>
  );
}

function Blocks({ blocks, onCopy }: { blocks: Block[]; onCopy: (t: string) => void }) {
  let h = -1;
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.t) {
          case "p":
            return <p key={i} data-ph="Start writing…">{b.x}</p>;
          case "h2":
            h += 1;
            return <h2 key={i} data-h={h}>{b.x}</h2>;
          case "quote":
            return <blockquote key={i}>{b.x}</blockquote>;
          case "code":
            return <CodeBlock key={i} x={b.x} lang={b.lang} onCopy={onCopy} />;
          case "ul":
            return <ul key={i}>{b.items.map((x) => <li key={x}>{x}</li>)}</ul>;
          case "tasks":
            return (
              <ul className="tasks" key={i}>
                {b.items.map(([done, x]) => (
                  <li key={x} className={done ? "done" : ""}>
                    <span className="box" contentEditable={false}>{done && <Check size={10} strokeWidth={3} />}</span>
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
            );
        }
      })}
    </>
  );
}

interface PaneProps {
  idx: number;
  note: Note;
  active: boolean;
  pinned: boolean;
  dirty: boolean;
  flex: string;
  onTogglePin: () => void;
  onInput: () => void;
  onCopy: (t: string) => void;
  register: (i: number, el: HTMLDivElement | null) => void;
}

function Pane({ idx, note, active, pinned, dirty, flex, onTogglePin, onInput, onCopy, register }: PaneProps) {
  return (
    <section className={`pane${active ? " active" : ""}`} data-pane={idx} style={{ flex }} aria-label={`Note ${idx + 1}`}>
      <div className="pane-h">
        <span className="crumb">{note.folder} /</span>
        <strong>{note.title}</strong>
        {dirty && <i className="dirty" title="Unsaved changes" />}
        <span className="grow" />
        {note.tags.map((t) => (
          <span className="chip" key={t}>#{t}</span>
        ))}
        <span className="mod">{note.modified}</span>
        <button className={`ibtn${pinned ? " on" : ""}`} onClick={onTogglePin} aria-label={pinned ? "Unpin tab" : "Pin tab"} title={pinned ? "Unpin tab" : "Pin tab"}>
          <Pin size={13} />
        </button>
      </div>
      <div className="pane-body" ref={(el) => register(idx, el)}>
        <article key={note.id}>
          <h1>{note.title}</h1>
          <div className="prose" contentEditable suppressContentEditableWarning spellCheck={false} onInput={onInput}>
            <Blocks blocks={note.blocks} onCopy={onCopy} />
          </div>
        </article>
      </div>
    </section>
  );
}

interface Cmd { id: string; label: string; hint?: string; run: () => void }

function Palette({ notes, openIds, cmds, onOpen, onClose }: { notes: Note[]; openIds: string[]; cmds: Cmd[]; onOpen: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const isCmd = q.startsWith(">");
  const needle = (isCmd ? q.slice(1) : q).trim().toLowerCase();
  const rows = useMemo(() => {
    if (isCmd) return cmds.filter((c) => c.label.toLowerCase().includes(needle)).map((c) => ({ key: c.id, title: c.label, sub: c.hint ?? "", run: c.run }));
    const list = needle
      ? notes
          .map((n) => ({ n, inTitle: n.title.toLowerCase().includes(needle), inText: plain(n).toLowerCase().includes(needle) }))
          .filter((x) => x.inTitle || x.inText)
          .sort((a, b) => Number(b.inTitle) - Number(a.inTitle))
          .map((x) => x.n)
      : [...notes].sort((a, b) => Number(openIds.includes(b.id)) - Number(openIds.includes(a.id)));
    return list.map((n) => ({
      key: n.id,
      title: n.title,
      sub: needle && !n.title.toLowerCase().includes(needle) ? excerpt(plain(n), needle) : n.folder,
      run: () => onOpen(n.id),
    }));
  }, [isCmd, needle, notes, openIds, cmds, onOpen]);
  const go = (i: number) => {
    rows[i]?.run();
    onClose();
  };
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="palette" role="dialog" aria-label="Command palette" onMouseDown={(e) => e.stopPropagation()}>
        <div className="p-in">
          <Search size={15} />
          <input
            autoFocus
            value={q}
            placeholder="Find a note, or type > for commands"
            onChange={(e) => { setQ(e.target.value); setSel(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(rows.length - 1, s + 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
              else if (e.key === "Enter") { e.preventDefault(); go(sel); }
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="p-list">
          {rows.map((r, i) => (
            <button key={r.key} className={i === sel ? "sel" : ""} onMouseEnter={() => setSel(i)} onClick={() => go(i)}>
              <span className="t"><Mark text={r.title} q={needle} /></span>
              <span className="s">{isCmd ? r.sub : <Mark text={r.sub} q={needle} />}</span>
            </button>
          ))}
          {rows.length === 0 && <p className="none">Nothing matches.</p>}
        </div>
      </div>
    </div>
  );
}

const SHORTCUTS: [string, string][] = [
  ["Ctrl K", "Find a note, or run a command with >"],
  ["Ctrl S", "Save the note in the focused pane"],
  ["Ctrl F", "Find inside the note"],
  ["Ctrl \\", "Cycle single, side by side, stacked"],
  ["Ctrl B", "Show or hide the sidebar"],
  ["Alt + click", "Open a note in the other pane"],
  ["Right-click", "Open a note in the other pane (tree)"],
  ["?", "This list"],
];

const hashLook = (): { mode: Mode; accent: Accent } => {
  const [m, a] = window.location.hash.slice(1).split("-");
  return {
    mode: m === "light" ? "light" : "dark",
    accent: (ACCENTS.find((x) => x.id === a)?.id ?? "amber") as Accent,
  };
};

function App() {
  const look = useMemo(hashLook, []);
  const [mode, setMode] = useState<Mode>(look.mode);
  const [accent, setAccent] = useState<Accent>(look.accent);
  const [density, setDensity] = useState<Density>("comfortable");
  const [notes, setNotes] = useState<Note[]>(SEED);
  const [tabs, setTabs] = useState<string[]>(["deploy", "docker", "nginx", "meeting"]);
  const [pinned, setPinned] = useState<Set<string>>(new Set(["deploy"]));
  const [dirty, setDirty] = useState<Set<string>>(new Set(["docker"]));
  const [panes, setPanes] = useState<[string, string]>(["deploy", "docker"]);
  const [activePane, setActivePane] = useState(0);
  const [layout, setLayout] = useState<Layout>("cols");
  const [ratio, setRatio] = useState(0.5);
  const [sideOpen, setSideOpen] = useState(true);
  const [sideView, setSideView] = useState<SideView>("notes");
  const [filter, setFilter] = useState("");
  const [gq, setGq] = useState("");
  const [tagSel, setTagSel] = useState("ops");
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQ, setFindQ] = useState("");
  const [findIdx, setFindIdx] = useState(0);
  const [findCount, setFindCount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [stats, setStats] = useState({ words: 0, chars: 0 });
  const [pos, setPos] = useState({ ln: 1, col: 1 });
  const bodies = useRef<(HTMLDivElement | null)[]>([null, null]);
  const panesEl = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const note = useCallback((id: string) => notes.find((n) => n.id === id) ?? notes[0], [notes]);
  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1600);
  }, []);
  const copy = useCallback((t: string) => {
    navigator.clipboard.writeText(t).then(() => flash("Copied to clipboard"), () => flash("Copy was blocked by the browser"));
  }, [flash]);

  const orderedTabs = useMemo(() => [...tabs.filter((t) => pinned.has(t)), ...tabs.filter((t) => !pinned.has(t))], [tabs, pinned]);

  const openNote = useCallback((id: string, target?: number) => {
    setTabs((t) => (t.includes(id) ? t : [...t, id]));
    setPanes((p) => {
      const to = layout === "single" ? 0 : target ?? activePane;
      const next: [string, string] = [p[0], p[1]];
      next[to] = id;
      return next;
    });
    if (target === 1 && layout === "single") setLayout("cols");
    setActivePane(layout === "single" ? 0 : target ?? activePane);
  }, [layout, activePane]);

  const closeTab = (id: string) => {
    const rest = tabs.filter((t) => t !== id);
    setTabs(rest);
    setPanes((p) => {
      const pick = (other: string) => rest.find((t) => t !== other) ?? rest[0] ?? other;
      const next: [string, string] = [p[0], p[1]];
      if (next[0] === id) next[0] = pick(next[1]);
      if (next[1] === id) next[1] = pick(next[0]);
      return next;
    });
  };

  const save = useCallback(() => {
    const id = panes[activePane];
    setDirty((d) => { const n = new Set(d); n.delete(id); return n; });
    flash(`Saved ${note(id).title}`);
  }, [panes, activePane, flash, note]);

  const newNote = useCallback(() => {
    const id = `n${Date.now()}`;
    const n: Note = { id, title: "Untitled", folder: "Inbox", date: "Today", modified: "Just now", tags: [], blocks: [{ t: "p", x: "" }] };
    setNotes((l) => [...l, n]);
    setDirty((d) => new Set(d).add(id));
    openNote(id);
  }, [openNote]);

  const cycleLayout = useCallback(() => setLayout((l) => (l === "single" ? "cols" : l === "cols" ? "rows" : "single")), []);

  const cmds: Cmd[] = [
    { id: "new", label: "New note", hint: "Inbox", run: newNote },
    { id: "save", label: "Save", hint: "Ctrl S", run: save },
    { id: "split", label: "Cycle layout: single / side by side / stacked", hint: "Ctrl \\", run: cycleLayout },
    { id: "side", label: "Toggle sidebar", hint: "Ctrl B", run: () => setSideOpen((o) => !o) },
    { id: "mode", label: mode === "dark" ? "Switch to light mode" : "Switch to dark mode", run: () => setMode((m) => (m === "dark" ? "light" : "dark")) },
    { id: "dens", label: density === "compact" ? "Density: comfortable" : "Density: compact", run: () => setDensity((d) => (d === "compact" ? "comfortable" : "compact")) },
    ...ACCENTS.map((a) => ({ id: `ac-${a.id}`, label: `Accent: ${a.label}`, run: () => setAccent(a.id) })),
    { id: "help", label: "Show keyboard shortcuts", hint: "?", run: () => setHelpOpen(true) },
  ];

  /* keyboard */
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const typing = (e.target as HTMLElement | null)?.closest("input, [contenteditable='true']") != null;
      if (mod && key === "k") { e.preventDefault(); setPaletteOpen((o) => !o); }
      else if (mod && key === "s") { e.preventDefault(); save(); }
      else if (mod && key === "f") { e.preventDefault(); setFindOpen(true); }
      else if (mod && e.key === "\\") { e.preventDefault(); cycleLayout(); }
      else if (mod && key === "b") { e.preventDefault(); setSideOpen((o) => !o); }
      else if (e.key === "Escape") { setPaletteOpen(false); setHelpOpen(false); setFindOpen(false); }
      else if (e.key === "?" && !typing) { setHelpOpen(true); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [save, cycleLayout]);

  /* caret position, and which pane has focus */
  useEffect(() => {
    const on = () => {
      const sel = document.getSelection();
      const node = sel?.anchorNode;
      if (!sel || !node) return;
      const el = node instanceof Element ? node : node.parentElement;
      const paneEl = el?.closest<HTMLElement>("[data-pane]");
      if (paneEl) setActivePane(Number(paneEl.dataset.pane));
      const prose = el?.closest(".prose");
      if (!prose || !el) return;
      let blk: Element | null = el;
      while (blk && blk.parentElement !== prose) blk = blk.parentElement;
      if (!blk) return;
      const r = document.createRange();
      r.setStart(blk, 0);
      r.setEnd(node, sel.anchorOffset);
      setPos({ ln: Array.from(prose.children).indexOf(blk) + 1, col: r.toString().length + 1 });
    };
    document.addEventListener("selectionchange", on);
    return () => document.removeEventListener("selectionchange", on);
  }, []);

  /* words and characters of the focused note */
  useEffect(() => {
    const text = bodies.current[activePane]?.querySelector(".prose")?.textContent ?? "";
    setStats({ words: text.split(/\s+/).filter(Boolean).length, chars: text.length });
  }, [activePane, panes, tick, layout, notes]);

  /* find in note, drawn with the CSS Custom Highlight API */
  useEffect(() => {
    const reg = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
    const HL = (window as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
    const body = bodies.current[activePane];
    if (!reg || !HL || !findOpen || !findQ || !body) {
      setFindCount(0);
      return;
    }
    const ranges: Range[] = [];
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    const q = findQ.toLowerCase();
    let n: Node | null;
    while ((n = walker.nextNode())) {
      const text = (n.nodeValue ?? "").toLowerCase();
      for (let i = text.indexOf(q); i >= 0; i = text.indexOf(q, i + q.length)) {
        const r = document.createRange();
        r.setStart(n, i);
        r.setEnd(n, i + q.length);
        ranges.push(r);
      }
    }
    setFindCount(ranges.length);
    reg.set("find", new HL(...ranges));
    if (ranges.length) {
      const cur = ranges[((findIdx % ranges.length) + ranges.length) % ranges.length];
      reg.set("find-cur", new HL(cur));
      cur.startContainer.parentElement?.scrollIntoView({ block: "center" });
    }
    return () => {
      reg.delete("find");
      reg.delete("find-cur");
    };
  }, [findOpen, findQ, findIdx, activePane, panes, tick, layout]);

  const startDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    const box = panesEl.current?.getBoundingClientRect();
    if (!box) return;
    const move = (ev: PointerEvent) => {
      const r = layout === "cols" ? (ev.clientX - box.left) / box.width : (ev.clientY - box.top) / box.height;
      setRatio(Math.min(0.8, Math.max(0.2, r)));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const active = note(panes[activePane]);
  const outline = useMemo(() => active.blocks.filter((b): b is Extract<Block, { t: "h2" }> => b.t === "h2"), [active]);
  const tagCounts = useMemo(() => {
    const m = new Map<string, number>();
    notes.forEach((n) => n.tags.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [notes]);

  const row = (n: Note) => (
    <button
      key={n.id}
      className={`row${panes.includes(n.id) ? " sel" : ""}${n.id === panes[1] && layout !== "single" ? " sel2" : ""}`}
      onClick={(e) => openNote(n.id, e.altKey ? 1 - activePane : undefined)}
      onContextMenu={(e) => { e.preventDefault(); openNote(n.id, 1 - activePane); }}
    >
      <FileText size={13} />
      <span className="nm">{n.title}</span>
      {dirty.has(n.id) && <i className="dirty" />}
      <span className="d">{n.date}</span>
    </button>
  );

  const flexes = layout === "single" ? ["1 1 100%", "0 0 0"] : [`0 0 ${ratio * 100}%`, "1 1 0"];

  return (
    <div className="dx" data-mode={mode} data-accent={accent} data-density={density}>
      <div className="tabs" role="tablist">
        <span className="brand" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><path d="M4 12 C4 8, 32 4, 60 12" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /><rect x="8" y="16" width="48" height="5" rx="1" fill="currentColor" /><rect x="12" y="20" width="7" height="40" rx="1" fill="currentColor" /><rect x="45" y="20" width="7" height="40" rx="1" fill="currentColor" /></svg></span>
        {orderedTabs.map((id) => {
          const n = note(id);
          const isPinned = pinned.has(id);
          return (
            <div key={id} role="tab" aria-selected={panes[activePane] === id} className={`tab${panes[activePane] === id ? " sel" : ""}${panes.includes(id) && panes[activePane] !== id && layout !== "single" ? " other" : ""}${isPinned ? " pinned" : ""}`}>
              <button className="tt" onClick={() => openNote(id)} title={n.title}>
                {isPinned ? <Pin size={11} /> : <FileText size={12} />}
                {!isPinned && <span className="ttext">{n.title}</span>}
                {isPinned && dirty.has(id) && <i className="dirty" />}
              </button>
              {!isPinned && (
                <button className="x" aria-label={`Close ${n.title}`} onClick={() => closeTab(id)}>
                  {dirty.has(id) ? <i className="dirty" /> : <X size={12} />}
                </button>
              )}
            </div>
          );
        })}
        <button className="add" aria-label="New note" title="New note" onClick={newNote}><Plus size={14} /></button>
        <span className="grow" />
        <div className="seg" role="group" aria-label="Layout">
          <button className={layout === "single" ? "on" : ""} aria-label="Single pane" title="Single pane" onClick={() => setLayout("single")}><Square size={13} /></button>
          <button className={layout === "cols" ? "on" : ""} aria-label="Side by side" title="Side by side" onClick={() => setLayout("cols")}><Columns2 size={13} /></button>
          <button className={layout === "rows" ? "on" : ""} aria-label="Stacked" title="Stacked" onClick={() => setLayout("rows")}><Rows2 size={13} /></button>
        </div>
      </div>

      <div className="tbar">
        {[<Heading1 size={14} key="h" />, <Bold size={14} key="b" />, <Italic size={14} key="i" />, <Underline size={14} key="u" />, <Strikethrough size={14} key="s" />].map((ic, i) => (
          <button className="ibtn" key={i} aria-label={["Heading", "Bold", "Italic", "Underline", "Strikethrough"][i]}>{ic}</button>
        ))}
        <span className="sep" />
        {[<List size={14} key="l" />, <ListChecks size={14} key="c" />, <Quote size={14} key="q" />, <Code size={14} key="k" />, <Highlighter size={14} key="hl" />].map((ic, i) => (
          <button className="ibtn" key={i} aria-label={["List", "Checklist", "Quote", "Code block", "Highlight"][i]}>{ic}</button>
        ))}
        <span className="grow" />
        <button className="hint" onClick={() => setPaletteOpen(true)}><Search size={12} />Find or run<kbd>Ctrl K</kbd></button>
        <button className="ibtn" aria-label="Find in note (Ctrl F)" title="Find in note (Ctrl F)" onClick={() => setFindOpen(true)}><Search size={14} /></button>
        <button className="ibtn" aria-label="Save (Ctrl S)" title="Save (Ctrl S)" onClick={save}><Save size={14} /></button>
      </div>

      <div className="main">
        <nav className="rail" aria-label="Views">
          {([["notes", FileText, "Notes"], ["search", Search, "Search"], ["tags", Tag, "Tags"], ["outline", ListTree, "Outline"]] as const).map(([id, Icon, label]) => (
            <button key={id} className={sideOpen && sideView === id ? "on" : ""} aria-label={label} title={label} onClick={() => { if (sideView === id) setSideOpen((o) => !o); else { setSideView(id); setSideOpen(true); } }}>
              <Icon size={17} />
            </button>
          ))}
          <span className="grow" />
          <button aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)" onClick={() => setHelpOpen(true)}><Keyboard size={17} /></button>
          <button aria-label="Settings" title="Settings"><Settings size={17} /></button>
        </nav>

        {sideOpen && (
          <aside className="side">
            {sideView === "notes" && (
              <>
                <div className="side-h">Notes<span className="grow" /><button className="ibtn" aria-label="New note" onClick={newNote}><Plus size={14} /></button></div>
                <div className="field"><Search size={12} /><input placeholder="Filter by title" value={filter} onChange={(e) => setFilter(e.target.value)} /></div>
                <div className="scroll">
                  {pinned.size > 0 && !filter && (
                    <>
                      <div className="grp">Pinned</div>
                      {notes.filter((n) => pinned.has(n.id)).map(row)}
                    </>
                  )}
                  {FOLDERS.map((f) => {
                    const list = notes.filter((n) => n.folder === f && n.title.toLowerCase().includes(filter.toLowerCase()));
                    if (!list.length) return null;
                    const isClosed = closed.has(f);
                    return (
                      <div key={f}>
                        <button className="grp fold" onClick={() => setClosed((c) => { const n = new Set(c); if (n.has(f)) n.delete(f); else n.add(f); return n; })}>
                          {isClosed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}{f}<span className="grow" /><span className="cnt">{list.length}</span>
                        </button>
                        {!isClosed && list.map(row)}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            {sideView === "search" && (
              <>
                <div className="side-h">Search</div>
                <div className="field"><Search size={12} /><input autoFocus placeholder="Titles and text" value={gq} onChange={(e) => setGq(e.target.value)} /></div>
                <div className="scroll">
                  {gq && <div className="grp">{notes.filter((n) => (n.title + plain(n)).toLowerCase().includes(gq.toLowerCase())).length} notes</div>}
                  {gq && notes.filter((n) => (n.title + plain(n)).toLowerCase().includes(gq.toLowerCase())).map((n) => (
                    <button key={n.id} className="hit" onClick={() => openNote(n.id)}>
                      <span className="nm"><Mark text={n.title} q={gq} /></span>
                      <span className="sn"><Mark text={excerpt(plain(n), gq)} q={gq} /></span>
                    </button>
                  ))}
                  {!gq && <p className="empty">Type to search every note.</p>}
                </div>
              </>
            )}
            {sideView === "tags" && (
              <>
                <div className="side-h">Tags</div>
                <div className="tags">
                  {tagCounts.map(([t, c]) => (
                    <button key={t} className={`chip${t === tagSel ? " on" : ""}`} onClick={() => setTagSel(t)}>#{t}<span>{c}</span></button>
                  ))}
                </div>
                <div className="scroll">
                  <div className="grp">#{tagSel}</div>
                  {notes.filter((n) => n.tags.includes(tagSel)).map(row)}
                </div>
              </>
            )}
            {sideView === "outline" && (
              <>
                <div className="side-h">Outline</div>
                <div className="scroll">
                  <div className="grp">{active.title}</div>
                  {outline.length === 0 && <p className="empty">This note has no headings.</p>}
                  {outline.map((h, i) => (
                    <button key={h.x} className="row" onClick={() => bodies.current[activePane]?.querySelector(`[data-h="${i}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" })}>
                      <span className="nm">{h.x}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </aside>
        )}

        <div className={`panes ${layout}`} ref={panesEl}>
          {([0, 1] as const).map((i) => (
            <div key={i} style={{ display: "contents" }}>
              {i === 1 && layout !== "single" && <div className="split" role="separator" aria-orientation={layout === "cols" ? "vertical" : "horizontal"} onPointerDown={startDrag} />}
              {(i === 0 || layout !== "single") && (
                <Pane
                  idx={i}
                  note={note(panes[i])}
                  active={activePane === i}
                  pinned={pinned.has(panes[i])}
                  dirty={dirty.has(panes[i])}
                  flex={flexes[i]}
                  onTogglePin={() => setPinned((p) => { const n = new Set(p); if (n.has(panes[i])) n.delete(panes[i]); else n.add(panes[i]); return n; })}
                  onInput={() => { setDirty((d) => new Set(d).add(panes[i])); setTick((t) => t + 1); }}
                  onCopy={copy}
                  register={(k, el) => { bodies.current[k] = el; }}
                />
              )}
            </div>
          ))}
          {findOpen && (
            <div className="find" role="search">
              <input autoFocus placeholder="Find in note" value={findQ} onChange={(e) => { setFindQ(e.target.value); setFindIdx(0); }} onKeyDown={(e) => { if (e.key === "Enter") setFindIdx((i) => i + (e.shiftKey ? -1 : 1)); }} />
              <span className="cnt">{findQ ? (findCount ? `${(((findIdx % findCount) + findCount) % findCount) + 1}/${findCount}` : "0") : ""}</span>
              <button className="ibtn" aria-label="Previous match" onClick={() => setFindIdx((i) => i - 1)}><ChevronDown size={14} style={{ transform: "rotate(180deg)" }} /></button>
              <button className="ibtn" aria-label="Next match" onClick={() => setFindIdx((i) => i + 1)}><ChevronDown size={14} /></button>
              <button className="ibtn" aria-label="Close find" onClick={() => setFindOpen(false)}><X size={14} /></button>
            </div>
          )}
        </div>
      </div>

      <footer className="status">
        <span>{active.folder}/{active.title}</span>
        <span className={dirty.has(active.id) ? "warn" : ""}>{dirty.has(active.id) ? "● Unsaved" : "Saved"}</span>
        <span>Ln {pos.ln}, Col {pos.col}</span>
        <span>{stats.words} words</span>
        <span>{stats.chars} chars</span>
        <span className="grow" />
        <button onClick={() => setDensity((d) => (d === "compact" ? "comfortable" : "compact"))} title="Toggle density">{density}</button>
        <span className="dots" role="group" aria-label="Accent colour">
          {ACCENTS.map((a) => (
            <button key={a.id} className={`dot ${a.id}${a.id === accent ? " on" : ""}`} aria-label={a.label} title={a.label} onClick={() => setAccent(a.id)} />
          ))}
        </span>
        <button onClick={() => setMode((m) => (m === "dark" ? "light" : "dark"))} aria-label="Light or dark" title="Light or dark">{mode === "dark" ? <Sun size={12} /> : <Moon size={12} />}</button>
        <span>UTF-8</span>
      </footer>

      {paletteOpen && <Palette notes={notes} openIds={tabs} cmds={cmds} onOpen={(id) => openNote(id)} onClose={() => setPaletteOpen(false)} />}
      {helpOpen && (
        <div className="overlay" onMouseDown={() => setHelpOpen(false)}>
          <div className="palette help" role="dialog" aria-label="Keyboard shortcuts" onMouseDown={(e) => e.stopPropagation()}>
            <div className="p-in"><Keyboard size={15} /><strong>Keyboard shortcuts</strong><span className="grow" /><kbd>Esc</kbd></div>
            <dl>
              {SHORTCUTS.map(([k, d]) => (
                <div key={k}><dt><kbd>{k}</kbd></dt><dd>{d}</dd></div>
              ))}
            </dl>
          </div>
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
