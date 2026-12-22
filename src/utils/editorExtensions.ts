import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import UnderlineExtension from "@tiptap/extension-underline";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Image from "@tiptap/extension-image";
import BulletList from "@tiptap/extension-bullet-list";
import OrderedList from "@tiptap/extension-ordered-list";
import ListItem from "@tiptap/extension-list-item";
import { Extension, NodeViewRenderer } from "@tiptap/core";
import Dropcursor from "@tiptap/extension-dropcursor";
import Highlight from "@tiptap/extension-highlight";
import { TextStyle } from "@tiptap/extension-text-style";
import FontFamily from "@tiptap/extension-font-family";
import Color from "@tiptap/extension-color";
import CodeBlock from "@tiptap/extension-code-block";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { canonicalLanguage, tokenize, type Token } from "./highlight";
import { fontSizeCss, parseFontSize } from "./fontSize";
import { FontSizeStep } from "./fontSizeStep";
import { FindInNote } from "./findPlugin";

export const CURRENT_LINE_CLASS = "raku-current-line";

// Marks the top-level block that holds the caret, so the line gutter can show which line it is on.
export const CurrentLine = Extension.create({
  name: "currentLine",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          decorations(state) {
            const { $from } = state.selection;
            // With a whole top-level node selected (a rule, an image) the caret sits between blocks
            const node = $from.depth < 1 ? $from.nodeAfter : $from.node(1);
            if (!node) return null;
            const from = $from.depth < 1 ? $from.pos : $from.before(1);
            return DecorationSet.create(state.doc, [
              Decoration.node(from, from + node.nodeSize, { class: CURRENT_LINE_CLASS }),
            ]);
          },
        },
      }),
    ];
  },
});

// Colours the text of code blocks (see highlight.ts). Nodes never change, so a block that was not edited keeps its tokens.
const tokensOf = new WeakMap<PMNode, Token[]>();

function highlightPlugin() {
  return new Plugin({
    props: {
      decorations(state) {
        const decorations: Decoration[] = [];
        state.doc.descendants((node, pos) => {
          if (node.type.name !== "codeBlock") return;
          let tokens = tokensOf.get(node);
          if (!tokens) {
            tokens = tokenize(node.textContent, canonicalLanguage(node.attrs.language));
            tokensOf.set(node, tokens);
          }
          for (const token of tokens) {
            decorations.push(Decoration.inline(pos + 1 + token.from, pos + 1 + token.to, { class: `tk-${token.type}` }));
          }
          return false;
        });
        return decorations.length ? DecorationSet.create(state.doc, decorations) : null;
      },
    },
  });
}

const createCodeBlock = (nodeView?: NodeViewRenderer) =>
  CodeBlock.extend({
    ...(nodeView ? { addNodeView: () => nodeView } : {}),
    addProseMirrorPlugins() {
      return [...(this.parent?.() ?? []), highlightPlugin()];
    },
  });

// Extension set shared by the app and the toolbar tests (no Tauri/React imports here).
// The node views (React) are passed in by the app.
export function createEditorExtensions(imageNodeView?: NodeViewRenderer, codeBlockNodeView?: NodeViewRenderer) {
  return [
    StarterKit.configure({
      bulletList: false,
      codeBlock: false,
      orderedList: false,
      listItem: false,
      dropcursor: false,
      underline: false,
      // A click puts the caret in a link so it can be edited; Ctrl+click opens it (see useEditorConfig)
      link: { openOnClick: false, defaultProtocol: "https" },
    }),
    ListItem,
    CurrentLine,
    FindInNote,
    createCodeBlock(codeBlockNodeView),
    Dropcursor.configure({
      color: "var(--color-accent)", // Dynamic accent color
      width: 2,
    }),
    Highlight.configure({
      multicolor: true,
    }),
    TextStyle.extend({
      addAttributes() {
        return {
          ...this.parent?.(),
          // Stored as "18px"; drawn so that it grows with the paper zoom like the rest of the note
          fontSize: {
            default: null,
            parseHTML: (element) => {
              const px = parseFontSize(element.style.fontSize?.replace(/['"]+/g, ""));
              return px === null ? null : `${px}px`;
            },
            renderHTML: (attributes) => {
              const px = parseFontSize(attributes.fontSize);
              return px === null ? {} : { style: `font-size: ${fontSizeCss(px)}` };
            },
          },
        };
      },
    }),
    FontFamily,
    Color,
    FontSizeStep,
    // Custom Behavior Extension
    Extension.create({
      name: "customBehavior",
      addKeyboardShortcuts() {
        return {
          "Mod-Enter": ({ editor }) => {
            const pos = editor.state.selection.$from.after();
            return editor
              .chain()
              .insertContentAt(pos, { type: "paragraph" })
              .focus(pos + 1)
              .run();
          },
          Enter: ({ editor }) => {
            // 1. Enter in Highlight Mode -> Split and Remove Highlight
            if (editor.isActive("highlight")) {
              return editor.chain().splitBlock().unsetHighlight().run();
            }

            // 2. Double Enter to Reset Color
            // If we are on an empty line (content size 0) and have a custom color
            const { empty, $anchor } = editor.state.selection;
            const isNodeEmpty = $anchor.parent.content.size === 0;
            const hasColor = editor.getAttributes("textStyle").color;

            if (empty && isNodeEmpty && hasColor) {
              return editor.chain().unsetColor().run();
            }

            return false; // Let other extensions handle Enter (like Lists)
          },
        };
      },
    }),
    BulletList.extend({
      addKeyboardShortcuts() {
        return {
          Backspace: () => {
            const { empty, $anchor } = this.editor.state.selection;
            const isAtStart = $anchor.pos === $anchor.start();
            if (!empty || !isAtStart) return false;
            if (this.editor.isActive("bulletList")) {
              const parent = $anchor.parent;
              if (parent.content.size === 0) {
                return this.editor
                  .chain()
                  .focus()
                  .liftListItem("listItem")
                  .run();
              }
            }
            return false;
          },
          Enter: ({ editor }) => editor.commands.splitListItem("listItem"),
        };
      },
    }),
    OrderedList.extend({
      addKeyboardShortcuts() {
        return {
          Backspace: () => {
            const { empty, $anchor } = this.editor.state.selection;
            const isAtStart = $anchor.pos === $anchor.start();
            if (!empty || !isAtStart) return false;
            if (this.editor.isActive("orderedList")) {
              const parent = $anchor.parent;
              if (parent.content.size === 0) {
                return this.editor
                  .chain()
                  .focus()
                  .liftListItem("listItem")
                  .run();
              }
            }
            return false;
          },
          Enter: ({ editor }) => editor.commands.splitListItem("listItem"),
        };
      },
    }),
    Placeholder.configure({
      placeholder: "Start writing...",
    }),
    UnderlineExtension,
    TaskList,
    TaskItem.extend({
      addInputRules() {
        return [];
      },
      addKeyboardShortcuts() {
        return {
          Backspace: () => {
            const { empty, $anchor } = this.editor.state.selection;
            const isAtStart = $anchor.pos === $anchor.start();

            if (!empty || !isAtStart) return false;

            if (this.editor.isActive("taskItem")) {
              const parent = $anchor.parent;
              // If the item (paragraph inside taskItem) is empty
              if (parent.content.size === 0) {
                return this.editor
                  .chain()
                  .focus()
                  .liftListItem("taskItem")
                  .run();
              }
            }
            return false;
          },
          Enter: ({ editor }) => {
            // Explicitly ensure Enter splits the list item
            return editor.commands.splitListItem("taskItem");
          },
        };
      },
    }).configure({
      nested: true,
    }),
    Image.extend({
      addAttributes() {
        return {
          ...this.parent?.(),
          width: {
            default: null,
          },
          height: {
            default: null,
          },
        };
      },
      ...(imageNodeView
        ? {
            addNodeView() {
              return imageNodeView;
            },
          }
        : {}),
    }),
  ];
}
