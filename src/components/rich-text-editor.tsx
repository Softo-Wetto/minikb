"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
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
  BookMarked,
  Captions,
  ChevronDown,
  CircleCheck,
  CircleSlash,
  Code,
  Columns3,
  ExternalLink,
  Highlighter,
  Image as ImageIcon,
  Info,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  ListTodo,
  Maximize2,
  Minimize2,
  Minus,
  PanelTop,
  Quote,
  Redo2,
  RemoveFormatting,
  RotateCcw,
  Rows3,
  Search,
  ShieldAlert,
  SquareCode,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Table as TableIcon,
  TableCellsMerge,
  TableColumnsSplit,
  TableRowsSplit,
  Trash2,
  TriangleAlert,
  Underline as UnderlineIcon,
  Undo2,
  Unlink,
  Upload,
  Type,
} from "lucide-react";
import { placeEditorPopover } from "@/lib/editor-toolbar";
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

const HEADING_OPTIONS = [
  { label: "Paragraph", value: "paragraph", description: "Normal text" },
  { label: "H1", value: "1", description: "Page heading" },
  { label: "H2", value: "2", description: "Section heading" },
  { label: "H3", value: "3", description: "Subsection heading" },
  { label: "H4", value: "4", description: "Small heading" },
  { label: "H5", value: "5", description: "Tiny heading" },
] as const;

const ALIGN_OPTIONS = [
  { value: "left", label: "Align left", icon: AlignLeft },
  { value: "center", label: "Align center", icon: AlignCenter },
  { value: "right", label: "Align right", icon: AlignRight },
  { value: "justify", label: "Justify", icon: AlignJustify },
] as const;

type HeadingValue = (typeof HEADING_OPTIONS)[number]["value"];
type AlignValue = (typeof ALIGN_OPTIONS)[number]["value"];
/** Each value needs a matching `.kb-callout-<type>` rule in globals.css. */
type CalloutType = "info" | "success" | "warning" | "danger";

type ColorOption = {
  label: string;
  value: string;
};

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

function ToolbarButton({
  onClick,
  active,
  disabled,
  title,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      // Keep the editor selection intact when the toolbar is clicked.
      onMouseDown={(event) => event.preventDefault()}
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className="kb-toolbar-button"
    >
      {children}
    </button>
  );
}

function ToolbarGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="kb-toolbar-group">
      {children}
    </div>
  );
}

function MenuItem({
  onClick,
  active,
  disabled,
  children,
  hint,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
  hint?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseDown={(event) => event.preventDefault()}
      disabled={disabled}
      aria-pressed={active}
      className={`flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-35 ${
        active ? "text-accent-fg" : "text-fg"
      }`}
    >
      <span className="flex items-center gap-2">{children}</span>
      {hint ? <span className="text-[13px] text-fg-3">{hint}</span> : null}
    </button>
  );
}

/**
 * Dropdown panel rendered into a portal.
 *
 * The toolbar is a sticky, horizontally constrained strip, so an absolutely
 * positioned panel gets clipped by its scroll/overflow context and looks like
 * "nothing opens". Portalling to <body> with fixed coordinates avoids that
 * entirely, and gives us outside-click/Escape handling in one place.
 */
function Popover({
  title,
  trigger,
  active,
  disabled,
  triggerClassName,
  panelClassName = "w-56",
  children,
}: {
  title: string;
  trigger: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  triggerClassName?: string;
  panelClassName?: string;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<ReturnType<typeof placeEditorPopover> | null>(null);
  const panelId = useId();
  const focusOnOpen = useRef(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const place = useCallback(() => {
    const anchor = triggerRef.current;
    const panel = panelRef.current;
    if (!anchor || !panel) return;

    const rect = anchor.getBoundingClientRect();
    setCoords(placeEditorPopover(
      rect,
      { width: panel.offsetWidth, height: Math.max(panel.offsetHeight, panel.scrollHeight) },
      { width: window.innerWidth, height: window.innerHeight },
    ));
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
  }, [open, place]);

  useLayoutEffect(() => {
    if (open && coords && focusOnOpen.current) {
      panelRef.current?.querySelector<HTMLElement>(
        'input:not([type="color"]), button:not(:disabled), a[href]',
      )?.focus({ preventScroll: true });
      focusOnOpen.current = false;
    }
  }, [open, coords]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as globalThis.Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
    };
    const reposition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (rect && (rect.bottom < 0 || rect.top > window.innerHeight)) {
        setOpen(false);
      } else {
        place();
      }
    };

    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);

    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open, place]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        title={title}
        aria-label={title}
        aria-haspopup="dialog"
        aria-controls={open ? panelId : undefined}
        aria-expanded={open}
        disabled={disabled}
        onMouseDown={(event) => event.preventDefault()}
        onBlur={(event) => {
          const next = event.relatedTarget as globalThis.Node | null;
          if (next && !panelRef.current?.contains(next)) setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown") return;
          event.preventDefault();
          focusOnOpen.current = true;
          if (open) {
            place();
          } else {
            setCoords(null);
            setOpen(true);
          }
        }}
        onClick={(event) => {
          // Drop stale coordinates so a reopened panel is never painted at its
          // previous position before the layout effect re-measures it.
          setCoords(null);
          focusOnOpen.current = event.detail === 0;
          setOpen((value) => !value);
        }}
        data-active={active ? "true" : undefined}
        className={`kb-toolbar-button ${trigger ? "" : "kb-toolbar-chevron"} ${triggerClassName || ""}`}
      >
        {trigger}
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 opacity-60 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label={title}
            onBlur={(event) => {
              const next = event.relatedTarget as globalThis.Node | null;
              if (next && !event.currentTarget.contains(next) && !triggerRef.current?.contains(next)) {
                setOpen(false);
              }
            }}
            onKeyDown={(event) => {
              if ((event.target as HTMLElement).matches("input, textarea, select")) return;
              if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
              const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
                'button:not(:disabled), a[href]',
              ));
              if (!controls.length) return;
              event.preventDefault();
              const index = controls.indexOf(document.activeElement as HTMLElement);
              const next = event.key === "Home" ? 0
                : event.key === "End" ? controls.length - 1
                : (index + (event.key === "ArrowUp" ? -1 : 1) + controls.length) % controls.length;
              controls[next]?.focus({ preventScroll: true });
              controls[next]?.scrollIntoView({ block: "nearest", inline: "nearest" });
            }}
            style={{
              top: coords?.top ?? 0,
              left: coords?.left ?? 0,
              maxHeight: coords?.maxHeight,
              maxWidth: "calc(100vw - 16px)",
              visibility: coords ? "visible" : "hidden",
            }}
            className={`kb-editor-popover fixed z-[100] overflow-y-auto rounded-[0.625rem] border border-line-2 bg-surface-2 p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.45)] ${panelClassName}`}
          >
            {children(() => setOpen(false))}
          </div>,
          document.body
        )}
    </>
  );
}

function ColorPanel({
  colors,
  label,
  allowCustom,
  onClear,
  onSelect,
  onCustomSelect,
  swatchShape,
  close,
  selectedColor,
}: {
  colors: ColorOption[];
  label: string;
  allowCustom?: boolean;
  onClear: () => void;
  onSelect: (value: string) => void;
  onCustomSelect: (value: string) => void;
  swatchShape: string;
  close: () => void;
  selectedColor?: string | null;
}) {
  return (
    <div>
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          onClear();
          close();
        }}
        className="mb-1.5 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-fg-2 transition-colors hover:bg-surface-3 hover:text-fg"
      >
        <CircleSlash className="h-3.5 w-3.5" />
        Clear {label.toLowerCase()}
      </button>
      <div className="grid grid-cols-3 gap-1">
        {colors.map((color) => (
          <button
            key={color.value}
            type="button"
            title={color.label}
            aria-label={color.label}
            aria-pressed={selectedColor === color.value}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              onSelect(color.value);
              close();
            }}
            className={`flex items-center justify-center rounded-md border p-2 transition-colors hover:bg-surface-3 ${selectedColor === color.value ? "border-accent-fg bg-surface-3" : "border-transparent"}`}
          >
            <span
              className={`h-5 w-5 border border-white/15 ${swatchShape}`}
              style={{ backgroundColor: color.value }}
            />
          </button>
        ))}
      </div>
      {allowCustom && (
        <label className="mt-1.5 flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-[13px] text-fg-2 hover:bg-surface-3">
          Custom
          <input
            type="color"
            aria-label={`Custom ${label.toLowerCase()}`}
            value={selectedColor?.match(/^#[0-9a-f]{6}$/i) ? selectedColor : "#ffffff"}
            onChange={(event) => onCustomSelect(event.target.value)}
            className="h-6 w-10 cursor-pointer rounded border border-line-2 bg-transparent"
          />
        </label>
      )}
    </div>
  );
}

function LinkPanel({
  initialHref,
  onApply,
  onRemove,
  close,
}: {
  initialHref: string;
  onApply: (href: string) => void;
  onRemove: () => void;
  close: () => void;
}) {
  const [href, setHref] = useState(initialHref);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  function apply() {
    const trimmed = href.trim();
    if (!trimmed) {
      onRemove();
    } else {
      onApply(trimmed);
    }
    close();
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        value={href}
        onChange={(event) => setHref(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            apply();
          }
        }}
        placeholder="https://example.com"
        aria-label="Link URL"
        className="field field-sm"
      />
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={apply}
          className="btn btn-primary btn-sm flex-1"
        >
          Apply
        </button>
        {initialHref && (
          <>
            <a
              href={initialHref}
              target="_blank"
              rel="noreferrer"
              title="Open link in a new tab"
              aria-label="Open link in a new tab"
              className="btn btn-secondary btn-icon btn-sm"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              title="Remove link"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onRemove();
                close();
              }}
              aria-label="Remove link"
              className="btn btn-secondary btn-icon btn-sm hover:text-red-300"
            >
              <Unlink className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function ArticleLinkPanel({
  articles,
  onSelect,
  close,
}: {
  articles: Array<{ id: string; title: string }>;
  onSelect: (id: string) => void;
  close: () => void;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const term = query.trim().toLowerCase();
  const matches = term
    ? articles.filter((article) => article.title.toLowerCase().includes(term))
    : articles;

  return (
    <div className="space-y-2">
      <div className="flex h-[2.125rem] items-center gap-2 rounded-lg border border-line-2 bg-field px-2.5 focus-within:border-accent-fg">
        <Search className="h-3.5 w-3.5 shrink-0 text-fg-3" />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search articles"
          aria-label="Search articles"
          className="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-3"
        />
      </div>
      <div className="max-h-64 space-y-0.5 overflow-y-auto">
        {matches.length === 0 && (
          <p className="px-2 py-3 text-[13px] text-fg-3">No matching articles.</p>
        )}
        {matches.slice(0, 60).map((article) => (
          <button
            key={article.id}
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              onSelect(article.id);
              close();
            }}
            className="block w-full truncate rounded-md px-2.5 py-1.5 text-left text-sm text-fg transition-colors hover:bg-surface-3 focus-visible:bg-surface-3"
          >
            {article.title}
          </button>
        ))}
      </div>
    </div>
  );
}

function ImageUrlPanel({
  onInsertUrl,
  close,
}: {
  onInsertUrl: (url: string) => void;
  close: () => void;
}) {
  const [url, setUrl] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function insert() {
    if (!url.trim()) return;
    onInsertUrl(url.trim());
    close();
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        value={url}
        onChange={(event) => setUrl(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          insert();
        }}
        placeholder="https://example.com/diagram.png"
        aria-label="Image URL"
        className="field field-sm"
      />
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={insert}
        className="btn btn-primary btn-sm w-full"
      >
        Insert image
      </button>
      <p className="px-1 text-[13px] leading-snug text-fg-3">
        You can also paste or drag an image straight into the document.
      </p>
    </div>
  );
}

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
        <div className="h-[5.25rem] rounded-t-xl border-b border-line bg-surface" />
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
        <div className="kb-toolbar-row flex flex-wrap items-center gap-y-1 py-1.5">
          <ToolbarGroup label="History">
            <ToolbarButton
              title="Undo (Ctrl+Z)"
              disabled={!state.canUndo}
              onClick={() => safeEditor.chain().focus().undo().run()}
            >
              <Undo2 className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              title="Redo (Ctrl+Shift+Z)"
              disabled={!state.canRedo}
              onClick={() => safeEditor.chain().focus().redo().run()}
            >
              <Redo2 className="h-4 w-4" />
            </ToolbarButton>

          </ToolbarGroup>
          <ToolbarGroup label="Text style">

            <Popover
              title="Text style"
              active={state.heading !== "paragraph"}
              triggerClassName="kb-toolbar-select"
              trigger={<span>{activeHeadingLabel}</span>}
            >
              {(close) => (
                <>
                  {HEADING_OPTIONS.map((option) => (
                    <MenuItem
                      key={option.value}
                      active={state.heading === option.value}
                      hint={option.description}
                      onClick={() => {
                        setHeadingValue(option.value);
                        close();
                      }}
                    >
                      {option.label}
                    </MenuItem>
                  ))}
                </>
              )}
            </Popover>

          </ToolbarGroup>
          <ToolbarGroup label="Text formatting">

            <ToolbarButton
              title="Bold (Ctrl+B)"
              active={state.bold}
              onClick={() => safeEditor.chain().focus().toggleBold().run()}
            >
              <Bold className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              title="Italic (Ctrl+I)"
              active={state.italic}
              onClick={() => safeEditor.chain().focus().toggleItalic().run()}
            >
              <Italic className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              title="Underline (Ctrl+U)"
              active={state.underline}
              onClick={() => safeEditor.chain().focus().toggleUnderline().run()}
            >
              <UnderlineIcon className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              title="Strikethrough"
              active={state.strike}
              onClick={() => safeEditor.chain().focus().toggleStrike().run()}
            >
              <Strikethrough className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              title="Subscript"
              active={state.subscript}
              onClick={() => safeEditor.chain().focus().toggleSubscript().run()}
            >
              <SubscriptIcon className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              title="Superscript"
              active={state.superscript}
              onClick={() => safeEditor.chain().focus().toggleSuperscript().run()}
            >
              <SuperscriptIcon className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              title="Clear formatting"
              onClick={() => safeEditor.chain().focus().unsetAllMarks().run()}
            >
              <RemoveFormatting className="h-4 w-4" />
            </ToolbarButton>

          </ToolbarGroup>
          <ToolbarGroup label="Text and highlight colors">

            <Popover
              title="Text color"
              active={Boolean(state.textColor)}
              trigger={
                <span className="relative inline-flex">
                  <Type className="h-4 w-4" />
                  <span
                    aria-hidden
                    className="absolute -bottom-1 left-0 h-1 w-4 rounded-full"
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
              active={state.highlight}
              trigger={
                <span className="relative inline-flex">
                  <Highlighter className="h-4 w-4" />
                  <span aria-hidden className="absolute -bottom-1 left-0 h-1 w-4 rounded-full" style={{ backgroundColor: state.highlightColor || "#fde68a" }} />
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

          </ToolbarGroup>
          <ToolbarGroup label="Lists">

            <ToolbarButton
              title="Bullet list"
              active={state.bulletList}
              onClick={() => safeEditor.chain().focus().toggleBulletList().run()}
            >
              <List className="h-4 w-4" />
            </ToolbarButton>

            <Popover title="Bullet style" active={state.bulletList} trigger={null} panelClassName="w-44">
              {(close) => (
                <>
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
                </>
              )}
            </Popover>

            <ToolbarButton
              title="Numbered list"
              active={state.orderedList}
              onClick={() => safeEditor.chain().focus().toggleOrderedList().run()}
            >
              <ListOrdered className="h-4 w-4" />
            </ToolbarButton>

            <Popover
              title="Numbering style"
              active={state.orderedList}
              trigger={null}
              panelClassName="w-44"
            >
              {(close) => (
                <>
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
                </>
              )}
            </Popover>

            <ToolbarButton
              title="Task list"
              active={state.taskList}
              onClick={() => safeEditor.chain().focus().toggleTaskList().run()}
            >
              <ListTodo className="h-4 w-4" />
            </ToolbarButton>

          </ToolbarGroup>
          <ToolbarGroup label="Text alignment">
            <Popover
              title="Text alignment"
              active={state.align !== "left"}
              trigger={<ActiveAlignIcon className="h-4 w-4" />}
              panelClassName="w-44"
            >
              {(close) => (
                <>
                  {ALIGN_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    return (
                      <MenuItem
                        key={option.value}
                        active={state.align === option.value}
                        onClick={() => {
                          safeEditor.chain().focus().setTextAlign(option.value).run();
                          close();
                        }}
                      >
                        <Icon className="h-4 w-4" />
                        {option.label}
                      </MenuItem>
                    );
                  })}
                </>
              )}
            </Popover>
          </ToolbarGroup>
          <ToolbarGroup label="Links">

            <Popover
              title="Link"
              active={state.link}
              trigger={<LinkIcon className="h-4 w-4" />}
              panelClassName="w-72"
            >
              {(close) => (
                <LinkPanel
                  initialHref={state.linkHref}
                  onApply={applyLink}
                  onRemove={removeLink}
                  close={close}
                />
              )}
            </Popover>

            {articleOptions.length > 0 && (
              <Popover
                title="Link KB article"
                trigger={<BookMarked className="h-4 w-4" />}
                panelClassName="w-72"
              >
                {(close) => (
                  <ArticleLinkPanel
                    articles={articleOptions}
                    onSelect={insertArticleLink}
                    close={close}
                  />
                )}
              </Popover>
            )}

          </ToolbarGroup>
          <ToolbarGroup label="Images">
            <ToolbarButton
              title="Upload image from computer"
              onClick={() => imageInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
            </ToolbarButton>

            <Popover
              title="Image from URL"
              trigger={<ImageIcon className="h-4 w-4" />}
              panelClassName="w-72"
            >
              {(close) => <ImageUrlPanel onInsertUrl={addImageUrl} close={close} />}
            </Popover>

          </ToolbarGroup>
          <ToolbarGroup label="Table">

            <ToolbarButton
              title="Insert Table"
              onClick={() =>
                safeEditor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
              }
            >
              <TableIcon className="h-4 w-4" />
            </ToolbarButton>

          </ToolbarGroup>
          <ToolbarGroup label="Document blocks">
            <ToolbarButton
              title="Blockquote"
              active={state.blockquote}
              onClick={() => safeEditor.chain().focus().toggleBlockquote().run()}
            >
              <Quote className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              title="Inline code"
              active={state.code}
              onClick={() => safeEditor.chain().focus().toggleCode().run()}
            >
              <Code className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              title="Code block"
              active={state.codeBlock}
              onClick={() => safeEditor.chain().focus().toggleCodeBlock().run()}
            >
              <SquareCode className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              title="Horizontal rule"
              onClick={() => safeEditor.chain().focus().setHorizontalRule().run()}
            >
              <Minus className="h-4 w-4" />
            </ToolbarButton>
          </ToolbarGroup>
          <ToolbarGroup label="Callouts">
            <ToolbarButton
              title="Info callout"
              active={state.calloutType === "info"}
              onClick={() => safeEditor.chain().focus().toggleCallout({ type: "info" }).run()}
            >
              <Info className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              title="Success callout"
              active={state.calloutType === "success"}
              onClick={() => safeEditor.chain().focus().toggleCallout({ type: "success" }).run()}
            >
              <CircleCheck className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              title="Warning callout"
              active={state.calloutType === "warning"}
              onClick={() => safeEditor.chain().focus().toggleCallout({ type: "warning" }).run()}
            >
              <TriangleAlert className="h-4 w-4" />
            </ToolbarButton>

            <ToolbarButton
              title="Danger callout"
              active={state.calloutType === "danger"}
              onClick={() => safeEditor.chain().focus().toggleCallout({ type: "danger" }).run()}
            >
              <ShieldAlert className="h-4 w-4" />
            </ToolbarButton>
          </ToolbarGroup>
          <div className="ml-auto px-1.5">
            <ToolbarButton
              title={focusMode ? "Exit focus mode" : "Focus writing"}
              active={focusMode}
              onClick={() => setFocusMode((current) => !current)}
            >
              {focusMode ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </ToolbarButton>
          </div>
        </div>

        {state.inTable && (
        <div className="kb-toolbar-row flex flex-wrap items-center gap-0.5 border-t border-line bg-surface-2/60 px-2 py-1.5" role="group" aria-label="Table editing">
          <span className="mr-1 px-1.5 text-[13px] font-medium text-fg-3">Table</span>
          <ToolbarButton
            title="Add table row"
            disabled={!state.inTable}
            onClick={() => safeEditor.chain().focus().addRowAfter().run()}
          >
            <TableRowsSplit className="h-4 w-4" />
          </ToolbarButton>

          <ToolbarButton
            title="Add table column"
            disabled={!state.inTable}
            onClick={() => safeEditor.chain().focus().addColumnAfter().run()}
          >
            <TableColumnsSplit className="h-4 w-4" />
          </ToolbarButton>

          <ToolbarButton
            title="Toggle table header row"
            disabled={!state.inTable}
            onClick={() => safeEditor.chain().focus().toggleHeaderRow().run()}
          >
            <PanelTop className="h-4 w-4" />
          </ToolbarButton>

          <ToolbarButton
            title="Merge or split table cells"
            disabled={!state.inTable}
            onClick={() => safeEditor.chain().focus().mergeOrSplit().run()}
          >
            <TableCellsMerge className="h-4 w-4" />
          </ToolbarButton>

          <ToolbarButton
            title="Delete table row"
            disabled={!state.inTable}
            onClick={() => safeEditor.chain().focus().deleteRow().run()}
          >
            <Rows3 className="h-4 w-4" />
          </ToolbarButton>

          <ToolbarButton
            title="Delete table column"
            disabled={!state.inTable}
            onClick={() => safeEditor.chain().focus().deleteColumn().run()}
          >
            <Columns3 className="h-4 w-4" />
          </ToolbarButton>

          <ToolbarButton
            title="Delete table"
            disabled={!state.inTable}
            onClick={() => safeEditor.chain().focus().deleteTable().run()}
          >
            <Trash2 className="h-4 w-4" />
          </ToolbarButton>

        </div>
        )}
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
