"use client";

import { useMemo, useState } from "react";
import Link from "@/components/app-link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import AiArticleDraftButton from "@/components/ai-article-draft-button";
import {
  ArticleDetailsFields,
  EditorSection,
  EditorTitleFields,
  EditorTopBar,
} from "@/components/article-editor-parts";
import ArticleRecoveryBanner from "@/components/article-recovery-banner";
import ArticleTemplatePicker from "@/components/article-template-picker";
import RichTextEditor from "@/components/rich-text-editor";
import { useArticleRecovery } from "@/hooks/use-article-recovery";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { createRecord, getCurrentAuth } from "@/lib/pocketbase/client";
import {
  hasMeaningfulRecovery,
  templateToArticleFields,
  type ArticleFormFields,
} from "@/lib/article-editing";
import type { Article, ArticleTemplate, RawPocketBaseRecord } from "@/types/database";
import { toast } from "@/components/feedback";
import { describeError } from "@/lib/errors";

type ArticleLinkOption = {
  id: string;
  title: string;
};

type Company = {
  id: string;
  name: string;
};

export default function NewArticleForm({
  companies,
  folders,
  initialCompanyId = "",
  initialCategory = "General",
  initialInternal = true,
  primaryDraft = false,
  allowPublicArticles = true,
  templates,
  initialTemplateId,
  articleOptions,
}: {
  companies: Company[];
  folders: string[];
  initialCompanyId?: string;
  initialCategory?: string;
  initialInternal?: boolean;
  primaryDraft?: boolean;
  allowPublicArticles?: boolean;
  templates: ArticleTemplate[];
  initialTemplateId?: string;
  articleOptions: ArticleLinkOption[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("<p></p>");
  const [category, setCategory] = useState(initialCategory);
  const [tags, setTags] = useState("");
  const [companyId, setCompanyId] = useState(initialCompanyId);
  const [isPinned, setIsPinned] = useState(false);
  const defaultInternal = allowPublicArticles ? initialInternal : true;
  const [isInternal, setIsInternal] = useState(defaultInternal);
  const [savingMode, setSavingMode] = useState<"publish" | "draft" | null>(null);

  const isDirty = useMemo(() => {
    return (
      title.trim().length > 0 ||
      summary.trim().length > 0 ||
      content !== "<p></p>" ||
      category !== initialCategory ||
      tags.trim().length > 0 ||
      companyId !== initialCompanyId ||
      isPinned ||
      isInternal !== defaultInternal
    );
  }, [category, companyId, content, defaultInternal, initialCategory, initialCompanyId, isInternal, isPinned, summary, tags, title]);

  const allowNextNavigation = useUnsavedChangesGuard(isDirty);

  const formFields = useMemo<ArticleFormFields>(
    () => ({
      title,
      summary,
      content,
      category,
      tags,
      companyId,
      isPinned,
      isInternal: allowPublicArticles ? isInternal : true,
      isDraft: primaryDraft,
    }),
    [
      allowPublicArticles,
      category,
      companyId,
      content,
      isInternal,
      isPinned,
      primaryDraft,
      summary,
      tags,
      title,
    ]
  );
  const { recovery, lastSavedAt, clearRecovery, discardRecovery } =
    useArticleRecovery({
      articleId: initialCompanyId ? `new_${initialCompanyId}` : undefined,
      fields: formFields,
      isDirty,
    });

  function applyRecovery(fields: ArticleFormFields) {
    setTitle(fields.title);
    setSummary(fields.summary);
    setContent(fields.content);
    setCategory(fields.category || "General");
    setTags(fields.tags);
    setCompanyId(fields.companyId);
    setIsPinned(fields.isPinned);
    setIsInternal(allowPublicArticles ? fields.isInternal : true);
  }


  function applyTemplate(template: ArticleTemplate) {
    applyRecovery(templateToArticleFields(template, companyId));
  }
  function slugify(value: string) {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-");
  }

  async function saveArticle(e: React.FormEvent | React.MouseEvent, draft: boolean) {
    e.preventDefault();
    setSavingMode(draft ? "draft" : "publish");

    const auth = getCurrentAuth();

    const payload: Record<string, unknown> = {
      title,
      slug: `${slugify(title)}-${Date.now()}`,
      summary: summary || "",
      content,
      category: category || "General",
      tags: tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      is_pinned: isPinned,
      is_internal: allowPublicArticles ? isInternal : true,
      is_draft: draft,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (companyId) {
      payload.company_id = companyId;
    }

    if (auth?.user.id) {
      payload.created_by = auth.user.id;
    }

    try {
      const data = await createRecord<RawPocketBaseRecord & Pick<Article, "id">>("articles", payload);
      clearRecovery();
      allowNextNavigation();
      toast.success(draft ? "Draft saved" : "Article published");
      // Clear pages loaded ahead of time first, so the next one shows this save.
      router.refresh();
      router.push(`/articles/${data.id}`);
    } catch (error) {
      toast.error("Couldn't create the article", { description: describeError(error) });
      setSavingMode(null);
    }
  }

  const backHref = initialCompanyId ? `/companies/${initialCompanyId}` : "/articles";
  const status = isDirty ? (lastSavedAt ? "Draft kept in this browser" : "Not saved yet") : undefined;
  const primaryLabel = primaryDraft ? "Save draft" : "Publish";
  const secondaryLabel = primaryDraft ? "Publish" : "Save draft";
  const primaryBusy = savingMode === (primaryDraft ? "draft" : "publish");
  const secondaryBusy = savingMode === (primaryDraft ? "publish" : "draft");

  return (
    <form
      onSubmit={(event) => saveArticle(event, primaryDraft)}
      className="kb-article-editor mx-auto grid max-w-[88rem] gap-x-10 gap-y-10 xl:grid-cols-[minmax(0,1fr)_18rem]"
    >
      <div className="min-w-0">
        <EditorTopBar back={{ href: backHref, label: "Cancel" }} status={status}>
          <button
            type="button"
            disabled={!!savingMode}
            onClick={(event) => saveArticle(event, !primaryDraft)}
            className="btn btn-secondary btn-sm"
          >
            {secondaryBusy ? "Saving…" : secondaryLabel}
          </button>
          <button type="submit" disabled={!!savingMode} className="btn btn-primary btn-sm">
            {primaryBusy && <Loader2 className="h-4 w-4 animate-spin" />}
            {primaryBusy ? "Saving…" : primaryLabel}
          </button>
        </EditorTopBar>

        {recovery && (
          <ArticleRecoveryBanner
            snapshot={recovery}
            onRestore={() => {
              applyRecovery(recovery);
              discardRecovery();
            }}
            onDiscard={discardRecovery}
          />
        )}

        <EditorTitleFields
          title={title}
          onTitleChange={setTitle}
          summary={summary}
          onSummaryChange={setSummary}
        />
        <RichTextEditor value={content} onChange={setContent} articleOptions={articleOptions} />
      </div>

      <aside className="min-w-0 space-y-6">
        <EditorSection
          title="Start from"
          action={
            <Link href="/articles/templates" className="text-[13px] text-fg-3 transition-colors hover:text-fg">
              Templates
            </Link>
          }
        >
          <div className="space-y-3">
            <ArticleTemplatePicker
              templates={templates}
              initialTemplateId={initialTemplateId}
              hasContent={hasMeaningfulRecovery(formFields)}
              onApply={applyTemplate}
            />
            <AiArticleDraftButton
              currentTitle={title}
              currentSummary={summary}
              currentContent={content}
              currentCategory={category}
              currentTags={tags}
              className="btn btn-ghost btn-sm -ml-2 text-fg-2"
              onApply={(draft) => {
                setTitle(draft.title);
                setSummary(draft.summary);
                setContent(draft.content);
                setCategory(draft.category || "General");
                setTags(draft.tags.join(", "));
              }}
            />
          </div>
        </EditorSection>

        <EditorSection title="Details">
          <ArticleDetailsFields
            companies={companies}
            companyId={companyId}
            onCompanyChange={setCompanyId}
            folders={folders}
            category={category}
            onCategoryChange={setCategory}
            tags={tags}
            onTagsChange={setTags}
            isPinned={isPinned}
            onPinnedChange={setIsPinned}
            isInternal={allowPublicArticles ? isInternal : true}
            onInternalChange={setIsInternal}
            internalLocked={!allowPublicArticles}
          />
        </EditorSection>
      </aside>
    </form>
  );
}
