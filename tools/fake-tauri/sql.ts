// Stand-in for @tauri-apps/plugin-sql, so the real app can run in a plain browser for design work.
// It understands only the statements Raku sends. Data lives in localStorage ("fake-raku-db").
// Not part of the app: used by vite.fake.config.ts.
import { SEED_FOLDERS, SEED_NOTES } from "./seed";

type Row = Record<string, unknown>;
const KEY = "fake-raku-db";

interface Store {
  notes: Row[];
  folders: Row[];
}

const load = (): Store => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Store;
  } catch {
    // fall through to the seed
  }
  return { notes: SEED_NOTES(), folders: SEED_FOLDERS() };
};

const store = load();
const persist = () => localStorage.setItem(KEY, JSON.stringify(store));

// "$3" -> params[2]; "0", "NULL" and quoted text are literals
const value = (token: string, params: unknown[]): unknown => {
  const t = token.trim();
  const p = t.match(/^\$(\d+)$/);
  if (p) return params[Number(p[1]) - 1];
  if (/^null$/i.test(t)) return null;
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return t.replace(/^'|'$/g, "");
};

const table = (name: string): Row[] => (name === "folders" ? store.folders : store.notes);

export default class Database {
  static async load(): Promise<Database> {
    return new Database();
  }

  async close() {}

  async select<T>(sql: string): Promise<T> {
    if (/PRAGMA user_version/i.test(sql)) return [{ user_version: 99 }] as T;
    if (/PRAGMA table_info/i.test(sql)) return [] as T;
    const from = sql.match(/FROM\s+(notes|folders)/i);
    if (from) {
      const rows = [...table(from[1].toLowerCase())];
      if (from[1].toLowerCase() === "notes") {
        rows.sort(
          (a, b) =>
            Number(b.is_pinned ?? 0) - Number(a.is_pinned ?? 0) || Number(b.updated_at) - Number(a.updated_at)
        );
      }
      return rows as T;
    }
    return [] as T;
  }

  async execute(sql: string, params: unknown[] = []): Promise<{ rowsAffected: number }> {
    const s = sql.replace(/\s+/g, " ").trim();

    const insert = s.match(/^INSERT(?: OR REPLACE)? INTO (\w+) \(([^)]+)\) VALUES \((.+)\)$/i);
    if (insert) {
      const rows = table(insert[1]);
      const cols = insert[2].split(",").map((c) => c.trim());
      const vals = insert[3].split(",").map((v) => value(v, params));
      const row: Row = {};
      cols.forEach((c, i) => (row[c] = vals[i]));
      const at = rows.findIndex((r) => r.id === row.id);
      if (at >= 0) rows[at] = { ...rows[at], ...row };
      else rows.push(row);
      persist();
      return { rowsAffected: 1 };
    }

    const update = s.match(/^UPDATE (\w+) SET (.+) WHERE (\w+) = (\S+)$/i);
    if (update) {
      const rows = table(update[1]);
      const key = update[3];
      const match = value(update[4], params);
      let n = 0;
      for (const row of rows) {
        if (row[key] !== match) continue;
        for (const part of update[2].split(",")) {
          const [col, expr] = part.split("=").map((x) => x.trim());
          row[col] = value(expr, params);
        }
        n++;
      }
      persist();
      return { rowsAffected: n };
    }

    const del = s.match(/^DELETE FROM (\w+) WHERE (\w+) = (\S+)$/i);
    if (del) {
      const match = value(del[3], params);
      const rows = table(del[1]);
      const keep = rows.filter((r) => r[del[2]] !== match);
      rows.splice(0, rows.length, ...keep);
      persist();
      return { rowsAffected: 1 };
    }

    return { rowsAffected: 0 }; // CREATE TABLE, ALTER TABLE, PRAGMA ... = n
  }
}
