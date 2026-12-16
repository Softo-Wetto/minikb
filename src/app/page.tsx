import DashboardOverview, { type AttentionItem, type RecentItem } from "@/components/dashboard-overview";
import { settleConcurrent } from "@/lib/concurrent-loaders";
import { getRecords } from "@/lib/pocketbase/server";
import { loadWithUser, requireUser } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { assetTypeLabel, formatDate } from "@/lib/utils";
import type { Article, Asset, Attachment, Company, WorkItem } from "@/types/database";

const STALE_AFTER_DAYS = 90;

function timeOf(value?: string | null) {
  const time = value ? new Date(value).getTime() : Number.NaN;
  return Number.isFinite(time) ? time : 0;
}

export default async function HomePage() {
  const [profile, [articlesResult, assetsResult, companiesResult, attachmentsResult, workItemsResult]] = await loadWithUser(requireUser, () => settleConcurrent([
    () => getRecords<Article>("articles", {
      fields: "id,title,category,summary,company_id,created_at,updated_at,is_pinned,is_internal,is_draft",
      sort: "-updated_at",
    }),
    () => getRecords<Asset>("assets", {
      fields: "id,name,asset_type,company_id,created_at,updated_at",
      sort: "-updated_at",
    }),
    () => getRecords<Company>("companies", {
      fields: "id,name,website",
      sort: "name",
    }),
    // Only the total is shown, so ask for a single row.
    () => getRecords<Attachment>("attachments", { fields: "id", perPage: 1 }),
    () => getRecords<WorkItem>("work_items", {
      fields: "id,kind,status,title,note,due_at,article_id,company_id,created_by,created_at,updated_at",
      sort: "due_at",
    }),
  ]));

  const articles = articlesResult.status === "fulfilled" ? articlesResult.value.items : [];
  const assets = assetsResult.status === "fulfilled" ? assetsResult.value.items : [];
  const companies = companiesResult.status === "fulfilled" ? companiesResult.value.items : [];
  const attachmentCount = attachmentsResult.status === "fulfilled" ? attachmentsResult.value.totalItems : 0;
  const workItems = workItemsResult.status === "fulfilled" ? workItemsResult.value.items : [];
  const companyNames = new Map(companies.map((company) => [company.id, company.name]));

  const recentItems: RecentItem[] = [
    ...articles.slice(0, 8).map((article) => ({
      id: `article-${article.id}`,
      kind: "article" as const,
      title: article.title,
      href: `/articles/${article.id}`,
      meta: article.category || "General",
      client: article.company_id ? companyNames.get(article.company_id) ?? null : null,
      draft: Boolean(article.is_draft),
      updatedAt: article.updated_at || article.created_at,
    })),
    ...assets.slice(0, 4).map((asset) => ({
      id: `asset-${asset.id}`,
      kind: "asset" as const,
      title: asset.name,
      href: `/assets/${asset.id}`,
      meta: assetTypeLabel(asset.asset_type),
      client: asset.company_id ? companyNames.get(asset.company_id) ?? null : null,
      draft: false,
      updatedAt: asset.updated_at || asset.created_at,
    })),
  ]
    .sort((left, right) => timeOf(right.updatedAt) - timeOf(left.updatedAt))
    .slice(0, 8);

  const articleCompanyIds = new Set(articles.map((article) => article.company_id).filter(Boolean));
  const assetCompanyIds = new Set(assets.map((asset) => asset.company_id).filter(Boolean));
  const latestArticleTime = Math.max(0, ...articles.map((article) => timeOf(article.updated_at || article.created_at)));
  const staleThreshold = latestArticleTime - STALE_AFTER_DAYS * 86_400_000;
  const companiesWithoutArticles = companies.filter((company) => !articleCompanyIds.has(company.id));
  const companiesWithoutAssets = companies.filter((company) => !assetCompanyIds.has(company.id));

  const attention: AttentionItem[] = [
    ...companiesWithoutArticles.map((company) => ({
      id: `no-articles-${company.id}`,
      label: company.name,
      reason: "Client has no articles",
      href: `/companies/${company.id}`,
      kind: "client" as const,
    })),
    ...assets
      .filter((asset) => !asset.company_id)
      .map((asset) => ({
        id: `unassigned-${asset.id}`,
        label: asset.name,
        reason: "Asset has no client",
        href: `/assets/${asset.id}/edit`,
        kind: "asset" as const,
      })),
    ...articles
      .filter((article) => !article.summary?.trim())
      .map((article) => ({
        id: `summary-${article.id}`,
        label: article.title,
        reason: "Missing summary",
        href: `/articles/${article.id}/edit`,
        kind: "article" as const,
      })),
    ...articles
      .filter((article) => {
        const time = timeOf(article.updated_at || article.created_at);
        return staleThreshold > 0 && time > 0 && time < staleThreshold;
      })
      .map((article) => ({
        id: `stale-${article.id}`,
        label: article.title,
        reason: `Not updated since ${formatDate(article.updated_at || article.created_at)}`,
        href: `/articles/${article.id}/edit`,
        kind: "article" as const,
      })),
  ];

  const assetTypeCounts = new Map<string, number>();
  for (const asset of assets) {
    const label = assetTypeLabel(asset.asset_type);
    assetTypeCounts.set(label, (assetTypeCounts.get(label) || 0) + 1);
  }

  return (
    <DashboardOverview
      canEdit={canEdit(profile.role)}
      stats={{
        articles: articles.length,
        drafts: articles.filter((article) => article.is_draft).length,
        clients: companies.length,
        assets: assets.length,
        files: attachmentCount,
      }}
      clientsWithArticles={companies.length - companiesWithoutArticles.length}
      clientsWithAssets={companies.length - companiesWithoutAssets.length}
      library={{
        folders: new Set(articles.map((article) => article.category || "General")).size,
        pinned: articles.filter((article) => article.is_pinned).length,
        internal: articles.filter((article) => article.is_internal).length,
        public: articles.filter((article) => !article.is_internal).length,
      }}
      assetTypes={Array.from(assetTypeCounts, ([label, count]) => ({ label, count })).sort(
        (left, right) => right.count - left.count || left.label.localeCompare(right.label),
      )}
      recentItems={recentItems}
      attention={attention}
      pinned={articles
        .filter((article) => article.is_pinned)
        .slice(0, 6)
        .map((article) => ({ id: article.id, title: article.title, category: article.category || "General" }))}
      workItems={workItems}
    />
  );
}
