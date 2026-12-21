import { Editor } from "@tiptap/react";
import { shortcut } from "../../utils/platform";
import {
  Undo2,
  Redo2,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  Code,
  Bold,
  Italic,
  Strikethrough,
  Underline,
  ChevronDown,
  Highlighter,
  Palette,
  Type,
  ALargeSmall,
  Eye,
  EyeOff,
} from "lucide-react";
import { useState, useRef, useEffect, useReducer } from "react";
import { AVAILABLE_FONTS, AVAILABLE_FONT_SIZES, PASTEL_COLORS } from "../../constants/app";
import { ICON, menuItem, menuPanel, toolBtn } from "../ui/styles";

interface EditorToolbarProps {
  editor: Editor | null;
}

export function EditorToolbar({ editor }: EditorToolbarProps) {
  // Dropdown states
  const [headingOpen, setHeadingOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [highlightOpen, setHighlightOpen] = useState(false);
  const [textColorOpen, setTextColorOpen] = useState(false);
  const [fontFamilyOpen, setFontFamilyOpen] = useState(false);
  const [fontSizeOpen, setFontSizeOpen] = useState(false);

  // Visible State
  const [isVisible, setIsVisible] = useState<boolean>(() => {
    const saved = localStorage.getItem("raku-toolbar-visible");
    return saved !== null ? saved === "true" : true;
  });

  const toolbarRef = useRef<HTMLDivElement>(null);

  // Re-render on every editor transaction so active states and the
  // undo/redo disabled flags always reflect the current selection.
  const [, forceRender] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!editor) return;
    editor.on("transaction", forceRender);
    return () => {
      editor.off("transaction", forceRender);
    };
  }, [editor]);

  const closeAllDropdowns = () => {
    setHeadingOpen(false);
    setListOpen(false);
    setHighlightOpen(false);
    setTextColorOpen(false);
    setFontFamilyOpen(false);
    setFontSizeOpen(false);
  };

  useEffect(() => {
    localStorage.setItem("raku-toolbar-visible", String(isVisible));
  }, [isVisible]);

  // Keyboard shortcut Ctrl+Shift+T / Cmd+Shift+T to toggle toolbar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        setIsVisible((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(event.target as Node)) {
        closeAllDropdowns();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  if (!editor) return null;

  if (!isVisible) {
    return (
      // In the layout, in the same slot as the toolbar, so it never covers the paper
      <div className="flex items-center relative z-20">
        <button
          onClick={() => setIsVisible(true)}
          className={`${toolBtn()} px-2.5! gap-1.5 text-xs`}
          title={`Show Toolbar (${shortcut("Mod+Shift+T")})`}
        >
          <Eye size={ICON.small} />
          <span>Show toolbar</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center min-w-0 relative z-20">
      <div
        ref={toolbarRef}
        // Keep focus and the text selection in the editor while using the toolbar
        onMouseDown={(e) => {
          if ((e.target as HTMLElement).closest('input[type="color"]')) return;
          e.preventDefault();
        }}
        className="flex flex-wrap items-center gap-0.5"
      >
        {/* Undo / Redo */}
        <button
          onClick={() => {
            closeAllDropdowns();
            editor?.chain().focus().undo().run();
          }}
          disabled={!editor?.can().undo()}
          className={toolBtn()}
          title="Undo"
        >
          <Undo2 size={ICON.bar} />
        </button>
        <button
          onClick={() => {
            closeAllDropdowns();
            editor?.chain().focus().redo().run();
          }}
          disabled={!editor?.can().redo()}
          className={toolBtn()}
          title="Redo"
        >
          <Redo2 size={ICON.bar} />
        </button>

        <div className="w-px h-5 bg-app-border mx-1" />

        {/* Font Family Dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              const next = !fontFamilyOpen;
              closeAllDropdowns();
              setFontFamilyOpen(next);
            }}
            className={toolBtn()}
            title="Font Family"
          >
            <Type size={ICON.bar} />
            <ChevronDown size={ICON.inline} />
          </button>
          {fontFamilyOpen && (
            <div
              className={`${menuPanel} absolute top-full left-0 mt-1 p-1 min-w-[11.25rem] max-h-72 overflow-y-auto origin-top-left`}
            >
              {AVAILABLE_FONTS.map((font) => {
                const isActive = editor?.getAttributes("textStyle").fontFamily === font.family;
                return (
                  <button
                    key={font.name}
                    style={{ fontFamily: font.family }}
                    className={`${menuItem(isActive)} justify-between`}
                    onClick={() => {
                      editor?.chain().focus().setFontFamily(font.family).run();
                      closeAllDropdowns();
                    }}
                  >
                    <span>{font.name}</span>
                    {isActive && <span className="text-xs text-accent">✓</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Font Size Dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              const next = !fontSizeOpen;
              closeAllDropdowns();
              setFontSizeOpen(next);
            }}
            className={toolBtn()}
            title="Font Size"
          >
            <ALargeSmall size={ICON.bar} />
            <ChevronDown size={ICON.inline} />
          </button>
          {fontSizeOpen && (
            <div
              className={`${menuPanel} absolute top-full left-0 mt-1 p-1 min-w-[6.25rem] origin-top-left`}
            >
              {AVAILABLE_FONT_SIZES.map((size) => {
                const currentSizeStr = editor?.getAttributes("textStyle").fontSize;
                const currentSizeNum = currentSizeStr ? parseInt(currentSizeStr, 10) : 16;
                const isActive = currentSizeNum === size;
                return (
                  <button
                    key={size}
                    className={`${menuItem(isActive)} justify-between`}
                    onClick={() => {
                      editor
                        ?.chain()
                        .focus()
                        .setMark("textStyle", { fontSize: `${size}px` })
                        .run();
                      closeAllDropdowns();
                    }}
                  >
                    <span>{size}px</span>
                    {isActive && <span className="text-xs text-accent">✓</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="w-px h-5 bg-app-border mx-1" />

        {/* Structure */}
        {/* Heading Dropdown */}
        <div className="relative">
          <button
            className={toolBtn()}
            title="Heading"
            onClick={() => {
              const next = !headingOpen;
              closeAllDropdowns();
              setHeadingOpen(next);
            }}
          >
            <Heading1 size={ICON.bar} />
            <ChevronDown size={ICON.inline} />
          </button>
          {headingOpen && (
            <div
              className={`${menuPanel} absolute top-full left-0 mt-1 p-1 min-w-[7.5rem] origin-top-left`}
            >
              <button
                className={menuItem(!!(editor?.isActive("heading", { level: 1 })))}
                onClick={() => {
                  editor?.chain().focus().toggleHeading({ level: 1 }).run();
                  closeAllDropdowns();
                }}
              >
                <Heading1 size={ICON.small} /> Heading 1
              </button>
              <button
                className={menuItem(!!(editor?.isActive("heading", { level: 2 })))}
                onClick={() => {
                  editor?.chain().focus().toggleHeading({ level: 2 }).run();
                  closeAllDropdowns();
                }}
              >
                <Heading2 size={ICON.small} /> Heading 2
              </button>
              <button
                className={menuItem(!!(editor?.isActive("heading", { level: 3 })))}
                onClick={() => {
                  editor?.chain().focus().toggleHeading({ level: 3 }).run();
                  closeAllDropdowns();
                }}
              >
                <Heading3 size={ICON.small} /> Heading 3
              </button>
              <button
                className={menuItem(!!(editor?.isActive("heading", { level: 4 })))}
                onClick={() => {
                  editor?.chain().focus().toggleHeading({ level: 4 }).run();
                  closeAllDropdowns();
                }}
              >
                <Heading4 size={ICON.small} /> Heading 4
              </button>
            </div>
          )}
        </div>

        {/* List Dropdown */}
        <div className="relative">
          <button
            className={toolBtn()}
            title="List"
            onClick={() => {
              const next = !listOpen;
              closeAllDropdowns();
              setListOpen(next);
            }}
          >
            <List size={ICON.bar} />
            <ChevronDown size={ICON.inline} />
          </button>
          {listOpen && (
            <div
              className={`${menuPanel} absolute top-full left-0 mt-1 p-1 min-w-[7.5rem] origin-top-left`}
            >
              <button
                className={menuItem(!!(editor?.isActive("bulletList")))}
                onClick={() => {
                  editor?.chain().focus().toggleBulletList().run();
                  closeAllDropdowns();
                }}
              >
                <List size={ICON.small} /> Bullet
              </button>
              <button
                className={menuItem(!!(editor?.isActive("orderedList")))}
                onClick={() => {
                  editor?.chain().focus().toggleOrderedList().run();
                  closeAllDropdowns();
                }}
              >
                <ListOrdered size={ICON.small} /> Ordered
              </button>
              <button
                className={menuItem(!!(editor?.isActive("taskList")))}
                onClick={() => {
                  editor?.chain().focus().toggleTaskList().run();
                  closeAllDropdowns();
                }}
              >
                <ListChecks size={ICON.small} /> Task
              </button>
            </div>
          )}
        </div>
        <button
          onClick={() => {
            closeAllDropdowns();
            editor?.chain().focus().toggleBlockquote().run();
          }}
          aria-pressed={!!(editor?.isActive("blockquote"))}
          className={toolBtn(!!(editor?.isActive("blockquote")))}
          title="Quote"
        >
          <Quote size={ICON.bar} />
        </button>
        <button
          onClick={() => {
            closeAllDropdowns();
            editor?.chain().focus().toggleCodeBlock().run();
          }}
          aria-pressed={!!(editor?.isActive("codeBlock"))}
          className={toolBtn(!!(editor?.isActive("codeBlock")))}
          title="Code"
        >
          <Code size={ICON.bar} />
        </button>

        <div className="w-px h-5 bg-app-border mx-1" />

        {/* Highlight Dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              const next = !highlightOpen;
              closeAllDropdowns();
              setHighlightOpen(next);
            }}
            aria-pressed={!!(editor.isActive("highlight"))}
            className={toolBtn(!!(editor.isActive("highlight")))}
            title="Highlight Color"
          >
            <Highlighter size={ICON.bar} />
            <ChevronDown size={ICON.inline} />
          </button>

          {highlightOpen && (
            <div
              className={`${menuPanel} absolute top-full left-1/2 -translate-x-1/2 mt-2 p-1.5 flex gap-1.5 origin-top`}
            >
              {/* Unset Button */}
              <button
                onClick={() => {
                  editor.chain().focus().unsetHighlight().run();
                  closeAllDropdowns();
                }}
                className="w-6 h-6 rounded border border-app-border bg-app-tertiary flex items-center justify-center transition-[scale] duration-(--motion-ui) ease-(--ease-out) hover:scale-110 focus-visible:scale-110"
                title="Remove Highlight"
              >
                <div
                  className="w-0.5 h-full rotate-45 bg-danger"
                />
              </button>

              <div className="w-px h-6 bg-app-border mx-0.5" />

              {PASTEL_COLORS.map((swatch) => (
                <button
                  key={swatch.color}
                  onClick={() => {
                    editor
                      .chain()
                      .focus()
                      .setHighlight({ color: swatch.color })
                      .setColor("#000000") // Force black text
                      .run();
                    closeAllDropdowns();
                  }}
                  className="w-6 h-6 rounded-full border border-app-border transition-[scale] duration-(--motion-ui) ease-(--ease-out) hover:scale-110 focus-visible:scale-110"
                  style={{ backgroundColor: swatch.color }}
                  title={swatch.name}
                />
              ))}
            </div>
          )}
        </div>

        {/* Text Color Dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              const next = !textColorOpen;
              closeAllDropdowns();
              setTextColorOpen(next);
            }}
            aria-pressed={!!(editor.getAttributes("textStyle").color)}
            className={toolBtn(!!(editor.getAttributes("textStyle").color))}
            title="Text Color"
          >
            <Palette size={ICON.bar} />
            <ChevronDown size={ICON.inline} />
          </button>

          {textColorOpen && (
            <div
              className={`${menuPanel} absolute top-full left-1/2 -translate-x-1/2 mt-2 p-1.5 flex gap-1.5 origin-top`}
            >
              {/* Unset Button */}
              <button
                onClick={() => {
                  editor.chain().focus().unsetColor().run();
                  closeAllDropdowns();
                }}
                className="w-6 h-6 rounded border border-app-border bg-app-tertiary flex items-center justify-center transition-[scale] duration-(--motion-ui) ease-(--ease-out) hover:scale-110 focus-visible:scale-110"
                title="Default Color"
              >
                <span className="text-xs font-bold">A</span>
              </button>

              <div className="w-px h-6 bg-app-border mx-0.5" />

              {PASTEL_COLORS.map((swatch) => (
                <button
                  key={swatch.color}
                  onClick={() => {
                    editor.chain().focus().setColor(swatch.color).run();
                    closeAllDropdowns();
                  }}
                  className="w-6 h-6 rounded-full border border-app-border transition-[scale] duration-(--motion-ui) ease-(--ease-out) hover:scale-110 focus-visible:scale-110"
                  style={{ backgroundColor: swatch.color }}
                  title={swatch.name}
                />
              ))}

              <div className="w-px h-6 bg-app-border mx-0.5" />

              {/* Custom Color Input */}
              <div className="relative w-6 h-6 rounded-full overflow-hidden border border-app-border transition-[scale] duration-(--motion-ui) ease-(--ease-out) hover:scale-110 focus-visible:scale-110 bg-linear-to-br from-pink-400 via-purple-400 to-indigo-400">
                <input
                  type="color"
                  onInput={(e) => {
                    editor
                      .chain()
                      .focus()
                      .setColor((e.target as HTMLInputElement).value)
                      .run();
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  title="Custom Color"
                />
              </div>
            </div>
          )}
        </div>

        <div className="w-px h-5 bg-app-border mx-1" />

        {/* Text Formatting */}
        <button
          onClick={() => {
            closeAllDropdowns();
            editor?.chain().focus().toggleBold().run();
          }}
          aria-pressed={!!(editor?.isActive("bold"))}
          className={toolBtn(!!(editor?.isActive("bold")))}
          title="Bold"
        >
          <Bold size={ICON.bar} />
        </button>
        <button
          onClick={() => {
            closeAllDropdowns();
            editor?.chain().focus().toggleItalic().run();
          }}
          aria-pressed={!!(editor?.isActive("italic"))}
          className={toolBtn(!!(editor?.isActive("italic")))}
          title="Italic"
        >
          <Italic size={ICON.bar} />
        </button>
        <button
          onClick={() => {
            closeAllDropdowns();
            editor?.chain().focus().toggleStrike().run();
          }}
          aria-pressed={!!(editor?.isActive("strike"))}
          className={toolBtn(!!(editor?.isActive("strike")))}
          title="Strikethrough"
        >
          <Strikethrough size={ICON.bar} />
        </button>
        <button
          onClick={() => {
            closeAllDropdowns();
            editor?.chain().focus().toggleUnderline().run();
          }}
          aria-pressed={!!(editor?.isActive("underline"))}
          className={toolBtn(!!(editor?.isActive("underline")))}
          title="Underline"
        >
          <Underline size={ICON.bar} />
        </button>

        <div className="w-px h-5 bg-app-border mx-0.5" />

        {/* Hide Toolbar Button */}
        <button
          onClick={() => {
            closeAllDropdowns();
            setIsVisible(false);
          }}
          className={toolBtn()}
          title={`Hide Toolbar (${shortcut("Mod+Shift+T")})`}
        >
          <EyeOff size={ICON.bar} />
        </button>
      </div>
    </div>
  );
}

