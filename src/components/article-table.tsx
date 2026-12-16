import Link from "@/components/app-link";
import { ArrowDown, ArrowUp, Building2, FileText, Globe2, LockKeyhole, Pin } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { buildArticlesHref, type ArticleFilters } from "@/lib/article-filters";
import { cn, formatRelativeDate } from "@/lib/utils";

type Article = {
  id: string;
  title: string;
  company_id?: string | null;
  category?: string | null;
  summary?: string | null;
  created_at: string | null;
  updated_at: string | null;
  is_pinned?: boolean | null;
  is_internal?: boolean | null;
  is_draft?: boolean | null;
};

function SortHeader({
  filters,
  label,
  sortKey,
  className,
}: {
  filters: ArticleFilters;
  label: string;
  sortKey: string;
  className?: string;
}) {
  const current = filters.sort || "updated";
  const active = current === sortKey;
  const ascending = filters.dir === "asc";
  const nextDir = active && !ascending ? "asc" : "desc";
  const Icon = ascending ? ArrowUp : ArrowDown;

  return (
    <th
      scope="col"
      className={className}
      aria-sort={active ? (ascending ? "ascending" : "descending") : undefined}
    >
      <Link
        href={buildArticlesHref(filters, { sort: sortKey, dir: nextDir })}
        className={cn(
          "inline-flex items-center gap-1 transition-colors hover:text-fg",
          active && "text-fg",
        )}
        title={`Sort by ${label.toLowerCase()}`}
      >
        {label}
        {active && <Icon className="h-3.5 w-3.5" />}
      </Link>
    </th>
  );
}

export default function ArticleTable({
  articles,
  companyNames,
  filters,
  showClient = true,
  hasFilters = false,
}: {
  articles: Article[];
  companyNames: Record<string, string>;
  filters: ArticleFilters;
  showClient?: boolean;
  hasFilters?: boolean;
}) {
  if (articles.length === 0) {
    return (
      <div className="panel">
        <EmptyState
          icon={FileText}
          title={hasFilters ? "No articles match these filters" : "No articles yet"}
          description={hasFilters ? "Try a different search, folder or status." : "Write the first one to start the knowledge base."}
          action={
            hasFilters ? (
              <Link href="/articles" className="btn btn-secondary">Clear filters</Link>
            ) : (
              <Link href="/articles/new" className="btn btn-primary">New article</Link>
            )
          }
        />
      </div>
    );
  }

  return (
    <div className="minikb-article-table panel overflow-hidden">
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <SortHeader filters={filters} label="Title" sortKey="name" />
              <SortHeader filters={filters} label="Folder" sortKey="category" className="hidden md:table-cell" />
              <SortHeader filters={filters} label="Status" sortKey="status" className="hidden lg:table-cell" />
              <SortHeader filters={filters} label="Updated" sortKey="updated" className="w-32 text-right" />
            </tr>
          </thead>

          <tbody className="stagger">
            {articles.map((article) => {
              const clientName = showClient && article.company_id
                ? companyNames[article.company_id] || "Client"
                : null;

              return (
                <tr key={article.id} className="group">
                  <td className="max-w-0 w-full">
                    <div className="flex items-center gap-2">
                      {article.is_pinned && (
                        <span title="Pinned" className="shrink-0">
                          <Pin className="h-3.5 w-3.5 text-accent-fg" />
                          <span className="sr-only">Pinned</span>
                        </span>
                      )}
                      <Link
                        href={`/articles/${article.id}`}
                        className="stretched-link truncate font-medium text-fg group-hover:text-white"
                      >
                        {article.title}
                      </Link>
                    </div>
                    {(article.summary || clientName) && (
                      <div className="mt-0.5 flex min-w-0 items-center gap-2 text-sm text-fg-3">
                        {clientName && (
                          <span className="inline-flex shrink-0 items-center gap-1 text-sky-300/90">
                            <Building2 className="h-3.5 w-3.5" />
                            {clientName}
                          </span>
                        )}
                        {clientName && article.summary && <span aria-hidden="true">·</span>}
                        {article.summary && <span className="truncate">{article.summary}</span>}
                      </div>
                    )}
                  </td>
                  <td className="hidden whitespace-nowrap text-fg-2 md:table-cell">
                    {article.category || "General"}
                  </td>
                  <td className="hidden whitespace-nowrap lg:table-cell">
                    <span className="inline-flex items-center gap-2">
                      {article.is_draft ? (
                        <span className="badge badge-sky">Draft</span>
                      ) : (
                        <span className="text-sm text-fg-2">Published</span>
                      )}
                      {article.is_internal ? (
                        <span title="Internal only">
                          <LockKeyhole className="h-3.5 w-3.5 text-fg-3" />
                          <span className="sr-only">Internal</span>
                        </span>
                      ) : (
                        <span title="Public">
                          <Globe2 className="h-3.5 w-3.5 text-emerald-300/80" />
                          <span className="sr-only">Public</span>
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="whitespace-nowrap text-right text-sm text-fg-3">
                    {formatRelativeDate(article.updated_at || article.created_at)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
