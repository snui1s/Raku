// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor, act } from "@testing-library/react";
import { EditorContent, ReactNodeViewRenderer, useEditor, type Editor } from "@tiptap/react";
import { createEditorExtensions } from "../../utils/editorExtensions";
import { CodeBlockView } from "./CodeBlockView";

const copyText = vi.hoisted(() => vi.fn<(text: string) => Promise<boolean>>());
vi.mock("../../utils/clipboard", () => ({ copyText }));

const codeDoc = (text: string, language: string | null = "bash") => ({
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "before" }] },
    { type: "codeBlock", attrs: { language }, content: [{ type: "text", text }] },
  ],
});

let editor: Editor | null = null;

function Harness({ content }: { content: object }) {
  const ed = useEditor({
    extensions: createEditorExtensions(undefined, ReactNodeViewRenderer(CodeBlockView)),
    content,
  });
  editor = ed;
  return <EditorContent editor={ed} />;
}

const setup = async (text: string, language: string | null = "bash") => {
  const doc = codeDoc(text, language);
  const view = render(<Harness content={doc} />);
  await waitFor(() => expect(view.container.querySelector(".cb")).not.toBeNull());
  return { ...view, doc };
};

beforeEach(() => {
  copyText.mockReset();
});
afterEach(() => {
  cleanup();
  editor = null;
  vi.useRealTimers();
});

describe("CodeBlockView header", () => {
  it("shows the language of the block and how many lines it has", async () => {
    await setup("a\nb\nc", "bash");
    expect((screen.getByRole("combobox", { name: "Code language" }) as HTMLSelectElement).value).toBe("bash");
    expect(screen.getByText("3 lines")).toBeTruthy();
  });

  it("calls a block without a language plain text, and one line a line", async () => {
    await setup("echo", null);
    expect((screen.getByRole("combobox", { name: "Code language" }) as HTMLSelectElement).value).toBe("plain");
    expect(screen.getByText("1 line")).toBeTruthy();
  });

  it("changes the language of the block, and plain text clears it", async () => {
    await setup("echo hi", null);
    const select = screen.getByRole("combobox", { name: "Code language" });
    fireEvent.change(select, { target: { value: "sql" } });
    await waitFor(() => expect(editor!.getJSON().content![1].attrs?.language).toBe("sql"));
    fireEvent.change(select, { target: { value: "plain" } });
    await waitFor(() => expect(editor!.getJSON().content![1].attrs?.language).toBeNull());
  });
});

describe("CodeBlockView copy", () => {
  it("copies the text of the block, and says so for a moment", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    copyText.mockResolvedValue(true);
    await setup("docker ps\nls");
    fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
    await waitFor(() => expect(screen.getByText("Copied")).toBeTruthy());
    expect(copyText).toHaveBeenCalledWith("docker ps\nls");
    act(() => void vi.advanceTimersByTime(2000));
    await waitFor(() => expect(screen.getByText("Copy")).toBeTruthy());
  });

  it("says when copying did not work", async () => {
    copyText.mockResolvedValue(false);
    await setup("x");
    fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
    await waitFor(() => expect(screen.getByText("Copy failed")).toBeTruthy());
  });

  it("copies the text as it is now, not as it was when the note opened", async () => {
    copyText.mockResolvedValue(true);
    await setup("one");
    act(() => {
      editor!.commands.insertContentAt(editor!.state.doc.content.size - 1, "\ntwo");
    });
    await waitFor(() => expect(screen.getByText("2 lines")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
    await waitFor(() => expect(copyText).toHaveBeenCalled());
    expect(copyText.mock.calls[0][0]).toBe("one\ntwo");
  });
});

describe("CodeBlockView gutter", () => {
  const numbers = (container: HTMLElement) =>
    Array.from(container.querySelectorAll(".cb-gutter span")).map((s) => s.textContent);

  it("numbers every line", async () => {
    const { container } = await setup("a\nb\nc\nd");
    expect(numbers(container)).toEqual(["1", "2", "3", "4"]);
  });

  it("follows the text as lines are added and removed", async () => {
    const { container } = await setup("a");
    act(() => {
      editor!.commands.insertContentAt(editor!.state.doc.content.size - 1, "\nb\nc");
    });
    await waitFor(() => expect(numbers(container)).toEqual(["1", "2", "3"]));
    act(() => {
      editor!.commands.setContent(codeDoc("only"));
    });
    await waitFor(() => expect(numbers(container)).toEqual(["1"]));
  });

  it("counts a trailing empty line as a line", async () => {
    const { container } = await setup("a\n");
    expect(numbers(container)).toEqual(["1", "2"]);
  });
});

describe("code blocks in the document", () => {
  it("keep the document exactly as it was written, with or without a language", async () => {
    const { doc } = await setup("docker ps\n# note");
    expect(editor!.getJSON()).toEqual(doc);
    cleanup();
    const plain = codeDoc("x y", null);
    render(<Harness content={plain} />);
    await waitFor(() => expect(editor).not.toBeNull());
    await waitFor(() => expect(document.querySelector(".cb")).not.toBeNull());
    expect(editor!.getJSON().content![1].attrs?.language ?? null).toBeNull();
  });

  it("still turn into the usual HTML for export", async () => {
    await setup("echo hi");
    expect(editor!.getHTML()).toContain('<pre><code class="language-bash">echo hi</code></pre>');
  });

  it("are coloured by their language", async () => {
    const { container } = await setup('docker run --rm "x" # c');
    const classes = Array.from(container.querySelectorAll(".cb-code [class^='tk-']")).map((e) => `${e.className}:${e.textContent}`);
    expect(classes).toEqual(["tk-cmd:docker", "tk-flag:--rm", 'tk-str:"x"', "tk-comment:# c"]);
  });

  it("are not coloured as plain text, and recoloured when the language changes", async () => {
    const { container } = await setup("select 1", null);
    expect(container.querySelectorAll(".cb-code [class^='tk-']")).toHaveLength(0);
    fireEvent.change(screen.getByRole("combobox", { name: "Code language" }), { target: { value: "sql" } });
    await waitFor(() => expect(container.querySelector(".cb-code .tk-kw")?.textContent).toBe("select"));
  });
});
