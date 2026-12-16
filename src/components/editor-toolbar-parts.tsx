"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@tiptap/react";
import {
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpToLine,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleSlash,
  ExternalLink,
  Image as ImageIcon,
  Info,
  Minus,
  MoreHorizontal,
  PanelTop,
  Quote,
  ShieldAlert,
  SquareCode,
  Table as TableIcon,
  TableCellsMerge,
  Trash2,
  TriangleAlert,
  Unlink,
  Upload,
} from "lucide-react";
import { groupsToHide, looksLikeAddress, placeEditorPopover } from "@/lib/editor-toolbar";

export type ColorOption = {
  label: string;
  value: string;
};

export type ToolGroup = {
  id: string;
  label: string;
  /** Groups with the lowest number move into the "More tools" menu first. */
  priority: number;
  /** Something in the group applies to the text under the cursor. */
  active?: boolean;
  content: React.ReactNode;
  /** A roomier version with everything as buttons, used whenever it fits. */
  wide?: React.ReactNode;
};

/** Each type needs a matching `.kb-callout-<type>` rule in globals.css. */
const CALLOUT_OPTIONS = [
  { type: "info", label: "Info", icon: Info, color: "text-sky-300" },
  { type: "success", label: "Success", icon: CircleCheck, color: "text-emerald-300" },
  { type: "warning", label: "Warning", icon: TriangleAlert, color: "text-amber-300" },
  { type: "danger", label: "Danger", icon: ShieldAlert, color: "text-red-300" },
] as const;

const TABLE_PICKER = { rows: 6, columns: 8 };

/** Room kept for the "More tools" button when some groups don't fit. */
const MORE_BUTTON_WIDTH = 40;

export function ToolbarButton({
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

export function MenuItem({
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
      <span className="flex min-w-0 items-center gap-2.5">{children}</span>
      {hint ? <span className="shrink-0 text-[13px] text-fg-3">{hint}</span> : null}
    </button>
  );
}

function MenuLabel({ children }: { children: React.ReactNode }) {
  return <p className="px-2.5 pb-1 pt-0.5 text-[13px] text-fg-3">{children}</p>;
}

export function MenuDivider() {
  return <div className="my-1.5 border-t border-line" />;
}

/**
 * One line of tools at any width.
 *
 * Wrapping onto a second line looked untidy, and a scrolling strip hides tools
 * without saying so. Instead the row measures its groups. With room to spare
 * every tool is a button; with less, the insert tools fold into their menu; and
 * only after that do groups move behind "More tools", still fully usable.
 */
export function ToolbarRow({ groups, end }: { groups: ToolGroup[]; end: React.ReactNode }) {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const widths = useRef(new Map<string, number>());
  const [isWide, setIsWide] = useState(true);
  const [hidden, setHidden] = useState<string[]>([]);
  // `groups` is rebuilt on every render; this only changes when one comes or goes.
  const layout = groups.map((group) => `${group.id}:${group.priority}:${group.wide ? "wide" : ""}`).join(" ");

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;

    const fit = () => {
      // Anything not in the row right now keeps the width it had when it was.
      for (const group of row.querySelectorAll<HTMLElement>("[data-tool-group]")) {
        widths.current.set(group.dataset.toolGroup!, group.offsetWidth);
      }
      const { paddingLeft, paddingRight } = getComputedStyle(row);
      const available = row.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight)
        - (endRef.current?.offsetWidth ?? 0);
      const sizesFor = (wide: boolean) => layout.split(" ").map((entry) => {
        const [id, priority, variant] = entry.split(":");
        const key = wide && variant ? `${id}-wide` : id;
        return { id, priority: Number(priority), width: widths.current.get(key) ?? 0 };
      });

      const wideFits = groupsToHide(sizesFor(true), available, 0).length === 0;
      const next = wideFits ? [] : groupsToHide(sizesFor(false), available, MORE_BUTTON_WIDTH);
      setIsWide(wideFits);
      setHidden((current) => (current.join() === next.join() ? current : next));
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(row);
    return () => observer.disconnect();
    // Switching version puts new buttons in the row, which need measuring too.
  }, [layout, isWide]);

  const tucked = groups.filter((group) => hidden.includes(group.id));

  return (
    <div ref={rowRef} className="kb-toolbar-row">
      {groups.filter((group) => !hidden.includes(group.id)).map((group) => (
        <div
          key={group.id}
          role="group"
          aria-label={group.label}
          data-tool-group={isWide && group.wide ? `${group.id}-wide` : group.id}
          className="kb-toolbar-group"
        >
          {isWide && group.wide ? group.wide : group.content}
        </div>
      ))}

      {tucked.length > 0 && (
        <Popover
          title="More tools"
          active={tucked.some((group) => group.active)}
          trigger={<MoreHorizontal />}
          hideCaret
          panelClassName="w-72"
        >
          {() => (
            <div className="space-y-1">
              {tucked.map((group) => (
                <div
                  key={group.id}
                  role="group"
                  aria-label={group.label}
                  className="flex items-center justify-between gap-2 pl-2.5"
                >
                  <span className="text-[13px] text-fg-3">{group.label}</span>
                  <div className="flex items-center gap-px">{group.content}</div>
                </div>
              ))}
            </div>
          )}
        </Popover>
      )}

      <div ref={endRef} className="ml-auto flex shrink-0 items-center pl-px">{end}</div>
    </div>
  );
}

/** How many popovers deep we are, so an outer one knows a click was in an inner one. */
const PopoverDepth = createContext(0);

function isInDeeperPopover(node: Element, depth: number) {
  const panel = node.closest<HTMLElement>("[data-popover-depth]");
  return Boolean(panel && Number(panel.dataset.popoverDepth) > depth);
}

/**
 * Dropdown panel rendered into a portal.
 *
 * The toolbar is a sticky, horizontally constrained strip, so an absolutely
 * positioned panel gets clipped by its scroll/overflow context and looks like
 * "nothing opens". Portalling to <body> with fixed coordinates avoids that
 * entirely, and gives us outside-click/Escape handling in one place.
 */
export function Popover({
  title,
  trigger,
  active,
  disabled,
  triggerClassName,
  panelClassName = "w-56",
  hideCaret,
  children,
}: {
  title: string;
  trigger: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  triggerClassName?: string;
  panelClassName?: string;
  hideCaret?: boolean;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<ReturnType<typeof placeEditorPopover> | null>(null);
  const depth = useContext(PopoverDepth) + 1;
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

    // The panel can change size while it's open: the insert menu swaps views.
    const observer = new ResizeObserver(place);
    if (panelRef.current) observer.observe(panelRef.current);
    return () => observer.disconnect();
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
      const target = event.target as Element | null;
      if (!target) return;
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      if (isInDeeperPopover(target, depth)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Escape closes one layer at a time, innermost first.
      if (document.querySelector(`[data-popover-depth="${depth + 1}"]`)) return;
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
  }, [open, place, depth]);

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
        {!hideCaret && (
          <ChevronDown className={`kb-toolbar-caret ${open ? "rotate-180" : ""}`} />
        )}
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label={title}
            data-popover-depth={depth}
            onBlur={(event) => {
              // React also passes up events from popovers opened inside this one.
              if (!event.currentTarget.contains(event.target)) return;
              const next = event.relatedTarget as Element | null;
              if (!next || event.currentTarget.contains(next) || triggerRef.current?.contains(next)) return;
              if (!isInDeeperPopover(next, depth)) setOpen(false);
            }}
            onKeyDown={(event) => {
              if (!event.currentTarget.contains(event.target as globalThis.Node)) return;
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
              // Not `visibility: hidden`: the panel's text box takes focus before it is
              // placed, and a hidden one would leave the typing going into the article.
              opacity: coords ? undefined : 0,
              pointerEvents: coords ? undefined : "none",
            }}
            className={`kb-editor-popover fixed z-[100] overflow-y-auto rounded-[0.625rem] border border-line-2 bg-surface-2 p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.45)] ${coords ? "animate-pop-in" : ""} ${panelClassName}`}
          >
            <PopoverDepth.Provider value={depth}>
              {children(() => setOpen(false))}
            </PopoverDepth.Provider>
          </div>,
          document.body
        )}
    </>
  );
}

export function ColorPanel({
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

/** One box for both kinds of link: paste an address, or type to find an article. */
export function LinkPanel({
  initialHref,
  articles,
  onApply,
  onSelectArticle,
  onRemove,
  close,
}: {
  initialHref: string;
  articles: Array<{ id: string; title: string }>;
  onApply: (href: string) => void;
  onSelectArticle: (id: string) => void;
  onRemove: () => void;
  close: () => void;
}) {
  const [href, setHref] = useState(initialHref);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const typed = href.trim();
  // The link's own address isn't a search, so every article is listed until it changes.
  const term = typed === initialHref ? "" : typed.toLowerCase();
  const isAddress = Boolean(term) && looksLikeAddress(typed);
  const matches = isAddress
    ? []
    : articles.filter((article) => article.title.toLowerCase().includes(term));

  function apply() {
    if (!typed) {
      onRemove();
    } else if (term && !isAddress && matches.length > 0) {
      onSelectArticle(matches[0].id);
    } else {
      onApply(typed);
    }
    close();
  }

  return (
    <div>
      <div className="flex items-center gap-1.5">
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
          placeholder={articles.length > 0 ? "Paste a link or find an article" : "https://example.com"}
          aria-label="Link address, or words to find an article"
          className="field field-sm min-w-0 flex-1"
        />
        <button type="button" onClick={apply} className="btn btn-primary btn-sm">
          Apply
        </button>
      </div>

      {initialHref && (
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          <a href={initialHref} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
            <ExternalLink />
            Open link
          </a>
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              onRemove();
              close();
            }}
            className="btn btn-secondary btn-sm"
          >
            <Unlink />
            Remove link
          </button>
        </div>
      )}

      {articles.length > 0 && !isAddress && (
        <div className="mt-1.5 border-t border-line pt-1.5">
          <MenuLabel>Articles</MenuLabel>
          <div className="max-h-60 space-y-0.5 overflow-y-auto">
            {matches.length === 0 && (
              <p className="px-2.5 py-2 text-sm text-fg-3">No article has that in its title.</p>
            )}
            {matches.slice(0, 60).map((article, index) => (
              <button
                key={article.id}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onSelectArticle(article.id);
                  close();
                }}
                className={`block w-full truncate rounded-md px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-surface-3 focus-visible:bg-surface-3 ${
                  initialHref === `/articles/${article.id}` ? "text-accent-fg" : "text-fg"
                } ${term && index === 0 ? "bg-surface-3" : ""}`}
              >
                {article.title}
              </button>
            ))}
          </div>
        </div>
      )}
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

/** Pick a table's size by pointing at it, like a word processor. */
function TableSizePicker({ onPick }: { onPick: (rows: number, columns: number) => void }) {
  const [size, setSize] = useState({ rows: 3, columns: 3 });
  const gridRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    gridRef.current?.querySelector<HTMLElement>('[data-cell="3-3"]')?.focus({ preventScroll: true });
  }, []);

  function moveBy(rowStep: number, columnStep: number) {
    const rows = Math.max(1, Math.min(TABLE_PICKER.rows, size.rows + rowStep));
    const columns = Math.max(1, Math.min(TABLE_PICKER.columns, size.columns + columnStep));
    setSize({ rows, columns });
    gridRef.current
      ?.querySelector<HTMLElement>(`[data-cell="${rows}-${columns}"]`)
      ?.focus({ preventScroll: true });
  }

  return (
    <div className="px-1 pb-1">
      <div
        ref={gridRef}
        className="grid w-fit gap-1"
        style={{ gridTemplateColumns: `repeat(${TABLE_PICKER.columns}, minmax(0, 1fr))` }}
        onKeyDown={(event) => {
          const steps: Record<string, [number, number]> = {
            ArrowUp: [-1, 0],
            ArrowDown: [1, 0],
            ArrowLeft: [0, -1],
            ArrowRight: [0, 1],
          };
          const step = steps[event.key];
          if (!step) return;
          event.preventDefault();
          event.stopPropagation();
          moveBy(...step);
        }}
      >
        {Array.from({ length: TABLE_PICKER.rows * TABLE_PICKER.columns }, (_, index) => {
          const rows = Math.floor(index / TABLE_PICKER.columns) + 1;
          const columns = (index % TABLE_PICKER.columns) + 1;
          const picked = rows <= size.rows && columns <= size.columns;

          return (
            <button
              key={index}
              type="button"
              data-cell={`${rows}-${columns}`}
              tabIndex={rows === size.rows && columns === size.columns ? 0 : -1}
              aria-label={`${rows} by ${columns} table`}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setSize({ rows, columns })}
              onClick={() => onPick(rows, columns)}
              className={`h-6 w-6 rounded border outline-none transition-colors ${
                picked ? "border-accent bg-accent/25" : "border-line-2 bg-surface-3"
              }`}
            />
          );
        })}
      </div>
      <p className="mt-2 text-[13px] tabular-nums text-fg-3">
        {size.rows} {size.rows === 1 ? "row" : "rows"}, {size.columns} {size.columns === 1 ? "column" : "columns"}
      </p>
    </div>
  );
}

type InsertProps = {
  editor: Editor;
  blockquote: boolean;
  codeBlock: boolean;
  calloutType: string | null;
  onChooseImage: () => void;
  onInsertImageUrl: (url: string) => void;
};

/** The insert tools as buttons, for when the toolbar has room for all of them. */
export function InsertButtons({
  editor,
  blockquote,
  codeBlock,
  calloutType,
  onChooseImage,
  onInsertImageUrl,
}: InsertProps) {
  return (
    <>
      <ToolbarButton title="Upload image from computer" onClick={onChooseImage}>
        <Upload />
      </ToolbarButton>
      <Popover title="Image from a web address" trigger={<ImageIcon />} hideCaret panelClassName="w-72">
        {(close) => <ImageUrlPanel onInsertUrl={onInsertImageUrl} close={close} />}
      </Popover>
      <Popover title="Insert table" trigger={<TableIcon />} hideCaret panelClassName="w-fit">
        {(close) => (
          <TableSizePicker
            onPick={(rows, cols) => {
              editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run();
              close();
            }}
          />
        )}
      </Popover>
      <ToolbarButton
        title="Quote (Ctrl+Shift+B)"
        active={blockquote}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      >
        <Quote />
      </ToolbarButton>
      <ToolbarButton
        title="Code block"
        active={codeBlock}
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
      >
        <SquareCode />
      </ToolbarButton>
      <ToolbarButton
        title="Divider line"
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
      >
        <Minus />
      </ToolbarButton>
      {CALLOUT_OPTIONS.map(({ type, label, icon: Icon, color }) => (
        <ToolbarButton
          key={type}
          title={`${label} callout`}
          active={calloutType === type}
          onClick={() => editor.chain().focus().toggleCallout({ type }).run()}
        >
          <Icon className={color} />
        </ToolbarButton>
      ))}
    </>
  );
}

/** The same tools as a labelled menu, for narrower windows. */
export function InsertPanel({
  editor,
  blockquote,
  codeBlock,
  calloutType,
  onChooseImage,
  onInsertImageUrl,
  close,
}: InsertProps & { close: () => void }) {
  const [view, setView] = useState<"menu" | "image" | "table">("menu");

  if (view !== "menu") {
    return (
      <div>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setView("menu")}
          className="mb-1.5 flex items-center gap-1 rounded-md py-1 pl-1 pr-2 text-[13px] text-fg-2 transition-colors hover:bg-surface-3 hover:text-fg"
        >
          <ChevronLeft className="h-4 w-4" />
          {view === "image" ? "Image from a web address" : "Table"}
        </button>
        {view === "image" ? (
          <ImageUrlPanel onInsertUrl={onInsertImageUrl} close={close} />
        ) : (
          <TableSizePicker
            onPick={(rows, cols) => {
              editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run();
              close();
            }}
          />
        )}
      </div>
    );
  }

  return (
    <>
      <MenuItem
        onClick={() => {
          close();
          onChooseImage();
        }}
      >
        <Upload className="h-4 w-4 text-fg-3" />
        Image from your computer
      </MenuItem>
      <MenuItem onClick={() => setView("image")} hint={<ChevronRight className="h-4 w-4" />}>
        <ImageIcon className="h-4 w-4 text-fg-3" />
        Image from a web address
      </MenuItem>
      <MenuItem onClick={() => setView("table")} hint={<ChevronRight className="h-4 w-4" />}>
        <TableIcon className="h-4 w-4 text-fg-3" />
        Table
      </MenuItem>

      <MenuDivider />

      <MenuItem
        active={blockquote}
        hint="Ctrl+Shift+B"
        onClick={() => {
          editor.chain().focus().toggleBlockquote().run();
          close();
        }}
      >
        <Quote className="h-4 w-4 text-fg-3" />
        Quote
      </MenuItem>
      <MenuItem
        active={codeBlock}
        onClick={() => {
          editor.chain().focus().toggleCodeBlock().run();
          close();
        }}
      >
        <SquareCode className="h-4 w-4 text-fg-3" />
        Code block
      </MenuItem>
      <MenuItem
        onClick={() => {
          editor.chain().focus().setHorizontalRule().run();
          close();
        }}
      >
        <Minus className="h-4 w-4 text-fg-3" />
        Divider line
      </MenuItem>

      <MenuDivider />

      <MenuLabel>Callout</MenuLabel>
      <div className="grid grid-cols-2 gap-0.5">
        {CALLOUT_OPTIONS.map(({ type, label, icon: Icon, color }) => (
          <MenuItem
            key={type}
            active={calloutType === type}
            onClick={() => {
              editor.chain().focus().toggleCallout({ type }).run();
              close();
            }}
          >
            <Icon className={`h-4 w-4 ${color}`} />
            {label}
          </MenuItem>
        ))}
      </div>
    </>
  );
}

/** Stays open after each change, so adding three rows is three clicks. */
export function TablePanel({ editor, close }: { editor: Editor; close: () => void }) {
  const canMerge = editor.can().mergeOrSplit();

  return (
    <>
      <div className="grid grid-cols-2 gap-0.5">
        <MenuItem onClick={() => editor.chain().focus().addRowBefore().run()}>
          <ArrowUpToLine className="h-4 w-4 text-fg-3" />
          Row above
        </MenuItem>
        <MenuItem onClick={() => editor.chain().focus().addRowAfter().run()}>
          <ArrowDownToLine className="h-4 w-4 text-fg-3" />
          Row below
        </MenuItem>
        <MenuItem onClick={() => editor.chain().focus().addColumnBefore().run()}>
          <ArrowLeftToLine className="h-4 w-4 text-fg-3" />
          Column left
        </MenuItem>
        <MenuItem onClick={() => editor.chain().focus().addColumnAfter().run()}>
          <ArrowRightToLine className="h-4 w-4 text-fg-3" />
          Column right
        </MenuItem>
      </div>

      <MenuDivider />

      <MenuItem onClick={() => editor.chain().focus().toggleHeaderRow().run()}>
        <PanelTop className="h-4 w-4 text-fg-3" />
        Header row on or off
      </MenuItem>
      <MenuItem
        disabled={!canMerge}
        hint={canMerge ? undefined : "Select cells first"}
        onClick={() => editor.chain().focus().mergeOrSplit().run()}
      >
        <TableCellsMerge className="h-4 w-4 text-fg-3" />
        Merge or split
      </MenuItem>

      <MenuDivider />

      <MenuItem onClick={() => editor.chain().focus().deleteRow().run()}>
        <Trash2 className="h-4 w-4 text-fg-3" />
        Delete row
      </MenuItem>
      <MenuItem onClick={() => editor.chain().focus().deleteColumn().run()}>
        <Trash2 className="h-4 w-4 text-fg-3" />
        Delete column
      </MenuItem>
      <MenuItem
        onClick={() => {
          editor.chain().focus().deleteTable().run();
          close();
        }}
      >
        <Trash2 className="h-4 w-4 text-red-300" />
        <span className="text-red-300">Delete table</span>
      </MenuItem>
    </>
  );
}
