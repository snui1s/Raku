import { describe, it, expect } from "vitest";
import { canonicalLanguage, LANGUAGES, tokenize, type Token } from "./highlight";

// The text of each token, with its type, to keep the expectations readable
const words = (text: string, language: string | null) =>
  tokenize(text, language).map((t: Token) => [text.slice(t.from, t.to), t.type]);

describe("canonicalLanguage", () => {
  it.each([
    ["bash", "bash"],
    ["sh", "bash"],
    ["shell", "bash"],
    ["ps1", "powershell"],
    ["js", "javascript"],
    ["ts", "typescript"],
    ["yml", "yaml"],
    ["py", "python"],
    ["SQL", "sql"],
  ])("%s is %s", (input, expected) => {
    expect(canonicalLanguage(input)).toBe(expected);
  });

  it.each([null, undefined, "", "klingon"])("%j is plain text", (input) => {
    expect(canonicalLanguage(input)).toBe("plain");
  });

  it("offers a choice for every language it can colour", () => {
    expect(LANGUAGES[0]).toEqual({ id: "plain", label: "Plain text" });
    for (const { id } of LANGUAGES) expect(canonicalLanguage(id)).toBe(id);
  });
});

describe("plain text and unknown languages", () => {
  it("have no tokens", () => {
    expect(tokenize("docker compose up", null)).toEqual([]);
    expect(tokenize("SELECT 1", "plain")).toEqual([]);
    expect(tokenize("x = 1", "klingon")).toEqual([]);
  });

  it("have no tokens for empty text", () => {
    expect(tokenize("", "bash")).toEqual([]);
  });
});

describe("bash", () => {
  it("colours the command, its flags and its strings", () => {
    expect(words('docker image prune -a --filter "until=72h"', "bash")).toEqual([
      ["docker", "cmd"],
      ["-a", "flag"],
      ["--filter", "flag"],
      ['"until=72h"', "str"],
    ]);
  });

  it("colours the command after a pipe, && and ;", () => {
    const found = words("cat a | grep b && echo ok; ls", "bash").filter(([, t]) => t === "cmd");
    expect(found.map(([w]) => w)).toEqual(["cat", "grep", "echo", "ls"]);
  });

  it("treats a comment as a comment, even with commands in it", () => {
    expect(words("# docker compose up", "bash")).toEqual([["# docker compose up", "comment"]]);
    expect(words("ls # list files", "bash")).toEqual([
      ["ls", "cmd"],
      ["# list files", "comment"],
    ]);
  });

  it("does not colour a # inside a string as a comment", () => {
    expect(words('echo "a # b"', "bash")).toEqual([
      ["echo", "cmd"],
      ['"a # b"', "str"],
    ]);
  });

  it("colours variables and numbers", () => {
    expect(words("sleep 5 && echo $HOME ${USER}", "bash")).toEqual([
      ["sleep", "cmd"],
      ["5", "num"],
      ["echo", "cmd"],
      ["$HOME", "var"],
      ["${USER}", "var"],
    ]);
  });

  it("looks past sudo for the real command", () => {
    const found = words("sudo systemctl restart nginx", "bash").filter(([, t]) => t === "cmd");
    expect(found.map(([w]) => w)).toEqual(["sudo", "systemctl"]);
  });

  it("works line by line", () => {
    const text = "# one\ndocker ps\n\nls -l";
    expect(words(text, "bash")).toEqual([
      ["# one", "comment"],
      ["docker", "cmd"],
      ["ls", "cmd"],
      ["-l", "flag"],
    ]);
  });

  it("gives offsets that point into the whole text", () => {
    const text = "echo a\ndocker ps";
    const docker = tokenize(text, "bash").find((t) => text.slice(t.from, t.to) === "docker");
    expect(docker?.from).toBe(7);
  });

  it("does not lose Thai text in a comment or a string", () => {
    expect(words("# ใช้ --tail เสมอ", "bash")).toEqual([["# ใช้ --tail เสมอ", "comment"]]);
    expect(words('echo "สวัสดี"', "bash")[1]).toEqual(['"สวัสดี"', "str"]);
  });
});

describe("sql", () => {
  it("colours keywords whatever their case, strings, numbers and comments", () => {
    expect(words("select id from notes where n > 5 -- recent", "sql")).toEqual([
      ["select", "kw"],
      ["from", "kw"],
      ["where", "kw"],
      ["5", "num"],
      ["-- recent", "comment"],
    ]);
    expect(words("WHERE title = 'a b'", "sql")).toEqual([
      ["WHERE", "kw"],
      ["'a b'", "str"],
    ]);
  });

  it("does not colour a keyword inside a longer word", () => {
    expect(words("selection fromage", "sql")).toEqual([]);
  });
});

describe("json", () => {
  it("tells keys from string values", () => {
    expect(words('{"name": "raku", "n": 3, "ok": true, "x": null}', "json")).toEqual([
      ['"name"', "key"],
      ['"raku"', "str"],
      ['"n"', "key"],
      ["3", "num"],
      ['"ok"', "key"],
      ["true", "kw"],
      ['"x"', "key"],
      ["null", "kw"],
    ]);
  });
});

describe("yaml", () => {
  it("colours keys, values and comments", () => {
    expect(words("services:\n  api:\n    image: node # base\n    ports: [3000]", "yaml")).toEqual([
      ["services", "key"],
      ["api", "key"],
      ["image", "key"],
      ["# base", "comment"],
      ["ports", "key"],
      ["3000", "num"],
    ]);
  });

  it("colours the key of a list item", () => {
    expect(words("- name: web", "yaml")).toEqual([["name", "key"]]);
  });
});

describe("nginx", () => {
  it("colours the directive that starts each statement", () => {
    const text = "server {\n  listen 80;\n  location / { proxy_pass http://127.0.0.1:8080; }\n}";
    const cmds = words(text, "nginx").filter(([, t]) => t === "cmd");
    expect(cmds.map(([w]) => w)).toEqual(["server", "listen", "location", "proxy_pass"]);
  });
});

describe("powershell", () => {
  it("colours cmdlets, parameters and variables", () => {
    expect(words("Get-ChildItem -Recurse $path # all", "powershell")).toEqual([
      ["Get-ChildItem", "cmd"],
      ["-Recurse", "flag"],
      ["$path", "var"],
      ["# all", "comment"],
    ]);
  });
});

describe("python and javascript", () => {
  it("colours keywords, strings, numbers and comments", () => {
    expect(words("def run(n): return n + 1  # go", "python")).toEqual([
      ["def", "kw"],
      ["return", "kw"],
      ["1", "num"],
      ["# go", "comment"],
    ]);
    expect(words("const a = `x`; // ok", "javascript")).toEqual([
      ["const", "kw"],
      ["`x`", "str"],
      ["// ok", "comment"],
    ]);
  });

  it("does not treat # as a comment in javascript, or // as one in python", () => {
    expect(words("x = a // b", "python")).toEqual([]);
    expect(words("#id { }", "javascript")).toEqual([]);
  });
});

describe("robustness", () => {
  it("copes with unterminated strings and odd characters", () => {
    expect(() => tokenize('echo "open\n$\n--\n\\', "bash")).not.toThrow();
    expect(() => tokenize("'", "sql")).not.toThrow();
  });

  it("never returns tokens that overlap or go outside the text", () => {
    const text = 'a "b" # c\n- d: 1 -- e\n`f` // g $h --i 12 true';
    for (const { id } of LANGUAGES) {
      const tokens = tokenize(text, id);
      let end = 0;
      for (const t of tokens) {
        expect(t.from).toBeGreaterThanOrEqual(end);
        expect(t.to).toBeGreaterThan(t.from);
        expect(t.to).toBeLessThanOrEqual(text.length);
        end = t.to;
      }
    }
  });

  it("is quick on a long code block", () => {
    const text = Array.from({ length: 5000 }, (_, i) => `docker run --rm -it image${i} "arg ${i}" # note`).join("\n");
    const start = performance.now();
    tokenize(text, "bash");
    expect(performance.now() - start).toBeLessThan(500);
  });
});
