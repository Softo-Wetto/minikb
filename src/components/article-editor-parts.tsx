"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import Link from "@/components/app-link";
import { ChevronLeft } from "lucide-react";
import ArticleFolderPicker from "@/components/article-folder-picker";
import { cn } from "@/lib/utils";

/** Top row of the editor: way back on the left, save actions on the right. */
export function EditorTopBar({
  back,
  status,
  children,
}: {
  back: { href: string; label: string };
  status?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          href={back.href}
          className="inline-flex shrink-0 items-center gap-1 text-sm text-fg-2 transition-colors hover:text-fg"
        >
          <ChevronLeft className="h-4 w-4" />
          {back.label}
        </Link>
        {status && <span className="hidden truncate text-[13px] text-fg-3 sm:inline">{status}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

function useAutoHeight(value: string) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, [value]);

  return ref;
}

/** Title and summary written straight onto the page, like the article itself. */
export function EditorTitleFields({
  title,
  onTitleChange,
  summary,
  onSummaryChange,
}: {
  title: string;
  onTitleChange: (value: string) => void;
  summary: string;
  onSummaryChange: (value: string) => void;
}) {
  const titleRef = useAutoHeight(title);
  const summaryRef = useAutoHeight(summary);

  return (
    <div className="mb-5 space-y-2">
      <label className="sr-only" htmlFor="article-title">Title</label>
      <textarea
        id="article-title"
        ref={titleRef}
        rows={1}
        value={title}
        required
        placeholder="Untitled article"
        onChange={(event) => onTitleChange(event.target.value.replace(/\n/g, " "))}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
        className="block w-full resize-none overflow-hidden bg-transparent text-[2rem] font-semibold leading-tight tracking-[-0.02em] text-fg outline-none placeholder:text-fg-3/70"
      />
      <label className="sr-only" htmlFor="article-summary">Summary</label>
      <textarea
        id="article-summary"
        ref={summaryRef}
        rows={1}
        value={summary}
        placeholder="Add a short summary"
        onChange={(event) => onSummaryChange(event.target.value)}
        className="block w-full resize-none overflow-hidden bg-transparent text-[1.0625rem] leading-relaxed text-fg-2 outline-none placeholder:text-fg-3/70"
      />
    </div>
  );
}

/** A titled block in the editor's side column. */
export function EditorSection({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("border-t border-line pt-5 first:border-t-0 first:pt-0", className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-fg">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function SwitchRow({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();

  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className={cn("min-w-0 text-sm", disabled ? "text-fg-3" : "text-fg")}>
        {label}
        {description && <span className="mt-0.5 block text-[13px] text-fg-3">{description}</span>}
      </label>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className="switch mt-0.5"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </div>
  );
}

/** Where the article lives and how it is filed: shared by the new and edit forms. */
export function ArticleDetailsFields({
  companies,
  companyId,
  onCompanyChange,
  folders,
  category,
  onCategoryChange,
  tags,
  onTagsChange,
  isPinned,
  onPinnedChange,
  isInternal,
  onInternalChange,
  internalLocked = false,
}: {
  companies: Array<{ id: string; name: string }>;
  companyId: string;
  onCompanyChange: (value: string) => void;
  folders: string[];
  category: string;
  onCategoryChange: (value: string) => void;
  tags: string;
  onTagsChange: (value: string) => void;
  isPinned: boolean;
  onPinnedChange: (value: boolean) => void;
  isInternal: boolean;
  onInternalChange: (value: boolean) => void;
  internalLocked?: boolean;
}) {
  const id = useId();

  return (
    <div className="space-y-4">
      <div>
        <label className="label" htmlFor={`${id}-kb`}>Knowledge base</label>
        <select
          id={`${id}-kb`}
          value={companyId}
          onChange={(event) => onCompanyChange(event.target.value)}
          className="field"
        >
          <option value="">Central knowledge base</option>
          {companies.length > 0 && (
            <optgroup label="Clients">
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </div>

      <ArticleFolderPicker value={category} folders={folders} onChange={onCategoryChange} />

      <div>
        <label className="label" htmlFor={`${id}-tags`}>Tags</label>
        <input
          id={`${id}-tags`}
          value={tags}
          onChange={(event) => onTagsChange(event.target.value)}
          placeholder="backup, vpn, onboarding"
          className="field"
        />
        <p className="hint">Separate tags with commas.</p>
      </div>

      <div className="space-y-3 pt-1">
        <SwitchRow
          label="Pinned"
          description="Shown first on the dashboard."
          checked={isPinned}
          onChange={onPinnedChange}
        />
        <SwitchRow
          label="Internal only"
          description={internalLocked ? "Required by workspace settings." : "Hidden from public links."}
          checked={isInternal}
          disabled={internalLocked}
          onChange={onInternalChange}
        />
      </div>
    </div>
  );
}
