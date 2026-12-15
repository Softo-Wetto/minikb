import Link from "next/link";
import { ChevronRight, LockKeyhole, Pin } from "lucide-react";
import ArticleOutline from "@/components/article-outline";
import ArticleUtilities from "@/components/article-utilities";
import AttachmentManager from "@/components/attachment-manager";
import DeleteArticleButton from "@/components/delete-article-button";
import { DetailList, EmptyState } from "@/components/ui";
import { settleConcurrent } from "@/lib/concurrent-loaders";
import { companyWorkspaceHref } from "@/lib/client-workspace";
import { extractArticleLinkIds } from "@/lib/article-editing";
import { buildArticlesHref } from "@/lib/article-filters";
import {
  equalsFilter,
  getRecord,
  getRecords,
  notEqualsFilter,
} from "@/lib/pocketbase/server";
import { escapeFilterValue } from "@/lib/pocketbase/shared";
import { requireUser } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { formatDate } from "@/lib/utils";
import type { Article, Attachment, Company } from "@/types/database";

type RelatedArticle = Pick<Article, "id" | "title">;

const noArticles = { items: [] as RelatedArticle[] };

function estimateReadTime(text?: string | null) {
  if (!text) return "Under a minute";
  const words = text.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.round(words / 200);
  return minutes < 1 ? "Under a minute" : `${minutes} min read`;
}

function RelatedList({ title, items }: { title: string; items: RelatedArticle[] }) {
  if (items.length === 0) return null;

  return (
    <div>
      <p className="mb-2 text-[0.8125rem] font-medium text-fg-3">{title}</p>
      <ul className="-mx-2 space-y-0.5">
        {items.map((item) => (
          <li key={item.id}>
            <Link
              href={`/articles/${item.id}`}
              className="block rounded-md px-2 py-1.5 text-sm leading-snug text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
            >
              {item.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireUser();

  const { id } = await params;
  let article: Article | null = null;

  try {
    article = await getRecord<Article>("articles", id);
  } catch {
    article = null;
  }

  if (!article) {
    return (
      <div className="page">
        <EmptyState
          title="Article not found"
          description="It may have been deleted, or the link is wrong."
          action={<Link href="/articles" className="btn btn-secondary">Back to articles</Link>}
        />
      </div>
    );
  }

  const folder = article.category || "General";
  const linkIds = extractArticleLinkIds(article.content || "").filter((linkId) => linkId !== article.id);
  const notThisArticle = notEqualsFilter("id", article.id);

  // Only titles are needed for related lists, so never download other articles' content.
  const [attachmentsResult, companyResult, linkedResult, backlinkResult, folderResult] = await settleConcurrent([
    () => getRecords<Attachment>("attachments", {
      filter: equalsFilter("article_id", article.id),
      sort: "-created_at",
    }),
    () => article.company_id
      ? getRecord<Company>("companies", article.company_id)
      : Promise.resolve(null),
    () => linkIds.length > 0
      ? getRecords<RelatedArticle>("articles", {
          fields: "id,title",
          filter: linkIds.map((linkId) => equalsFilter("id", linkId)).join(" || "),
          perPage: linkIds.length,
        })
      : Promise.resolve(noArticles),
    () => getRecords<RelatedArticle>("articles", {
      fields: "id,title",
      filter: `${notThisArticle} && content ~ "${escapeFilterValue(`/articles/${article.id}`)}"`,
      sort: "title",
      perPage: 20,
    }),
    () => getRecords<RelatedArticle>("articles", {
      fields: "id,title",
      filter: `${notThisArticle} && ${equalsFilter("category", folder)}`,
      sort: "-updated_at",
      perPage: 10,
    }),
  ]);

  const attachments = attachmentsResult.status === "fulfilled" ? attachmentsResult.value.items : [];
  if (attachmentsResult.status === "rejected") {
    console.error("Unable to load article attachments", attachmentsResult.reason);
  }
  const company = companyResult.status === "fulfilled" ? companyResult.value : null;
  const linkedArticles = linkedResult.status === "fulfilled" ? linkedResult.value.items : [];
  const backlinkArticles = backlinkResult.status === "fulfilled" ? backlinkResult.value.items : [];
  const connectedIds = new Set([...linkedArticles, ...backlinkArticles].map((item) => item.id));
  const folderArticles = (folderResult.status === "fulfilled" ? folderResult.value.items : [])
    .filter((item) => !connectedIds.has(item.id))
    .slice(0, 6);
  const editor = canEdit(profile.role);

  return (
    <div className="mx-auto w-full max-w-[76rem]">
      <nav aria-label="Breadcrumb" className="print-hidden mb-6 flex flex-wrap items-center gap-1 text-sm text-fg-3">
        {company ? (
          <>
            <Link href="/companies" className="hover:text-fg">Clients</Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link href={companyWorkspaceHref(company.id, "overview")} className="hover:text-fg">{company.name}</Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link href={companyWorkspaceHref(company.id, "articles")} className="hover:text-fg">Articles</Link>
          </>
        ) : (
          <>
            <Link href="/articles" className="hover:text-fg">Articles</Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link href={buildArticlesHref({}, { category: folder })} className="hover:text-fg">{folder}</Link>
          </>
        )}
      </nav>

      {/*
        Wide screens: article on the left, a pinned column on the right with the
        files first. Narrower screens: one column, with the files straight after
        the header so they're never at the bottom of a long article. The aside
        uses display: contents below xl so its parts can be ordered in between.
      */}
      <div className="grid gap-x-12 xl:grid-cols-[minmax(0,1fr)_19rem] xl:grid-rows-[auto_1fr]">
        <header className="order-1 min-w-0 max-w-[46rem] xl:order-none xl:col-start-1 xl:row-start-1">
          {(article.is_draft || article.is_pinned) && (
            <div className="mb-3 flex flex-wrap gap-2">
              {article.is_draft && <span className="badge badge-sky">Draft</span>}
              {article.is_pinned && (
                <span className="badge badge-orange">
                  <Pin />
                  Pinned
                </span>
              )}
            </div>
          )}

          <h1 className="text-[2rem] font-semibold leading-[1.2] tracking-[-0.02em] text-fg sm:text-[2.25rem]">
            {article.title}
          </h1>

          {article.summary && (
            <p className="mt-3 text-lg leading-relaxed text-fg-2">{article.summary}</p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-fg-3">
            <span>Updated {formatDate(article.updated_at || article.created_at)}</span>
            <span aria-hidden="true">·</span>
            <span>{estimateReadTime(article.content)}</span>
            {article.is_internal && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <LockKeyhole className="h-3.5 w-3.5" />
                  Internal
                </span>
              </>
            )}
            {article.tags && article.tags.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                {article.tags.map((tag) => (
                  <Link
                    key={tag}
                    href={buildArticlesHref({}, { tag })}
                    className="text-fg-2 transition-colors hover:text-accent-fg"
                  >
                    #{tag}
                  </Link>
                ))}
              </>
            )}
          </div>

          <div className="mt-5">
            <ArticleUtilities
              articleId={article.id}
              title={article.title}
              category={article.category}
              companyId={article.company_id}
              editHref={editor ? `/articles/${article.id}/edit` : undefined}
              moreActions={
                editor ? (
                  <DeleteArticleButton
                    articleId={article.id}
                    articleTitle={article.title}
                    companyId={article.company_id}
                    className="menu-item menu-item-danger"
                  />
                ) : undefined
              }
            />
          </div>
        </header>

        <aside className="print-hidden contents xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:block xl:min-w-0">
          <div className="contents xl:sticky xl:top-8 xl:block xl:max-h-[calc(100dvh-4rem)] xl:space-y-9 xl:overflow-y-auto xl:pb-4">
            <section id="files" className="order-2 mt-8 min-w-0 xl:order-none xl:mt-0">
              <AttachmentManager
                heading="Files"
                attachments={attachments}
                articleId={article.id}
                canManage={editor}
              />
            </section>

            <div className="order-4 mt-14 min-w-0 space-y-8 border-t border-line pt-8 xl:order-none xl:mt-0 xl:border-0 xl:pt-0">
              <div className="hidden xl:block">
                <ArticleOutline articleId={article.id} />
              </div>

              <DetailList
                items={[
                  { label: "Folder", value: folder },
                  {
                    label: "Knowledge base",
                    value: company ? (
                      <Link href={companyWorkspaceHref(company.id, "overview")} className="text-sky-300 hover:underline">
                        {company.name}
                      </Link>
                    ) : "Central",
                  },
                  { label: "Status", value: article.is_draft ? "Draft" : "Published" },
                  { label: "Visibility", value: article.is_internal ? "Internal" : "Public" },
                  { label: "Created", value: formatDate(article.created_at) },
                ]}
              />

              <RelatedList title="Links to" items={linkedArticles} />
              <RelatedList title="Linked from" items={backlinkArticles} />
              <RelatedList title={`More in ${folder}`} items={folderArticles} />
            </div>
          </div>
        </aside>

        <div className="order-3 min-w-0 max-w-[46rem] xl:order-none xl:col-start-1 xl:row-start-2">
          <hr className="my-8 border-line" />

          {article.content && article.content !== "<p></p>" ? (
            <div
              className="article-content"
              dangerouslySetInnerHTML={{ __html: article.content }}
            />
          ) : (
            <p className="text-fg-3">This article has no content yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
