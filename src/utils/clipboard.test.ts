// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { copyText } from "./clipboard";

const setClipboard = (writeText?: (t: string) => Promise<void>) => {
  Object.defineProperty(navigator, "clipboard", { value: writeText ? { writeText } : undefined, configurable: true });
};
const setExec = (fn: (cmd: string) => boolean) => {
  (document as unknown as { execCommand: (cmd: string) => boolean }).execCommand = fn;
};

afterEach(() => {
  setClipboard(undefined);
  setExec(() => false);
  document.body.innerHTML = "";
});

describe("copyText", () => {
  it("uses the clipboard API", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard(writeText);
    await expect(copyText("docker ps")).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith("docker ps");
  });

  it("falls back to copying from a hidden field when the API is refused", async () => {
    setClipboard(vi.fn().mockRejectedValue(new Error("denied")));
    let copied = "";
    setExec((cmd) => {
      copied = (document.querySelector("textarea") as HTMLTextAreaElement).value;
      return cmd === "copy";
    });
    await expect(copyText("line 1\nline 2")).resolves.toBe(true);
    expect(copied).toBe("line 1\nline 2");
    expect(document.querySelector("textarea")).toBeNull();
  });

  it("falls back when there is no clipboard API at all", async () => {
    setClipboard(undefined);
    setExec(() => true);
    await expect(copyText("x")).resolves.toBe(true);
  });

  it("says so when nothing works", async () => {
    setClipboard(vi.fn().mockRejectedValue(new Error("denied")));
    setExec(() => false);
    await expect(copyText("x")).resolves.toBe(false);
    setExec(() => {
      throw new Error("not allowed");
    });
    await expect(copyText("x")).resolves.toBe(false);
    expect(document.querySelector("textarea")).toBeNull();
  });

  it("keeps the focus where it was", async () => {
    const button = document.createElement("button");
    document.body.appendChild(button);
    button.focus();
    setClipboard(undefined);
    setExec(() => true);
    await copyText("x");
    expect(document.activeElement).toBe(button);
  });

  it("copies Thai text and empty text unchanged", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard(writeText);
    await copyText("สวัสดี");
    await copyText("");
    expect(writeText).toHaveBeenNthCalledWith(1, "สวัสดี");
    expect(writeText).toHaveBeenNthCalledWith(2, "");
  });
});
