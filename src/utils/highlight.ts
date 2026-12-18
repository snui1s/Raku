// A small syntax colourer for code blocks. It reads the text line by line and finds comments, strings, numbers,
// keywords and, for shell and config text, commands and flags. It is not a parser: it aims to make commands
// and configuration easy to read. Pure, so it can be unit tested.

export type TokenType = "cmd" | "flag" | "kw" | "str" | "num" | "comment" | "var" | "key";

export interface Token {
  from: number; // offsets into the text that was given
  to: number;
  type: TokenType;
}

export const LANGUAGES = [
  { id: "plain", label: "Plain text" },
  { id: "bash", label: "Bash" },
  { id: "powershell", label: "PowerShell" },
  { id: "sql", label: "SQL" },
  { id: "json", label: "JSON" },
  { id: "yaml", label: "YAML" },
  { id: "nginx", label: "Nginx" },
  { id: "python", label: "Python" },
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
];

const ALIASES: Record<string, string> = {
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  ps1: "powershell",
  pwsh: "powershell",
  js: "javascript",
  ts: "typescript",
  yml: "yaml",
  py: "python",
  text: "plain",
  txt: "plain",
};

/** The id of a language we can colour, whatever it was called ("sh", "ts"), or "plain" for anything else. */
export function canonicalLanguage(language: string | null | undefined): string {
  const key = (language ?? "").trim().toLowerCase();
  const id = ALIASES[key] ?? key;
  return LANGUAGES.some((l) => l.id === id) ? id : "plain";
}

const words = (list: string) => new Set(list.split(/\s+/));

const SQL_KEYWORDS = words(
  "select from where and or not null in like order by group having limit offset insert into values update set delete create table alter drop index join left right inner outer on as distinct union all asc desc primary key default between case when then else end exists is"
);
const PYTHON_KEYWORDS = words(
  "def class return if elif else for while import from as with try except finally lambda raise pass break continue in not and or is None True False yield async await global del assert"
);
const JS_KEYWORDS = words(
  "const let var function return if else for while do switch case break continue import export from default class extends new this async await try catch finally throw typeof instanceof in of null undefined true false"
);
const TS_KEYWORDS = new Set([...JS_KEYWORDS, ...words("interface type enum implements readonly public private protected abstract as")]);
const POWERSHELL_KEYWORDS = words("if else elseif foreach for while do switch function param return try catch finally throw begin process end in");
const LITERALS = words("true false null yes no");

// After these the next word is a command too (sudo docker ...)
const WRAPPERS = words("sudo time nohup exec xargs env command doas");

const isWordChar = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}_]/u.test(c);

// A string that starts at `i`. An unterminated one runs to the end of the line.
function stringEnd(line: string, i: number): number {
  const quote = line[i];
  for (let j = i + 1; j < line.length; j++) {
    if (line[j] === "\\" && quote !== "'") j++;
    else if (line[j] === quote) return j + 1;
  }
  return line.length;
}

// A number that starts at `i`, or -1 when this is not a number (72h is a word, not a number)
function numberEnd(line: string, i: number): number {
  if (isWordChar(line[i - 1])) return -1;
  const m = /^\d+(?:\.\d+)?/.exec(line.slice(i));
  if (!m) return -1;
  const end = i + m[0].length;
  return isWordChar(line[end]) ? -1 : end;
}

type Emit = (from: number, to: number, type: TokenType) => void;

function scanShell(line: string, emit: Emit) {
  let expectCmd = true;
  let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (/\s/.test(c)) {
      i++;
    } else if (c === "#" && (i === 0 || /\s/.test(line[i - 1]))) {
      emit(i, line.length, "comment");
      return;
    } else if (c === '"' || c === "'") {
      const end = stringEnd(line, i);
      emit(i, end, "str");
      expectCmd = false;
      i = end;
    } else if (c === "$") {
      const m = /^\$(?:\{[^}]*\}|[A-Za-z_]\w*|\d)/.exec(line.slice(i));
      if (m) {
        emit(i, i + m[0].length, "var");
        i += m[0].length;
      } else i++;
      expectCmd = false;
    } else if (c === "|" || c === "&" || c === ";" || c === "(") {
      expectCmd = true;
      i++;
    } else {
      const m = /^[^\s|&;()"'$#]+/.exec(line.slice(i));
      const word = m ? m[0] : c;
      const end = i + word.length;
      if (/^--?[A-Za-z]/.test(word) && (i === 0 || /\s/.test(line[i - 1]))) {
        emit(i, end, "flag");
      } else if (/^[A-Za-z_]\w*=/.test(word) && expectCmd) {
        // FOO=bar docker run: the assignment does not use up the command
      } else if (/^\d+(?:\.\d+)?$/.test(word)) {
        emit(i, end, "num");
        expectCmd = false;
      } else if (expectCmd) {
        emit(i, end, "cmd");
        expectCmd = WRAPPERS.has(word);
      } else {
        expectCmd = false;
      }
      i = end;
    }
  }
}

function scanPowerShell(line: string, emit: Emit) {
  let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (c === "#") {
      emit(i, line.length, "comment");
      return;
    } else if (c === '"' || c === "'") {
      const end = stringEnd(line, i);
      emit(i, end, "str");
      i = end;
    } else if (c === "$") {
      const m = /^\$(?:\{[^}]*\}|[\w:]+)/.exec(line.slice(i));
      if (m) {
        emit(i, i + m[0].length, "var");
        i += m[0].length;
      } else i++;
    } else if (c === "-" && /[A-Za-z]/.test(line[i + 1] ?? "") && (i === 0 || /\s/.test(line[i - 1]))) {
      const m = /^-[A-Za-z][\w-]*/.exec(line.slice(i))!;
      emit(i, i + m[0].length, "flag");
      i += m[0].length;
    } else if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_][\w-]*/.exec(line.slice(i))!;
      const word = m[0];
      if (/^[A-Z][a-z]+-[A-Za-z]+$/.test(word)) emit(i, i + word.length, "cmd");
      else if (POWERSHELL_KEYWORDS.has(word.toLowerCase())) emit(i, i + word.length, "kw");
      i += word.length;
    } else if (/\d/.test(c)) {
      const end = numberEnd(line, i);
      if (end > 0) emit(i, end, "num");
      i = end > 0 ? end : i + 1;
    } else i++;
  }
}

function scanNginx(line: string, emit: Emit) {
  let expectDirective = true;
  let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (/\s/.test(c)) i++;
    else if (c === "#") {
      emit(i, line.length, "comment");
      return;
    } else if (c === '"' || c === "'") {
      const end = stringEnd(line, i);
      emit(i, end, "str");
      expectDirective = false;
      i = end;
    } else if (c === "{" || c === "}" || c === ";") {
      expectDirective = true;
      i++;
    } else if (c === "$") {
      const m = /^\$\w+/.exec(line.slice(i));
      if (m) emit(i, i + m[0].length, "var");
      i += m ? m[0].length : 1;
      expectDirective = false;
    } else {
      const word = /^[^\s{};"'#$]+/.exec(line.slice(i))?.[0] ?? c;
      const end = i + word.length;
      if (expectDirective) emit(i, end, "cmd");
      else if (/^\d+(?:\.\d+)?$/.test(word)) emit(i, end, "num");
      expectDirective = false;
      i = end;
    }
  }
}

function scanYaml(line: string, emit: Emit) {
  let i = 0;
  const key = /^(\s*(?:-\s+)?)([\w.-]+)(?=:(?:\s|$))/.exec(line);
  if (key) {
    const from = key[1].length;
    emit(from, from + key[2].length, "key");
    i = from + key[2].length;
  }
  while (i < line.length) {
    const c = line[i];
    if (c === "#" && (i === 0 || /\s/.test(line[i - 1]))) {
      emit(i, line.length, "comment");
      return;
    } else if (c === '"' || c === "'") {
      const end = stringEnd(line, i);
      emit(i, end, "str");
      i = end;
    } else if (/\d/.test(c)) {
      const end = numberEnd(line, i);
      if (end > 0) emit(i, end, "num");
      i = end > 0 ? end : i + 1;
    } else if (/[A-Za-z]/.test(c)) {
      const word = /^[A-Za-z_][\w-]*/.exec(line.slice(i))![0];
      if (LITERALS.has(word.toLowerCase()) && !isWordChar(line[i - 1])) emit(i, i + word.length, "kw");
      i += word.length;
    } else i++;
  }
}

function scanJson(line: string, emit: Emit) {
  let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (c === '"') {
      const end = stringEnd(line, i);
      emit(i, end, /^\s*:/.test(line.slice(end)) ? "key" : "str");
      i = end;
    } else if (/[\d-]/.test(c)) {
      const start = c === "-" ? i + 1 : i;
      const end = numberEnd(line, start);
      if (end > 0 && (c !== "-" || /\d/.test(line[start] ?? ""))) emit(i, end, "num");
      i = end > 0 ? end : i + 1;
    } else if (/[a-z]/.test(c)) {
      const word = /^[a-z]+/.exec(line.slice(i))![0];
      if (LITERALS.has(word)) emit(i, i + word.length, "kw");
      i += word.length;
    } else i++;
  }
}

interface CodeRules {
  comment: string; // what starts a comment that runs to the end of the line
  quotes: string;
  keywords: Set<string>;
  ignoreCase?: boolean;
}

// SQL, Python, JavaScript and TypeScript differ only in their comments, quotes and keywords
function scanCode(line: string, emit: Emit, rules: CodeRules) {
  let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (line.startsWith(rules.comment, i)) {
      emit(i, line.length, "comment");
      return;
    } else if (rules.quotes.includes(c)) {
      const end = stringEnd(line, i);
      emit(i, end, "str");
      i = end;
    } else if (/\d/.test(c) && !isWordChar(line[i - 1])) {
      const end = numberEnd(line, i);
      if (end > 0) emit(i, end, "num");
      i = end > 0 ? end : i + 1;
    } else if (/[\p{L}_]/u.test(c)) {
      let end = i + 1;
      while (isWordChar(line[end])) end++;
      const word = line.slice(i, end);
      if (rules.keywords.has(rules.ignoreCase ? word.toLowerCase() : word)) emit(i, end, "kw");
      i = end;
    } else i++;
  }
}

/** The coloured parts of `text`, in order and without overlap. Offsets are into `text`. */
export function tokenize(text: string, language: string | null | undefined): Token[] {
  const lang = canonicalLanguage(language);
  if (lang === "plain" || text === "") return [];

  const tokens: Token[] = [];
  let base = 0;
  for (const line of text.split("\n")) {
    const emit: Emit = (from, to, type) => {
      if (to > from) tokens.push({ from: base + from, to: base + to, type });
    };
    switch (lang) {
      case "bash":
        scanShell(line, emit);
        break;
      case "powershell":
        scanPowerShell(line, emit);
        break;
      case "nginx":
        scanNginx(line, emit);
        break;
      case "yaml":
        scanYaml(line, emit);
        break;
      case "json":
        scanJson(line, emit);
        break;
      case "sql":
        scanCode(line, emit, { comment: "--", quotes: "'", keywords: SQL_KEYWORDS, ignoreCase: true });
        break;
      case "python":
        scanCode(line, emit, { comment: "#", quotes: "\"'", keywords: PYTHON_KEYWORDS });
        break;
      case "javascript":
        scanCode(line, emit, { comment: "//", quotes: "\"'`", keywords: JS_KEYWORDS });
        break;
      case "typescript":
        scanCode(line, emit, { comment: "//", quotes: "\"'`", keywords: TS_KEYWORDS });
        break;
    }
    base += line.length + 1;
  }
  return tokens;
}
