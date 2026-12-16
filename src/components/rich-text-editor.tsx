"use client";

import { useEffect, useRef, useState } from "react";
import {
  EditorContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  useEditor,
  useEditorState,
  type Editor,
  type NodeViewProps,
} from "@tiptap/react";
import { mergeAttributes, Node } from "@tiptap/core";
import { Selection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { BulletList, OrderedList } from "@tiptap/extension-list";
import TextAlign from "@tiptap/extension-text-align";
import Underline from "@tiptap/extension-underline";
import Highlight from "@tiptap/extension-highlight";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Captions,
  Code,
  Highlighter,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  ListTodo,
  Maximize2,
  Minimize2,
  Plus,
  Redo2,
  RemoveFormatting,
  RotateCcw,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Table as TableIcon,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
  Type,
} from "lucide-react";
import {
  ColorPanel,
  InsertButtons,
  InsertPanel,
  LinkPanel,
  MenuDivider,
  MenuItem,
  Popover,
  TablePanel,
  ToolbarButton,
  ToolbarRow,
  type ToolGroup,
} from "@/components/editor-toolbar-parts";
import { promptDialog } from "@/components/feedback";

type Props = {
  value: string;
  onChange: (html: string) => void;
  articleOptions?: Array<{ id: string; title: string }>;
};

const TEXT_COLORS = [
  { label: "White", value: "#ffffff" },
  { label: "Slate", value: "#cbd5e1" },
  { label: "Orange", value: "#fb923c" },
  { label: "Amber", value: "#facc15" },
  { label: "Green", value: "#4ade80" },
  { label: "Blue", value: "#60a5fa" },
  { label: "Purple", value: "#c084fc" },
  { label: "Pink", value: "#f472b6" },
  { label: "Red", value: "#f87171" },
];

const HIGHLIGHT_COLORS = [
  { label: "Yellow", value: "#fde68a" },
  { label: "Orange", value: "#fed7aa" },
  { label: "Green", value: "#bbf7d0" },
  { label: "Blue", value: "#bfdbfe" },
  { label: "Purple", value: "#ddd6fe" },
  { label: "Pink", value: "#fbcfe8" },
];

const ORDERED_LIST_STYLES = [
  { label: "1, 2, 3", value: "decimal" },
  { label: "A, B, C", value: "upper-alpha" },
  { label: "a, b, c", value: "lower-alpha" },
  { label: "I, II, III", value: "upper-roman" },
  { label: "i, ii, iii", value: "lower-roman" },
];

const BULLET_LIST_STYLES = [
  { label: "Disc", value: "disc" },
  { label: "Circle", value: "circle" },
  { label: "Square", value: "square" },
];

/** Each option is drawn at roughly the size it gives the text. */
const HEADING_OPTIONS = [
  { label: "Paragraph", value: "paragraph", preview: "text-[0.9375rem]" },
  { label: "Heading 1", value: "1", preview: "text-[1.375rem] font-semibold leading-tight" },
  { label: "Heading 2", value: "2", preview: "text-[1.1875rem] font-semibold leading-tight" },
  { label: "Heading 3", value: "3", preview: "text-[1.0625rem] font-semibold leading-tight" },
  { label: "Heading 4", value: "4", preview: "text-[0.9375rem] font-semibold leading-tight" },
  { label: "Heading 5", value: "5", preview: "text-sm font-semibold leading-tight text-fg-2" },
] as const;

const ALIGN_OPTIONS = [
  { value: "left", label: "Align left", icon: AlignLeft, shortcut: "Ctrl+Shift+L" },
  { value: "center", label: "Align center", icon: AlignCenter, shortcut: "Ctrl+Shift+E" },
  { value: "right", label: "Align right", icon: AlignRight, shortcut: "Ctrl+Shift+R" },
  { value: "justify", label: "Justify", icon: AlignJustify, shortcut: "Ctrl+Shift+J" },
] as const;

type HeadingValue = (typeof HEADING_OPTIONS)[number]["value"];
type AlignValue = (typeof ALIGN_OPTIONS)[number]["value"];
/** Each value needs a matching `.kb-callout-<type>` rule in globals.css. */
type CalloutType = "info" | "success" | "warning" | "danger";

type ImageAlign = "left" | "center" | "right";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    callout: {
      /** Wrap the current block in a callout. */
      setCallout: (attributes?: { type?: CalloutType }) => ReturnType;
      /** Wrap, switch type, or unwrap depending on the current selection. */
      toggleCallout: (attributes?: { type?: CalloutType }) => ReturnType;
      /** Unwrap the callout around the current selection. */
      unsetCallout: () => ReturnType;
    };
  }
}

function normalizeImageAlign(value: unknown): ImageAlign {
  return value === "left" || value === "right" || value === "center"
    ? value
    : "center";
}

function ResizableImageView({
  editor,
  getPos,
  node,
  selected,
  updateAttributes,
}: NodeViewProps) {
  const wrapperRef = useRef<HTMLElement | null>(null);
  const [resizing, setResizing] = useState(false);
  const attrs = node.attrs as {
    src: string;
    alt?: string | null;
    title?: string | null;
    width?: string | null;
    align?: ImageAlign | null;
  };
  const align = normalizeImageAlign(attrs.align);
  const width = attrs.width || null;
  const numericWidth = width?.match(/^(\d+(?:\.\d+)?)%$/)?.[1] || null;
  const sliderValue = numericWidth ? Number(numericWidth) : width === "100%" ? 100 : 50;

  function selectNode() {
    const pos = typeof getPos === "function" ? getPos() : null;
    if (typeof pos === "number") {
      editor.commands.setNodeSelection(pos);
    }
  }

  function startResize(event: React.PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    selectNode();

    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const startX = event.clientX;
    const startWidth = wrapper.getBoundingClientRect().width;
    const editorWidth = wrapper.closest(".tiptap")?.getBoundingClientRect().width || startWidth;

    setResizing(true);
    event.currentTarget.setPointerCapture(event.pointerId);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      moveEvent.preventDefault();
      const delta = moveEvent.clientX - startX;
      // Store a percentage so images stay responsive and the slider stays in sync.
      const percent = ((startWidth + delta) / editorWidth) * 100;
      updateAttributes({ width: `${Math.round(Math.max(15, Math.min(100, percent)))}%` });
    };

    const stopResize = () => {
      setResizing(false);
      document.body.classList.remove("kb-image-resizing");
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopResize);
      window.removeEventListener("pointercancel", stopResize);
    };

    document.body.classList.add("kb-image-resizing");
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopResize);
    window.addEventListener("pointercancel", stopResize);
  }

  return (
    <NodeViewWrapper
      as="figure"
      ref={wrapperRef}
      data-resizable-image
      data-align={align}
      data-sized={width ? "true" : "false"}
      className={`kb-editor-image ${selected || resizing ? "is-selected" : ""}`}
      style={width ? { width } : undefined}
      contentEditable={false}
      onClick={(event: React.MouseEvent<HTMLElement>) => {
        event.stopPropagation();
        selectNode();
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={attrs.src}
        alt={attrs.alt || ""}
        title={attrs.title || ""}
        draggable="false"
      />

      {(selected || resizing) && (
        <>
          <div className="kb-editor-image-toolbar" data-image-control>
            <button
              type="button"
              title="Align left"
              className={align === "left" ? "is-active" : ""}
              onClick={() => updateAttributes({ align: "left" })}
            >
              <AlignLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Align center"
              className={align === "center" ? "is-active" : ""}
              onClick={() => updateAttributes({ align: "center" })}
            >
              <AlignCenter className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Align right"
              className={align === "right" ? "is-active" : ""}
              onClick={() => updateAttributes({ align: "right" })}
            >
              <AlignRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Natural size"
              onClick={() => updateAttributes({ width: null })}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Full width"
              onClick={() => updateAttributes({ width: "100%" })}
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button type="button" title="Small image" onClick={() => updateAttributes({ width: "35%" })}>
              S
            </button>
            <button type="button" title="Medium image" onClick={() => updateAttributes({ width: "60%" })}>
              M
            </button>
            <button type="button" title="Large image" onClick={() => updateAttributes({ width: "80%" })}>
              L
            </button>
            <label className="kb-editor-image-slider" title="Image width">
              <span>{Math.round(sliderValue)}%</span>
              <input
                type="range"
                min="20"
                max="100"
                value={sliderValue}
                onChange={(event) => updateAttributes({ width: `${event.target.value}%` })}
              />
            </label>
            <button
              type="button"
              title="Alt text"
              onClick={async () => {
                const alt = await promptDialog({
                  title: "Image description",
                  description: "Read out by screen readers and shown if the image can't load.",
                  label: "Alt text",
                  initialValue: attrs.alt || "",
                  placeholder: "e.g. Router admin page with Wi-Fi settings open",
                });
                if (alt !== null) updateAttributes({ alt: alt.trim() });
              }}
            >
              <Captions className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Delete image"
              onClick={() => editor.chain().focus().deleteSelection().run()}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <div
            data-image-control
            title="Resize image"
            className="kb-editor-image-resize"
            onPointerDown={startResize}
          />
        </>
      )}
    </NodeViewWrapper>
  );
}

const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element) =>
          element.style.width || element.getAttribute("width") || null,
        renderHTML: (attributes) =>
          attributes.width ? { width: attributes.width } : {},
      },
      align: {
        default: "center",
        parseHTML: (element) => element.getAttribute("data-align") || "center",
        renderHTML: (attributes) => ({
          "data-align": normalizeImageAlign(attributes.align),
        }),
      },
    };
  },

  renderHTML({ HTMLAttributes }) {
    // `width`/`style` are rebuilt below so the serialized markup never ends up
    // with a duplicated (and for percentages, invalid) width attribute.
    const { width, style, ...rest } = HTMLAttributes as Record<string, string>;
    const resolvedWidth = width || style?.match(/width:\s*([^;]+)/)?.[1] || null;

    return [
      "img",
      mergeAttributes(rest, {
        "data-align": normalizeImageAlign(rest["data-align"]),
        style: resolvedWidth
          ? `width: ${resolvedWidth}; max-width: 100%; height: auto;`
          : "max-width: 100%; height: auto;",
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageView, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement | null;
        return !!target?.closest("[data-image-control]");
      },
    });
  },
});

const StyledOrderedList = OrderedList.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      listStyle: {
        default: "decimal",
        parseHTML: (element) =>
          element.getAttribute("data-list-style") ||
          element.style.listStyleType ||
          "decimal",
        renderHTML: (attributes) => ({
          "data-list-style": attributes.listStyle || "decimal",
          style: `list-style-type: ${attributes.listStyle || "decimal"};`,
        }),
      },
    };
  },
});

const StyledBulletList = BulletList.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      listStyle: {
        default: "disc",
        parseHTML: (element) =>
          element.getAttribute("data-list-style") ||
          element.style.listStyleType ||
          "disc",
        renderHTML: (attributes) => ({
          "data-list-style": attributes.listStyle || "disc",
          style: `list-style-type: ${attributes.listStyle || "disc"};`,
        }),
      },
    };
  },
});

const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      type: {
        default: "info",
        parseHTML: (element) => element.getAttribute("data-callout-type") || "info",
        renderHTML: (attributes) => ({
          "data-callout-type": attributes.type || "info",
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="callout"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const type = HTMLAttributes["data-callout-type"] || "info";
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "callout",
        class: `kb-callout kb-callout-${type}`,
      }),
      0,
    ];
  },

  addCommands() {
    return {
      setCallout:
        (attributes) =>
        ({ commands }) =>
          commands.wrapIn(this.name, attributes),

      unsetCallout:
        () =>
        ({ commands }) =>
          commands.lift(this.name),

      toggleCallout:
        (attributes) =>
        ({ commands, editor }) => {
          if (!editor.isActive(this.name)) {
            return commands.wrapIn(this.name, attributes);
          }
          if (attributes?.type && editor.getAttributes(this.name).type !== attributes.type) {
            return commands.updateAttributes(this.name, attributes);
          }
          return commands.lift(this.name);
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      "Mod-Alt-c": () => this.editor.commands.toggleCallout({ type: "info" }),
      // Escape a callout without having to reach for the mouse.
      "Mod-Enter": () => {
        const { $from } = this.editor.state.selection;
        for (let depth = $from.depth; depth > 0; depth -= 1) {
          if ($from.node(depth).type.name === this.name) {
            const after = $from.after(depth);
            return this.editor
              .chain()
              .insertContentAt(after, { type: "paragraph" })
              .setTextSelection(after + 1)
              .focus()
              .run();
          }
        }
        return false;
      },
    };
  },
});

/** Everything the toolbar needs to render, derived from the editor's state. */
function readToolbarState(editor: Editor) {
  const heading: HeadingValue =
    (([1, 2, 3, 4, 5] as const)
      .find((level) => editor.isActive("heading", { level }))
      ?.toString() as HeadingValue | undefined) ?? "paragraph";

  const align: AlignValue =
    ALIGN_OPTIONS.find((option) => editor.isActive({ textAlign: option.value }))?.value || "left";

  return {
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
    heading,
    align,
    bold: editor.isActive("bold"),
    italic: editor.isActive("italic"),
    underline: editor.isActive("underline"),
    strike: editor.isActive("strike"),
    code: editor.isActive("code"),
    codeBlock: editor.isActive("codeBlock"),
    subscript: editor.isActive("subscript"),
    superscript: editor.isActive("superscript"),
    bulletList: editor.isActive("bulletList"),
    orderedList: editor.isActive("orderedList"),
    taskList: editor.isActive("taskList"),
    blockquote: editor.isActive("blockquote"),
    bulletStyle: (editor.getAttributes("bulletList").listStyle as string) || "disc",
    orderedStyle: (editor.getAttributes("orderedList").listStyle as string) || "decimal",
    link: editor.isActive("link"),
    linkHref: (editor.getAttributes("link").href as string) || "",
    textColor: (editor.getAttributes("textStyle").color as string) || null,
    highlight: editor.isActive("highlight"),
    highlightColor: (editor.getAttributes("highlight").color as string) || null,
    calloutType: editor.isActive("callout")
      ? (editor.getAttributes("callout").type as string) || "info"
      : null,
    inTable: editor.isActive("table"),
    words: editor.storage.characterCount?.words() ?? 0,
    characters: editor.storage.characterCount?.characters() ?? 0,
  };
}

export default function RichTextEditor({ value, onChange, articleOptions = [] }: Props) {
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const toolbarRef = useRef<HTMLDivElement | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3, 4, 5],
        },
        link: false,
        underline: false,
        bulletList: false,
        orderedList: false,
      }),
      StyledBulletList,
      StyledOrderedList,
      Underline,
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      Table.configure({
        resizable: true,
        allowTableNodeSelection: true,
      }),
      TableRow,
      TableHeader,
      TableCell,
      Callout,
      Highlight.configure({
        multicolor: true,
      }),
      Subscript,
      Superscript,
      TextStyle,
      Color,
      CharacterCount,
      Placeholder.configure({
        placeholder: "Start writing your documentation…",
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        defaultProtocol: "https",
      }),
      ResizableImage.configure({
        allowBase64: true,
      }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
    ],
    content: value || "<p></p>",
    editorProps: {
      attributes: {
        class: "tiptap min-h-[520px] w-full px-5 py-5 outline-none sm:px-8 sm:py-7",
      },
      handlePaste(view, event) {
        return insertImageFiles(view, Array.from(event.clipboardData?.files || []), event);
      },
      handleDrop(view, event) {
        const dragEvent = event as DragEvent;
        return insertImageFiles(
          view,
          Array.from(dragEvent.dataTransfer?.files || []),
          dragEvent,
          dragEvent
        );
      },
    },
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
  });

  const editorState = useEditorState({
    editor,
    selector: ({ editor }) => (editor ? readToolbarState(editor) : null),
  });

  useEffect(() => {
    if (!editor) return;
    // On small screens the app's top bar is sticky; the toolbar docks under it.
    // On large screens that bar is hidden and measures 0.
    const header = document.querySelector<HTMLElement>(".minikb-topbar");
    const measure = () => toolbarRef.current?.style.setProperty(
      "--kb-toolbar-top", `${header?.getBoundingClientRect().height ?? 0}px`,
    );
    measure();
    if (!header) return;
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    if (value !== current) {
      editor.commands.setContent(value || "<p></p>", { emitUpdate: false });
    }
  }, [editor, value]);

  if (!editor) {
    return (
      <div className="kb-rich-editor rounded-xl border border-line" role="status">
        <div className="h-[2.8125rem] rounded-t-xl border-b border-line bg-surface" />
        <p className="min-h-[520px] px-5 py-5 text-fg-3 sm:px-8 sm:py-7">Loading editor…</p>
      </div>
    );
  }

  // useEditorState caches the snapshot it took when `editor` was still null and
  // only refreshes it on the editor's first `transaction` event. Rendering must
  // never wait on that: EditorContent has to mount before any transaction can
  // fire, so gating on it would deadlock. Read straight from the editor until
  // the store catches up.
  const state = editorState ?? readToolbarState(editor);

  const safeEditor = editor;

  function applyLink(href: string) {
    safeEditor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  }

  function removeLink() {
    safeEditor.chain().focus().extendMarkRange("link").unsetLink().run();
  }

  function insertArticleLink(articleId: string) {
    const article = articleOptions.find((option) => option.id === articleId);
    if (!article) return;

    const href = `/articles/${article.id}`;

    // Turn an existing selection into the link instead of dropping the title on top of it.
    if (!safeEditor.state.selection.empty) {
      applyLink(href);
      return;
    }

    safeEditor
      .chain()
      .focus()
      .insertContent({
        type: "text",
        text: article.title,
        marks: [{ type: "link", attrs: { href } }],
      })
      .run();
  }

  function addImageUrl(url: string) {
    safeEditor
      .chain()
      .focus()
      .insertContent({
        type: "image",
        attrs: {
          src: url,
          align: "center",
        },
      })
      .run();
  }

  function addImageFile(file: File) {
    if (!file.type.startsWith("image/")) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      safeEditor
        .chain()
        .focus()
        .insertContent({
          type: "image",
          attrs: {
            src: reader.result,
            alt: file.name,
            title: file.name,
            align: "center",
            width: "60%",
          },
        })
        .run();
    };
    reader.readAsDataURL(file);
  }

  function setHeadingValue(value: HeadingValue) {
    if (value === "paragraph") {
      safeEditor.chain().focus().setParagraph().run();
      return;
    }

    const level = Number(value) as 1 | 2 | 3 | 4 | 5;

    if (safeEditor.isActive("heading", { level })) {
      safeEditor.chain().focus().setParagraph().run();
      return;
    }

    safeEditor.chain().focus().setHeading({ level }).run();
  }

  function setListStyle(kind: "bulletList" | "orderedList", style: string) {
    const chain = safeEditor.chain().focus();
    if (!safeEditor.isActive(kind)) {
      if (kind === "bulletList") chain.toggleBulletList();
      else chain.toggleOrderedList();
    }
    chain.updateAttributes(kind, { listStyle: style }).run();
  }

  const ActiveAlignIcon =
    ALIGN_OPTIONS.find((option) => option.value === state.align)?.icon || ALIGN_OPTIONS[0].icon;

  const activeHeadingLabel =
    HEADING_OPTIONS.find((option) => option.value === state.heading)?.label || "Paragraph";

  const moreFormatting = state.strike || state.subscript || state.superscript;
  const insideBlock = state.blockquote || state.codeBlock || Boolean(state.calloutType);

  const insertProps = {
    editor: safeEditor,
    blockquote: state.blockquote,
    codeBlock: state.codeBlock,
    calloutType: state.calloutType,
    onChooseImage: () => imageInputRef.current?.click(),
    onInsertImageUrl: addImageUrl,
  };

  const toolGroups: ToolGroup[] = [
    {
      id: "history",
      label: "Undo and redo",
      priority: 3,
      content: (
        <>
          <ToolbarButton
            title="Undo (Ctrl+Z)"
            disabled={!state.canUndo}
            onClick={() => safeEditor.chain().focus().undo().run()}
          >
            <Undo2 />
          </ToolbarButton>
          <ToolbarButton
            title="Redo (Ctrl+Shift+Z)"
            disabled={!state.canRedo}
            onClick={() => safeEditor.chain().focus().redo().run()}
          >
            <Redo2 />
          </ToolbarButton>
        </>
      ),
    },
    {
      id: "style",
      label: "Text style",
      priority: 6,
      active: state.heading !== "paragraph",
      content: (
        <Popover
          title="Text style"
          active={state.heading !== "paragraph"}
          triggerClassName="kb-toolbar-select"
          trigger={<span>{activeHeadingLabel}</span>}
          panelClassName="w-64"
        >
          {(close) => HEADING_OPTIONS.map((option) => (
            <MenuItem
              key={option.value}
              active={state.heading === option.value}
              hint={`Ctrl+Alt+${option.value === "paragraph" ? 0 : option.value}`}
              onClick={() => {
                setHeadingValue(option.value);
                close();
              }}
            >
              <span className={option.preview}>{option.label}</span>
            </MenuItem>
          ))}
        </Popover>
      ),
    },
    {
      id: "format",
      label: "Formatting",
      priority: 8,
      active: state.bold || state.italic || state.underline || state.code || moreFormatting,
      content: (
        <>
          <ToolbarButton
            title="Bold (Ctrl+B)"
            active={state.bold}
            onClick={() => safeEditor.chain().focus().toggleBold().run()}
          >
            <Bold />
          </ToolbarButton>
          <ToolbarButton
            title="Italic (Ctrl+I)"
            active={state.italic}
            onClick={() => safeEditor.chain().focus().toggleItalic().run()}
          >
            <Italic />
          </ToolbarButton>
          <ToolbarButton
            title="Underline (Ctrl+U)"
            active={state.underline}
            onClick={() => safeEditor.chain().focus().toggleUnderline().run()}
          >
            <UnderlineIcon />
          </ToolbarButton>
          <ToolbarButton
            title="Inline code (Ctrl+E)"
            active={state.code}
            onClick={() => safeEditor.chain().focus().toggleCode().run()}
          >
            <Code />
          </ToolbarButton>
          <Popover title="More formatting" active={moreFormatting} trigger={null} panelClassName="w-60">
            {(close) => (
              <>
                <MenuItem
                  active={state.strike}
                  hint="Ctrl+Shift+S"
                  onClick={() => {
                    safeEditor.chain().focus().toggleStrike().run();
                    close();
                  }}
                >
                  <Strikethrough className="h-4 w-4 text-fg-3" />
                  Strikethrough
                </MenuItem>
                <MenuItem
                  active={state.subscript}
                  hint="Ctrl+,"
                  onClick={() => {
                    safeEditor.chain().focus().toggleSubscript().run();
                    close();
                  }}
                >
                  <SubscriptIcon className="h-4 w-4 text-fg-3" />
                  Subscript
                </MenuItem>
                <MenuItem
                  active={state.superscript}
                  hint="Ctrl+."
                  onClick={() => {
                    safeEditor.chain().focus().toggleSuperscript().run();
                    close();
                  }}
                >
                  <SuperscriptIcon className="h-4 w-4 text-fg-3" />
                  Superscript
                </MenuItem>
                <MenuDivider />
                <MenuItem
                  onClick={() => {
                    safeEditor.chain().focus().unsetAllMarks().run();
                    close();
                  }}
                >
                  <RemoveFormatting className="h-4 w-4 text-fg-3" />
                  Clear formatting
                </MenuItem>
              </>
            )}
          </Popover>
        </>
      ),
    },
    {
      id: "color",
      label: "Color and highlight",
      priority: 2,
      active: Boolean(state.textColor) || state.highlight,
      content: (
        <>
          <Popover
            title="Text color"
            hideCaret
            active={Boolean(state.textColor)}
            trigger={
              <span className="relative inline-flex">
                <Type />
                <span
                  aria-hidden
                  className="absolute -bottom-1 left-0 h-[3px] w-4 rounded-full"
                  style={{ backgroundColor: state.textColor || "#a1a1aa" }}
                />
              </span>
            }
            panelClassName="w-52"
          >
            {(close) => (
              <ColorPanel
                colors={TEXT_COLORS}
                label="Text color"
                selectedColor={state.textColor}
                allowCustom
                swatchShape="rounded-full"
                close={close}
                onClear={() => safeEditor.chain().focus().unsetColor().run()}
                onSelect={(color) => safeEditor.chain().focus().setColor(color).run()}
                onCustomSelect={(color) => safeEditor.chain().setColor(color).run()}
              />
            )}
          </Popover>
          <Popover
            title="Highlight"
            hideCaret
            active={state.highlight}
            trigger={
              <span className="relative inline-flex">
                <Highlighter />
                <span
                  aria-hidden
                  className="absolute -bottom-1 left-0 h-[3px] w-4 rounded-full"
                  style={{ backgroundColor: state.highlightColor || "#fde68a" }}
                />
              </span>
            }
            panelClassName="w-52"
          >
            {(close) => (
              <ColorPanel
                colors={HIGHLIGHT_COLORS}
                label="Highlight"
                selectedColor={state.highlightColor}
                allowCustom
                swatchShape="rounded"
                close={close}
                onClear={() => safeEditor.chain().focus().unsetHighlight().run()}
                onSelect={(color) => safeEditor.chain().focus().setHighlight({ color }).run()}
                onCustomSelect={(color) => safeEditor.chain().setHighlight({ color }).run()}
              />
            )}
          </Popover>
        </>
      ),
    },
    {
      id: "lists",
      label: "Lists",
      priority: 5,
      active: state.bulletList || state.orderedList || state.taskList,
      content: (
        <>
          <ToolbarButton
            title="Bullet list (Ctrl+Shift+8)"
            active={state.bulletList}
            onClick={() => safeEditor.chain().focus().toggleBulletList().run()}
          >
            <List />
          </ToolbarButton>
          <ToolbarButton
            title="Numbered list (Ctrl+Shift+7)"
            active={state.orderedList}
            onClick={() => safeEditor.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered />
          </ToolbarButton>
          <ToolbarButton
            title="Task list (Ctrl+Shift+9)"
            active={state.taskList}
            onClick={() => safeEditor.chain().focus().toggleTaskList().run()}
          >
            <ListTodo />
          </ToolbarButton>
          <Popover title="Bullet and number styles" trigger={null} panelClassName="w-72">
            {(close) => (
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <p className="px-2.5 pb-1 pt-0.5 text-[13px] text-fg-3">Bullets</p>
                  {BULLET_LIST_STYLES.map((style) => (
                    <MenuItem
                      key={style.value}
                      active={state.bulletList && state.bulletStyle === style.value}
                      onClick={() => {
                        setListStyle("bulletList", style.value);
                        close();
                      }}
                    >
                      {style.label}
                    </MenuItem>
                  ))}
                </div>
                <div>
                  <p className="px-2.5 pb-1 pt-0.5 text-[13px] text-fg-3">Numbers</p>
                  {ORDERED_LIST_STYLES.map((style) => (
                    <MenuItem
                      key={style.value}
                      active={state.orderedList && state.orderedStyle === style.value}
                      onClick={() => {
                        setListStyle("orderedList", style.value);
                        close();
                      }}
                    >
                      {style.label}
                    </MenuItem>
                  ))}
                </div>
              </div>
            )}
          </Popover>
        </>
      ),
    },
    {
      id: "align",
      label: "Alignment",
      priority: 1,
      active: state.align !== "left",
      content: (
        <Popover
          title="Text alignment"
          hideCaret
          active={state.align !== "left"}
          trigger={<ActiveAlignIcon />}
          panelClassName="w-56"
        >
          {(close) => ALIGN_OPTIONS.map((option) => {
            const Icon = option.icon;
            return (
              <MenuItem
                key={option.value}
                active={state.align === option.value}
                hint={option.shortcut}
                onClick={() => {
                  safeEditor.chain().focus().setTextAlign(option.value).run();
                  close();
                }}
              >
                <Icon className="h-4 w-4 text-fg-3" />
                {option.label}
              </MenuItem>
            );
          })}
        </Popover>
      ),
    },
    {
      id: "link",
      label: "Link",
      priority: 7,
      active: state.link,
      content: (
        <Popover
          title="Link to a page or article"
          hideCaret
          active={state.link}
          trigger={<LinkIcon />}
          panelClassName="w-80"
        >
          {(close) => (
            <LinkPanel
              initialHref={state.linkHref}
              articles={articleOptions}
              onApply={applyLink}
              onSelectArticle={insertArticleLink}
              onRemove={removeLink}
              close={close}
            />
          )}
        </Popover>
      ),
    },
    {
      id: "insert",
      label: "Insert",
      priority: 9,
      active: insideBlock,
      content: (
        <Popover
          title="Insert an image, table, code block or callout"
          active={insideBlock}
          trigger={
            <>
              <Plus />
              <span className="kb-toolbar-label">Insert</span>
            </>
          }
          panelClassName="w-72"
        >
          {(close) => <InsertPanel {...insertProps} close={close} />}
        </Popover>
      ),
      wide: <InsertButtons {...insertProps} />,
    },
    // Only while the cursor is in a table, beside the menu the table came from.
    ...(state.inTable
      ? [{
          id: "table",
          label: "Table",
          priority: 10,
          content: (
            <Popover
              title="Change this table"
              triggerClassName="kb-toolbar-table animate-pop-in"
              trigger={
                <>
                  <TableIcon />
                  <span className="kb-toolbar-label">Table</span>
                </>
              }
              panelClassName="w-72"
            >
              {(close) => <TablePanel editor={safeEditor} close={close} />}
            </Popover>
          ),
        }]
      : []),
  ];

  return (
    <div className="kb-rich-editor min-w-0 rounded-xl border border-line" data-editor-focus={focusMode ? "true" : undefined}>
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) addImageFile(file);
          event.currentTarget.value = "";
        }}
      />

      <div
        data-editor-toolbar
        className="kb-editor-toolbar sticky top-16 z-30 rounded-t-xl border-b border-line bg-surface"
        ref={toolbarRef}
        style={{ top: "var(--kb-toolbar-top, 0px)" }}
        role="toolbar"
        aria-label="Article editing tools"
        onKeyDown={(event) => {
          if ((event.target as HTMLElement).closest(".kb-editor-popover")) return;
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
          const index = buttons.indexOf(event.target as HTMLButtonElement);
          if (index < 0) return;
          event.preventDefault();
          buttons[(index + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length]?.focus({ preventScroll: true });
        }}
      >
        <ToolbarRow
          groups={toolGroups}
          end={
            <ToolbarButton
              title={focusMode ? "Exit focus mode" : "Focus writing"}
              active={focusMode}
              onClick={() => setFocusMode((current) => !current)}
            >
              {focusMode ? <Minimize2 /> : <Maximize2 />}
            </ToolbarButton>
          }
        />
      </div>

      <div className="kb-editor-document">
        <EditorContent editor={safeEditor} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2 text-[13px] text-fg-3">
        <span>
          {state.words} {state.words === 1 ? "word" : "words"}
          {state.words > 0 && ` · ${Math.max(1, Math.round(state.words / 200))} min read`}
        </span>
        <span className="hidden sm:inline">Paste or drop images straight into the page</span>
      </div>
    </div>
  );
}

/**
 * Shared paste/drop handling: pull image files out of the event and insert them
 * inline as data URLs. Returns true when the event was handled.
 */
function insertImageFiles(
  view: EditorView,
  candidates: File[],
  event: Event,
  dropEvent?: DragEvent
): boolean {
  const files = candidates.filter((file) => file.type.startsWith("image/"));
  if (files.length === 0) return false;

  event.preventDefault();

  const dropPos = dropEvent
    ? view.posAtCoords({ left: dropEvent.clientX, top: dropEvent.clientY })?.pos ?? null
    : null;

  for (const file of files) {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;

      const imageNode = view.state.schema.nodes.image.create({
        src: reader.result,
        alt: file.name,
        title: file.name,
        align: "center",
        width: "60%",
      });

      const tr = view.state.tr;

      // Move the selection to the drop point first: replaceSelectionWith knows
      // how to fit a block node into whatever is there, while a raw insert at
      // an arbitrary coordinate can throw.
      if (dropPos !== null) {
        tr.setSelection(Selection.near(tr.doc.resolve(dropPos)));
      }

      view.dispatch(tr.replaceSelectionWith(imageNode).scrollIntoView());
    };
    reader.readAsDataURL(file);
  }

  return true;
}
