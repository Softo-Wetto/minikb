export type ArticleFilters = {
  q?: string;
  category?: string;
  tag?: string;
  visibility?: string;
  status?: string;
  companyId?: string;
  scope?: string;
  sort?: string;
  dir?: string;
};

/** Builds an /articles URL from the current filters plus `changes`, omitting empty values. */
export function buildArticlesHref(filters: ArticleFilters, changes: Partial<ArticleFilters> = {}) {
  const params = new URLSearchParams();
  const next = { ...filters, ...changes };

  for (const [key, value] of Object.entries(next)) {
    if (!value) continue;
    if (key === "scope" && value === "all") continue;
    if (key === "sort" && value === "updated" && next.dir !== "asc") continue;
    if (key === "dir" && value === "desc") continue;
    params.set(key, value);
  }

  const query = params.toString();
  return query ? `/articles?${query}` : "/articles";
}

/**
 * The knowledge-base picker is one select: "all", "central", "clients" or
 * "client:<id>". Older links pass `companyId` on its own, which still works.
 */
export function parseArticleScope(scope = "all", companyId = "") {
  if (scope.startsWith("client:")) {
    return { scope: "single", companyId: scope.slice("client:".length) };
  }

  if (companyId.trim() && (scope === "single" || scope === "all")) {
    return { scope: "single", companyId: companyId.trim() };
  }

  if (scope === "central" || scope === "clients") return { scope, companyId: "" };
  return { scope: "all", companyId: "" };
}
