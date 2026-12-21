import { describe, expect, it } from "vitest";
import { MAX_TAG_LENGTH, countTags, normalizeTags, parseTags, tagsToText, withTag, withoutTag } from "./tags";

describe("normalizeTags", () => {
  it("trims, drops empty ones and removes a leading #", () => {
    expect(normalizeTags(["  docker ", "", "   ", "#ด่วน", "##work"])).toEqual(["docker", "ด่วน", "work"]);
  });

  it("keeps spaces and Thai text inside a tag", () => {
    expect(normalizeTags(["สรุป ประชุม", "to do"])).toEqual(["สรุป ประชุม", "to do"]);
  });

  it("collapses runs of white space inside a tag", () => {
    expect(normalizeTags(["to    do", "a\tb"])).toEqual(["to do", "a b"]);
  });

  it("drops duplicates, ignoring case, and keeps the first spelling and order", () => {
    expect(normalizeTags(["Docker", "work", "docker", "#WORK"])).toEqual(["Docker", "work"]);
  });

  it("treats the two Unicode forms of the same Thai text as one tag", () => {
    const composed = "น้ำ".normalize("NFC");
    const decomposed = "น้ำ".normalize("NFD");
    expect(normalizeTags([composed, decomposed])).toHaveLength(1);
  });

  it("cuts a tag that is too long", () => {
    const [tag] = normalizeTags(["x".repeat(MAX_TAG_LENGTH + 20)]);
    expect(tag).toHaveLength(MAX_TAG_LENGTH);
  });

  it("ignores values that are not text", () => {
    expect(normalizeTags([1, null, undefined, {}, "ok"] as unknown[])).toEqual(["ok"]);
    expect(normalizeTags("docker")).toEqual([]);
    expect(normalizeTags(null)).toEqual([]);
  });

  it("does not change the list it was given", () => {
    const input = [" a ", "a"];
    normalizeTags(input);
    expect(input).toEqual([" a ", "a"]);
  });
});

describe("parseTags and tagsToText", () => {
  it("reads the JSON list that is stored in the database", () => {
    expect(parseTags('["docker","ด่วน","to do"]')).toEqual(["docker", "ด่วน", "to do"]);
  });

  it("gives an empty list for a missing, empty or broken value", () => {
    for (const bad of [null, undefined, "", "[]", "not json", "{}", '"x"', "123", 5]) {
      expect(parseTags(bad)).toEqual([]);
    }
  });

  it("cleans a stored list the same way as typed tags", () => {
    expect(parseTags('[" a ","#a","b"]')).toEqual(["a", "b"]);
  });

  it("round trips Thai text and spaces", () => {
    const tags = ["สรุป ประชุม", "ด่วน", "to do"];
    expect(parseTags(tagsToText(tags))).toEqual(tags);
  });

  it("writes an empty list as []", () => {
    expect(tagsToText([])).toBe("[]");
  });
});

describe("withTag and withoutTag", () => {
  it("adds a tag at the end, cleaned, once", () => {
    expect(withTag(["a"], " #b ")).toEqual(["a", "b"]);
    expect(withTag(["a"], "A")).toEqual(["a"]);
    expect(withTag(["a"], "  ")).toEqual(["a"]);
  });

  it("removes a tag, ignoring case", () => {
    expect(withoutTag(["Docker", "work"], "docker")).toEqual(["work"]);
    expect(withoutTag(["a"], "zzz")).toEqual(["a"]);
  });
});

describe("countTags", () => {
  it("counts notes per tag, most used first, then by name", () => {
    const notes = [
      { tags: ["docker", "work"] },
      { tags: ["work"] },
      { tags: ["ด่วน", "work"] },
      { tags: [] },
    ];
    expect(countTags(notes)).toEqual([
      { tag: "work", count: 3 },
      { tag: "docker", count: 1 },
      { tag: "ด่วน", count: 1 },
    ]);
  });

  it("merges tags that differ only by case, under the first spelling seen", () => {
    expect(countTags([{ tags: ["Docker"] }, { tags: ["docker"] }])).toEqual([{ tag: "Docker", count: 2 }]);
  });

  it("counts a note once even if its list somehow repeats a tag", () => {
    expect(countTags([{ tags: ["a", "a"] }])).toEqual([{ tag: "a", count: 1 }]);
  });

  it("is empty when no note has tags", () => {
    expect(countTags([{ tags: [] }])).toEqual([]);
    expect(countTags([])).toEqual([]);
  });
});
