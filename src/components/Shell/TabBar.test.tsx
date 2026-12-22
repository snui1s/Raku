// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, within } from "@testing-library/react";
import { TabBar, type TabInfo } from "./TabBar";
import type { Layout } from "../../utils/workspace";

afterEach(cleanup);

const tabs: TabInfo[] = [
  { id: "a", title: "Deploy checklist", pinned: true, dirty: false },
  { id: "b", title: "Docker cheatsheet", pinned: false, dirty: true },
  { id: "c", title: "", pinned: false, dirty: false },
];

const setup = (activeId: string | null = "b", over: { layout?: Layout; alsoShownId?: string | null; narrow?: boolean } = {}) => {
  const handlers = { onSelect: vi.fn(), onClose: vi.fn(), onNew: vi.fn(), onLayout: vi.fn() };
  render(<TabBar tabs={tabs} activeId={activeId} layout={over.layout ?? "single"} alsoShownId={over.alsoShownId} narrow={over.narrow} {...handlers} />);
  return handlers;
};

describe("TabBar right-click", () => {
  it("tells the app which tab was right-clicked and keeps the browser menu away", () => {
    const onTabContextMenu = vi.fn();
    render(<TabBar tabs={tabs} activeId="b" layout="single" onSelect={vi.fn()} onClose={vi.fn()} onNew={vi.fn()} onLayout={vi.fn()} onTabContextMenu={onTabContextMenu} />);
    const notPrevented = fireEvent.contextMenu(screen.getAllByRole("tab")[1]);
    expect(notPrevented).toBe(false);
    expect(onTabContextMenu).toHaveBeenCalledTimes(1);
    expect(onTabContextMenu.mock.calls[0][0]).toBe("b");
  });

  it("leaves the right-click alone when the app gives no menu", () => {
    setup();
    expect(fireEvent.contextMenu(screen.getAllByRole("tab")[1])).toBe(true);
  });
});

describe("TabBar", () => {
  it("is a tab list with one tab per note and marks the open one", () => {
    setup("b");
    const tabEls = screen.getAllByRole("tab");
    expect(tabEls).toHaveLength(3);
    expect(tabEls.map((t) => t.getAttribute("aria-selected"))).toEqual(["false", "true", "false"]);
  });

  it("shows the title, and Untitled for a note without one", () => {
    setup();
    expect(screen.getByText("Docker cheatsheet")).toBeTruthy();
    expect(screen.getByText("Untitled")).toBeTruthy();
  });

  it("shows a pinned tab as an icon only, without a close button", () => {
    setup();
    expect(screen.queryByText("Deploy checklist")).toBeNull();
    expect(screen.getByTitle("Deploy checklist")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Close Deploy checklist" })).toBeNull();
  });

  it("selects a note when its tab is clicked", () => {
    const { onSelect } = setup();
    fireEvent.click(screen.getByText("Docker cheatsheet"));
    expect(onSelect).toHaveBeenCalledWith("b");
  });

  it("selects a pinned note from its icon", () => {
    const { onSelect } = setup();
    fireEvent.click(screen.getByTitle("Deploy checklist"));
    expect(onSelect).toHaveBeenCalledWith("a");
  });

  it("closes a tab with its close button, and that click does not select it", () => {
    const { onClose, onSelect } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Close Untitled" }));
    expect(onClose).toHaveBeenCalledWith("c");
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("shows unsaved changes with a dot where the close icon would be", () => {
    setup();
    const dirtyTab = screen.getAllByRole("tab")[1];
    const close = within(dirtyTab).getByRole("button", { name: "Close Docker cheatsheet" });
    expect(within(close).getByLabelText("Unsaved changes")).toBeTruthy();
    expect(within(screen.getAllByRole("tab")[2]).queryByLabelText("Unsaved changes")).toBeNull();
  });

  it("creates a note from the plus button", () => {
    const { onNew } = setup();
    fireEvent.click(screen.getByRole("button", { name: "New note" }));
    expect(onNew).toHaveBeenCalledTimes(1);
  });

  it("renders with no tabs and no active note", () => {
    render(<TabBar tabs={[]} activeId={null} onSelect={() => {}} onClose={() => {}} onNew={() => {}} layout="single" onLayout={() => {}} />);
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "New note" })).toBeTruthy();
  });

  it("shows which layout is in use and switches to another", () => {
    const { onLayout } = setup("b", { layout: "cols" });
    expect(screen.getByRole("button", { name: "Side by side" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "One pane" }).getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Stacked" }));
    expect(onLayout).toHaveBeenCalledWith("rows");
    fireEvent.click(screen.getByRole("button", { name: "One pane" }));
    expect(onLayout).toHaveBeenLastCalledWith("single");
  });

  it("turns off the two-pane layouts in a window that is too narrow, and says why", () => {
    const { onLayout } = setup("b", { narrow: true });
    for (const name of ["Side by side", "Stacked"]) {
      const button = screen.getByRole("button", { name }) as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      expect(button.getAttribute("title")).toBe("Needs a window at least 900px wide");
      fireEvent.click(button);
    }
    expect(onLayout).not.toHaveBeenCalled();
    expect((screen.getByRole("button", { name: "One pane" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("keeps every layout available in a window that is wide enough", () => {
    setup("b", { narrow: false });
    for (const name of ["One pane", "Side by side", "Stacked"]) {
      expect((screen.getByRole("button", { name }) as HTMLButtonElement).disabled).toBe(false);
    }
  });

  it("names the shortcut in the layout buttons", () => {
    setup();
    expect(screen.getByRole("button", { name: "Stacked" }).getAttribute("title")).toBe("Stacked (Ctrl+\\)");
  });

  it("marks the tab of the note that the other pane shows", () => {
    setup("b", { layout: "cols", alsoShownId: "c" });
    const [a, b, c] = screen.getAllByRole("tab");
    expect(c.getAttribute("data-also-shown")).toBe("true");
    expect(a.getAttribute("data-also-shown")).toBeNull();
    expect(b.getAttribute("data-also-shown")).toBeNull();
  });
});
