"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Loader2, PencilLine } from "lucide-react";
import AiArticleDraftButton from "@/components/ai-article-draft-button";
import {
  ArticleDetailsFields,
  EditorSection,
  EditorTitleFields,
  EditorTopBar,
} from "@/components/article-editor-parts";
import ArticleRecoveryBanner from "@/components/article-recovery-banner";
import ArticleRevisionHistory from "@/components/article-revision-history";
import ArticleTemplatePicker from "@/components/article-template-picker";
import SaveArticleTemplateButton from "@/components/save-article-template-button";
import DeleteArticleButton from "@/components/delete-article-button";
import RichTextEditor from "@/components/rich-text-editor";
import { useArticleRecovery } from "@/hooks/use-article-recovery";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import {
  hasMeaningfulRecovery,
  templateToArticleFields,
  trimRevisions,
  type ArticleFormFields,
} from "@/lib/article-editing";
import {
  createRecord,
  deleteRecord,
  getClientRecords,
  getCurrentAuth,
  updateRecord,
} from "@/lib/pocketbase/client";
import type { ArticleRevision, ArticleTemplate, RawPocketBaseRecord } from "@/types/database";
import { relativeDatePhrase } from "@/lib/utils";
import { toast } from "@/components/feedback";
import { describeError } from "@/lib/errors";

type Article = {
  id: string;
  title: string;
  summary: string | null;
  content: string;
  company_id: string | null;
  category: string | null;
  tags: string[] | null;
  is_pinned: boolean | null;
  is_internal: boolean | null;
  is_draft?: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
};

type ArticleLinkOption = {
  id: string;
  title: string;
};

type CompanyOption = {
  id: string;
  name: string;
};

export default function EditArticleForm({
  article,
  companies,
  folders,
  revisions,
  templates,
  articleOptions,
}: {
  article: Article;
  companies: CompanyOption[];
  folders: string[];
  revisions: ArticleRevision[];
  templates: ArticleTemplate[];
  articleOptions: ArticleLinkOption[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(article.title || "");
  const [summary, setSummary] = useState(article.summary || "");
  const [content, setContent] = useState(article.content || "<p></p>");
  const [category, setCategory] = useState(article.category || "General");
  const [tags, setTags] = useState((article.tags || []).join(", "));
  const [companyId, setCompanyId] = useState(article.company_id || "");
  const [isPinned, setIsPinned] = useState(!!article.is_pinned);
  const [isInternal, setIsInternal] = useState(article.is_internal ?? true);
  const [isDraft, setIsDraft] = useState(!!article.is_draft);
  const [previewing, setPreviewing] = useState(false);
  const [savingMode, setSavingMode] = useState<"publish" | "draft" | null>(null);

  const originalTags = useMemo(() => (article.tags || []).join(", "), [article.tags]);

  const isDirty = useMemo(() => {
    return (
      title !== (article.title || "") ||
      summary !== (article.summary || "") ||
      content !== (article.content || "<p></p>") ||
      category !== (article.category || "General") ||
      tags !== originalTags ||
      companyId !== (article.company_id || "") ||
      isPinned !== !!article.is_pinned ||
      isInternal !== (article.is_internal ?? true) ||
      isDraft !== !!article.is_draft
    );
  }, [
    article.category,
    article.company_id,
    article.content,
    article.is_internal,
    article.is_draft,
    article.is_pinned,
    article.summary,
    article.title,
    category,
    companyId,
    content,
    isInternal,
    isDraft,
    isPinned,
    originalTags,
    summary,
    tags,
    title,
  ]);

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
      isInternal,
      isDraft,
    }),
    [category, companyId, content, isDraft, isInternal, isPinned, summary, tags, title]
  );
  const { recovery, clearRecovery, discardRecovery } = useArticleRecovery({
    articleId: article.id,
    fields: formFields,
    isDirty,
    serverUpdatedAt: article.updated_at || article.created_at,
  });

  function applyFormFields(fields: ArticleFormFields) {
    setTitle(fields.title);
    setSummary(fields.summary);
    setContent(fields.content);
    setCategory(fields.category || "General");
    setTags(fields.tags);
    setCompanyId(fields.companyId);
    setIsPinned(fields.isPinned);
    setIsInternal(fields.isInternal);
    setIsDraft(fields.isDraft);
  }

  function restoreRevision(revision: ArticleRevision) {
    applyFormFields({
      title: revision.title,
      summary: revision.summary || "",
      content: revision.content,
      category: revision.category || "General",
      tags: (revision.tags || []).join(", "),
      companyId: revision.company_id || "",
      isPinned: revision.is_pinned,
      isInternal: revision.is_internal,
      isDraft: revision.is_draft,
    });
  }

  function applyTemplate(template: ArticleTemplate) {
    applyFormFields(templateToArticleFields(template, companyId));
  }
  const uniqueFolders = useMemo(() => {
    return Array.from(new Set(["General", ...folders, category].filter(Boolean)));
  }, [category, folders]);

  async function saveArticle(e: React.FormEvent | React.MouseEvent, draft: boolean) {
    e.preventDefault();
    setSavingMode(draft ? "draft" : "publish");

    try {
      const response = await getClientRecords<RawPocketBaseRecord & ArticleRevision>(
        "article_revisions",
        new URLSearchParams({
          filter: `article_id = "${article.id}"`,
          sort: "-revision_number",
          // Only the numbers are needed, not 30 copies of the article.
          fields: "id,revision_number",
          perPage: "30",
        })
      );
      const priorRevisions = response.items;
      const revisionNumber =
        Math.max(0, ...priorRevisions.map((revision) => Number(revision.revision_number) || 0)) +
        1;
      const auth = getCurrentAuth();
      const revision = await createRecord<RawPocketBaseRecord & ArticleRevision>(
        "article_revisions",
        {
          article_id: article.id,
          revision_number: revisionNumber,
          title: article.title,
          summary: article.summary || "",
          content: article.content,
          category: article.category || "General",
          company_id: article.company_id || null,
          tags: article.tags || [],
          is_pinned: !!article.is_pinned,
          is_internal: article.is_internal ?? true,
          is_draft: !!article.is_draft,
          save_mode: article.is_draft ? "draft" : "publish",
          created_by: auth?.user.id || null,
          created_at: new Date().toISOString(),
        }
      );

      const retainedIds = new Set(
        trimRevisions([...priorRevisions, revision], 30).map((item) => item.id)
      );
      const staleRevisions = [...priorRevisions, revision].filter(
        (item) => !retainedIds.has(item.id)
      );
      if (staleRevisions.length) {
        try {
          await Promise.all(
            staleRevisions.map((item) => deleteRecord("article_revisions", item.id))
          );
        } catch (error) {
          console.warn("Unable to trim old article revisions", error);
        }
      }

      await updateRecord("articles", article.id, {
        title,
        summary,
        content,
        category: category || "General",
        company_id: companyId || null,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        is_pinned: isPinned,
        is_internal: isInternal,
        is_draft: draft,
        updated_at: new Date().toISOString(),
      });
      setIsDraft(draft);
      clearRecovery();
      allowNextNavigation();
      toast.success(draft ? "Draft saved" : article.is_draft ? "Article published" : "Changes saved");
      // Clear pages loaded ahead of time first, so the next one shows this save.
      router.refresh();
      router.push(`/articles/${article.id}`);
    } catch (error) {
      toast.error("Couldn't save the article", { description: describeError(error) });
      setSavingMode(null);
    }
  }
  const savedAt = article.updated_at || article.created_at;
  const status = isDirty ? "Unsaved changes" : savedAt ? `Saved ${relativeDatePhrase(savedAt)}` : undefined;

  return (
    <form
      onSubmit={(event) => saveArticle(event, false)}
      className="kb-article-editor mx-auto grid max-w-[88rem] gap-x-10 gap-y-10 xl:grid-cols-[minmax(0,1fr)_18rem]"
    >
      <div className="min-w-0">
        <EditorTopBar back={{ href: `/articles/${article.id}`, label: "Back to article" }} status={status}>
          <button
            type="button"
            onClick={() => setPreviewing((value) => !value)}
            className="btn btn-ghost btn-sm"
            aria-pressed={previewing}
          >
            {previewing ? <PencilLine className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {previewing ? "Edit" : "Preview"}
          </button>
          <button
            type="button"
            disabled={!!savingMode}
            onClick={(event) => saveArticle(event, true)}
            className="btn btn-secondary btn-sm"
          >
            {savingMode === "draft" ? "Saving…" : article.is_draft ? "Save draft" : "Save as draft"}
          </button>
          <button type="submit" disabled={!!savingMode} className="btn btn-primary btn-sm">
            {savingMode === "publish" && <Loader2 className="h-4 w-4 animate-spin" />}
            {savingMode === "publish" ? "Publishing…" : article.is_draft ? "Publish" : "Save changes"}
          </button>
        </EditorTopBar>

        {recovery && (
          <ArticleRecoveryBanner
            snapshot={recovery}
            onRestore={() => {
              applyFormFields(recovery);
              discardRecovery();
            }}
            onDiscard={discardRecovery}
          />
        )}

        {previewing ? (
          <article className="mx-auto max-w-3xl">
            <h1 className="text-[2rem] font-semibold leading-tight tracking-[-0.02em] text-fg">
              {title || "Untitled article"}
            </h1>
            {summary && <p className="mt-3 text-[1.0625rem] leading-relaxed text-fg-2">{summary}</p>}
            <hr className="my-8 border-line" />
            <div className="article-content" dangerouslySetInnerHTML={{ __html: content || "" }} />
          </article>
        ) : (
          <>
            <EditorTitleFields
              title={title}
              onTitleChange={setTitle}
              summary={summary}
              onSummaryChange={setSummary}
            />
            <RichTextEditor value={content} onChange={setContent} articleOptions={articleOptions} />
          </>
        )}
      </div>

      <aside className="min-w-0 space-y-6">
        <EditorSection title="Details">
          <ArticleDetailsFields
            companies={companies}
            companyId={companyId}
            onCompanyChange={setCompanyId}
            folders={uniqueFolders}
            category={category}
            onCategoryChange={setCategory}
            tags={tags}
            onTagsChange={setTags}
            isPinned={isPinned}
            onPinnedChange={setIsPinned}
            isInternal={isInternal}
            onInternalChange={setIsInternal}
          />
        </EditorSection>

        <EditorSection title="Versions">
          <ArticleRevisionHistory revisions={revisions} onRestore={restoreRevision} />
        </EditorSection>

        <EditorSection title="Template" action={<SaveArticleTemplateButton fields={formFields} />}>
          <div className="space-y-3">
            <ArticleTemplatePicker
              templates={templates}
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

        <EditorSection title="Delete">
          <p className="mb-3 text-[13px] text-fg-3">
            Removes the article and its files for everyone.
          </p>
          <DeleteArticleButton
            articleId={article.id}
            articleTitle={article.title}
            companyId={article.company_id}
            label="Delete article"
          />
        </EditorSection>
      </aside>
    </form>
  );
}
