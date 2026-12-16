import Link from "@/components/app-link";
import { FilePlus2, Search, X } from "lucide-react";
import ArticleTable from "@/components/article-table";
import FilterForm from "@/components/filter-form";
import KbCategoryList from "@/components/kb-category-list";
import { Notice, PageHeader } from "@/components/ui";
import { settleConcurrent } from "@/lib/concurrent-loaders";
import { getArticleFolderOptions } from "@/lib/article-folders";
import { buildArticlesHref, parseArticleScope } from "@/lib/article-filters";
import {
  equalsFilter,
  getRecords,
  searchFilter,
} from "@/lib/pocketbase/server";
import { loadWithUser, requireUser } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import type { Article, Company } from "@/types/database";

type SearchParams = Promise<{
  q?: string;
  category?: string;
  tag?: string;
  visibility?: string;
  status?: string;
  companyId?: string;
  scope?: string;
  sort?: string;
  dir?: string;
}>;

export default async function ArticlesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const {
    q = "",
    category = "",
    tag = "",
    visibility = "",
    status = "",
    sort = "updated",
    dir = "desc",
  } = params;
  const { scope, companyId } = parseArticleScope(params.scope, params.companyId);
  const filters: string[] = [];

  if (q.trim()) {
    filters.push(`(${searchFilter(["title", "summary", "content"], q.trim())})`);
  }

  if (category.trim()) filters.push(equalsFilter("category", category));

  if (scope === "single") {
    filters.push(equalsFilter("company_id", companyId));
  } else if (scope === "central") {
    filters.push('company_id = ""');
  } else if (scope === "clients") {
    filters.push('company_id != ""');
  }
  if (visibility === "internal") filters.push("is_internal = true");
  if (visibility === "public") filters.push("is_internal = false");
  if (status === "draft") filters.push("is_draft = true");
  if (status === "published") filters.push("is_draft = false");

  const sortMap: Record<string, string> = {
    name: "title",
    category: "category",
    updated: "updated_at",
    status: "is_draft",
  };
  const sortField = sortMap[sort] ?? "updated_at";
  const sortDirection = dir === "asc" ? "" : "-";

  let articles: Article[] = [];
  let error: Error | null = null;

  // Folder counts and the tag list come from the unfiltered set so the side
  // navigation stays stable while filters change.
  const [profile, [articleResult, companyResult, folderResult, allArticlesResult]] = await loadWithUser(requireUser, () => settleConcurrent([
    () => getRecords<Article>("articles", {
      fields: "id,title,category,summary,tags,company_id,created_at,updated_at,is_pinned,is_internal,is_draft",
      sort: `${sortDirection}${sortField}`,
      filter: filters.join(" && "),
      perPage: 500,
    }),
    () => getRecords<Company>("companies", {
      fields: "id,name",
      sort: "name",
      perPage: 500,
    }),
    () => getArticleFolderOptions(),
    () => getRecords<Article>("articles", {
      fields: "id,tags",
      perPage: 500,
    }),
  ]));

  if (articleResult.status === "fulfilled") {
    articles = tag
      ? articleResult.value.items.filter((article) => article.tags?.includes(tag))
      : articleResult.value.items;
  } else {
    error = articleResult.reason as Error;
  }

  const companies = companyResult.status === "fulfilled"
    ? companyResult.value.items.map((company) => ({ id: company.id, name: company.name }))
    : [];
  const folders = folderResult.status === "fulfilled" ? folderResult.value : [];
  const allArticles = allArticlesResult.status === "fulfilled" ? allArticlesResult.value.items : articles;
  const availableTags = Array.from(new Set(allArticles.flatMap((article) => article.tags || [])))
    .sort((left, right) => left.localeCompare(right));
  const currentFilters = {
    q,
    category,
    tag,
    visibility,
    status,
    scope: scope === "single" ? `client:${companyId}` : scope,
    sort,
    dir,
  };
  const hasFilters = Boolean(q || category || tag || visibility || status || scope !== "all");
  const scopeValue = scope === "single" ? `client:${companyId}` : scope;

  return (
    <div className="page">
      <PageHeader
        title="Articles"
        description={
          hasFilters
            ? `${articles.length} of ${allArticles.length} articles`
            : `${allArticles.length} article${allArticles.length === 1 ? "" : "s"}`
        }
        actions={
          canEdit(profile.role) ? (
            <Link href="/articles/new" className="btn btn-primary">
              <FilePlus2 />
              New article
            </Link>
          ) : undefined
        }
      />

      <div className="grid gap-8 lg:grid-cols-[12.5rem_minmax(0,1fr)]">
        <KbCategoryList
          folders={folders}
          total={allArticles.length}
          tags={availableTags}
          filters={currentFilters}
        />

        <div className="min-w-0">
          <FilterForm action="/articles" className="mb-4 flex flex-wrap items-center gap-2">
            {category && <input type="hidden" name="category" value={category} />}
            {tag && <input type="hidden" name="tag" value={tag} />}
            {sort !== "updated" && <input type="hidden" name="sort" value={sort} />}
            {dir !== "desc" && <input type="hidden" name="dir" value={dir} />}

            <label className="field-icon min-w-[14rem] flex-[1_1_16rem]">
              <Search className="filter-search-icon" />
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Search titles, summaries and content"
                aria-label="Search articles"
                className="field"
              />
            </label>

            <select
              name="scope"
              aria-label="Knowledge base"
              defaultValue={scopeValue}
              className="field w-auto min-w-[10.5rem] flex-1 sm:flex-none"
            >
              <option value="all">All knowledge bases</option>
              <option value="central">Central only</option>
              <option value="clients">All clients</option>
              {companies.length > 0 && (
                <optgroup label="Client">
                  {companies.map((company) => (
                    <option key={company.id} value={`client:${company.id}`}>
                      {company.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            <select
              name="status"
              aria-label="Status"
              defaultValue={status}
              className="field w-auto min-w-[8.5rem] flex-1 sm:flex-none"
            >
              <option value="">Any status</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>

            <select
              name="visibility"
              aria-label="Visibility"
              defaultValue={visibility}
              className="field w-auto min-w-[9rem] flex-1 sm:flex-none"
            >
              <option value="">Any visibility</option>
              <option value="internal">Internal</option>
              <option value="public">Public</option>
            </select>

            {hasFilters && (
              <Link href={buildArticlesHref({ sort, dir })} className="btn btn-ghost">
                <X />
                Clear
              </Link>
            )}
          </FilterForm>

          {(category || tag) && (
            <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-fg-2">
              {category && (
                <Link
                  href={buildArticlesHref(currentFilters, { category: "" })}
                  className="badge badge-orange hover:brightness-125"
                  title="Remove folder filter"
                >
                  Folder: {category}
                  <X />
                </Link>
              )}
              {tag && (
                <Link
                  href={buildArticlesHref(currentFilters, { tag: "" })}
                  className="badge badge-orange hover:brightness-125"
                  title="Remove tag filter"
                >
                  #{tag}
                  <X />
                </Link>
              )}
            </div>
          )}

          {error && <Notice tone="error" className="mb-4">{error.message}</Notice>}

          <ArticleTable
            articles={articles}
            companyNames={Object.fromEntries(companies.map((company) => [company.id, company.name]))}
            filters={currentFilters}
            showClient={scope !== "single"}
            hasFilters={hasFilters}
          />
        </div>
      </div>
    </div>
  );
}
