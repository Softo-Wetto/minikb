import Link from "@/components/app-link";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  ExternalLink,
  FilePlus2,
  FileText,
  Pencil,
  Plus,
  Server,
} from "lucide-react";
import CompanyAvatar from "@/components/company-avatar";
import { EmptyState, SectionHeading } from "@/components/ui";
import { loadWithUser, requireUser } from "@/lib/auth";
import {
  companyWorkspaceHref,
  normalizeClientView,
  type ClientView,
} from "@/lib/client-workspace";
import { getCompanyWebsiteHostname } from "@/lib/company-branding";
import { settleConcurrent } from "@/lib/concurrent-loaders";
import {
  equalsFilter,
  getRecord,
  getRecords,
} from "@/lib/pocketbase/server";
import { canEdit } from "@/lib/roles";
import { assetTypeLabel, formatRelativeDate, relativeDatePhrase } from "@/lib/utils";
import type { Article, Asset, Company } from "@/types/database";

function parsePage(value?: string | string[]) {
  const parsed = Number.parseInt(Array.isArray(value) ? value[0] : value || "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function CompanyTabs({
  companyId,
  view,
  articleTotal,
  assetTotal,
}: {
  companyId: string;
  view: ClientView;
  articleTotal: number;
  assetTotal: number;
}) {
  const tabs = [
    { label: "Overview", value: "overview" as const, count: null },
    { label: "Articles", value: "articles" as const, count: articleTotal },
    { label: "Assets", value: "assets" as const, count: assetTotal },
  ];

  return (
    <nav aria-label="Client sections" className="tabs mb-6">
      {tabs.map((tab) => (
        <Link
          key={tab.value}
          href={companyWorkspaceHref(companyId, tab.value)}
          scroll={false}
          aria-current={tab.value === view ? "page" : undefined}
          className="tab"
        >
          {tab.label}
          {tab.count !== null && <span className="tab-count tabular-nums">{tab.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

function Pagination({
  companyId,
  view,
  page,
  totalPages,
}: {
  companyId: string;
  view: Exclude<ClientView, "overview">;
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;

  const currentPage = Math.min(Math.max(page, 1), totalPages);

  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
      <p className="text-[13px] text-fg-3">
        Page {currentPage} of {totalPages}
      </p>
      <div className="flex items-center gap-2">
        {currentPage > 1 && (
          <Link
            href={companyWorkspaceHref(companyId, view, currentPage - 1)}
            scroll={false}
            className="btn btn-secondary btn-sm"
          >
            <ArrowLeft />
            Previous
          </Link>
        )}
        {currentPage < totalPages && (
          <Link
            href={companyWorkspaceHref(companyId, view, currentPage + 1)}
            scroll={false}
            className="btn btn-secondary btn-sm"
          >
            Next
            <ArrowRight />
          </Link>
        )}
      </div>
    </div>
  );
}

function ArticleRows({ articles, now }: { articles: Article[]; now: Date }) {
  return (
    <div className="stagger divide-line">
      {articles.map((article) => (
        <Link key={article.id} href={`/articles/${article.id}`} className="row-link group">
          <FileText className="h-4 w-4 shrink-0 text-fg-3" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[0.9375rem] font-medium text-fg group-hover:text-white">
              {article.title}
            </span>
            <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[13px] text-fg-3">
              <span className="truncate">{article.category || "General"}</span>
              {article.is_draft && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-sky-300/90">Draft</span>
                </>
              )}
            </span>
          </span>
          <span className="shrink-0 text-[13px] text-fg-3">
            {formatRelativeDate(article.updated_at || article.created_at, now)}
          </span>
        </Link>
      ))}
    </div>
  );
}

function AssetRows({ assets, now }: { assets: Asset[]; now: Date }) {
  return (
    <div className="stagger divide-line">
      {assets.map((asset) => (
        <Link key={asset.id} href={`/assets/${asset.id}`} className="row-link group">
          <Server className="h-4 w-4 shrink-0 text-fg-3" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[0.9375rem] font-medium text-fg group-hover:text-white">
              {asset.name}
            </span>
            <span className="mt-0.5 block truncate text-[13px] text-fg-3">
              {assetTypeLabel(asset.asset_type)}
            </span>
          </span>
          <span className="shrink-0 text-[13px] text-fg-3">
            {formatRelativeDate(asset.updated_at || asset.created_at, now)}
          </span>
        </Link>
      ))}
    </div>
  );
}

export default async function CompanyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    view?: string | string[];
    page?: string | string[];
  }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const view = normalizeClientView(
    Array.isArray(query.view) ? query.view[0] : query.view,
  );
  const requestedPage = parsePage(query.page);

  const [profile, [companyResult, articleResult, assetResult]] = await loadWithUser(requireUser, () => settleConcurrent([
    () => getRecord<Company>("companies", id),
    () => getRecords<Article>("articles", {
      fields: "id,title,category,is_draft,updated_at,created_at",
      filter: equalsFilter("company_id", id),
      sort: "-updated_at",
      page: view === "articles" ? requestedPage : 1,
      perPage: view === "articles" ? 50 : view === "overview" ? 6 : 1,
    }),
    () => getRecords<Asset>("assets", {
      fields: "id,name,asset_type,updated_at,created_at",
      filter: equalsFilter("company_id", id),
      sort: "-updated_at",
      page: view === "assets" ? requestedPage : 1,
      perPage: view === "assets" ? 50 : view === "overview" ? 6 : 1,
    }),
  ]));

  const company = companyResult.status === "fulfilled" ? companyResult.value : null;
  const articles = articleResult.status === "fulfilled" ? articleResult.value.items : [];
  const articleTotal = articleResult.status === "fulfilled" ? articleResult.value.totalItems : 0;
  const articlePage = articleResult.status === "fulfilled" ? articleResult.value.page : 1;
  const articleTotalPages = articleResult.status === "fulfilled"
    ? Math.max(articleResult.value.totalPages, 1)
    : 1;
  const assets = assetResult.status === "fulfilled" ? assetResult.value.items : [];
  const assetTotal = assetResult.status === "fulfilled" ? assetResult.value.totalItems : 0;
  const assetPage = assetResult.status === "fulfilled" ? assetResult.value.page : 1;
  const assetTotalPages = assetResult.status === "fulfilled"
    ? Math.max(assetResult.value.totalPages, 1)
    : 1;

  if (!company) {
    return (
      <div className="page">
        <EmptyState
          icon={Building2}
          title="Client not found"
          description="It may have been deleted."
          action={<Link href="/companies" className="btn btn-secondary">Back to clients</Link>}
        />
      </div>
    );
  }

  const editor = canEdit(profile.role);
  const hostname = getCompanyWebsiteHostname(company.website);
  const now = new Date();
  const newArticleHref = `/articles/new?companyId=${encodeURIComponent(company.id)}`;
  const newAssetHref = `/assets/new?companyId=${encodeURIComponent(company.id)}`;

  const articleEmpty = (
    <EmptyState
      icon={FileText}
      title="No articles for this client yet"
      action={editor ? <Link href={newArticleHref} className="btn btn-secondary btn-sm">New article</Link> : undefined}
    />
  );
  const assetEmpty = (
    <EmptyState
      icon={Server}
      title="No assets for this client yet"
      action={editor ? <Link href={newAssetHref} className="btn btn-secondary btn-sm">New asset</Link> : undefined}
    />
  );

  return (
    <div className="page">
      <Link
        href="/companies"
        className="mb-4 inline-flex items-center gap-1 text-sm text-fg-2 transition-colors hover:text-fg"
      >
        <ArrowLeft className="h-4 w-4" />
        Clients
      </Link>

      <header className="mb-6 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <CompanyAvatar name={company.name} website={company.website} size="lg" />
          <div className="min-w-0 pt-0.5">
            <h1 className="truncate text-[1.75rem] font-semibold leading-tight tracking-[-0.015em] text-fg">
              {company.name}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-3">
              {company.website ? (
                <a
                  href={company.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-w-0 items-center gap-1 text-fg-2 transition-colors hover:text-fg"
                >
                  <span className="truncate">{hostname || company.website}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              ) : (
                <span>No website</span>
              )}
              {/* On phones the two parts wrap onto separate lines, where a dot would dangle. */}
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span>Updated {relativeDatePhrase(company.updated_at || company.created_at, now)}</span>
            </div>
            {company.description && (
              <p className="mt-3 max-w-2xl text-[0.9375rem] leading-relaxed text-fg-2">
                {company.description}
              </p>
            )}
          </div>
        </div>

        {editor && (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link href={`/companies/${company.id}/edit`} className="btn btn-ghost">
              <Pencil />
              Edit
            </Link>
            <Link href={newAssetHref} className="btn btn-secondary">
              <Plus />
              New asset
            </Link>
            <Link href={newArticleHref} className="btn btn-primary">
              <FilePlus2 />
              New article
            </Link>
          </div>
        )}
      </header>

      <CompanyTabs
        companyId={company.id}
        view={view}
        articleTotal={articleTotal}
        assetTotal={assetTotal}
      />

      {view === "overview" && (
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <section>
            <SectionHeading
              title="Recent articles"
              action={
                articleTotal > articles.length ? (
                  <Link href={companyWorkspaceHref(company.id, "articles")} scroll={false} className="link text-sm">
                    View all {articleTotal}
                  </Link>
                ) : undefined
              }
            />
            <div className="panel overflow-hidden">
              {articles.length ? <ArticleRows articles={articles} now={now} /> : articleEmpty}
            </div>
          </section>
          <section>
            <SectionHeading
              title="Assets"
              action={
                assetTotal > assets.length ? (
                  <Link href={companyWorkspaceHref(company.id, "assets")} scroll={false} className="link text-sm">
                    View all {assetTotal}
                  </Link>
                ) : undefined
              }
            />
            <div className="panel overflow-hidden">
              {assets.length ? <AssetRows assets={assets} now={now} /> : assetEmpty}
            </div>
          </section>
        </div>
      )}

      {view === "articles" && (
        <div className="panel overflow-hidden">
          {articles.length ? <ArticleRows articles={articles} now={now} /> : articleEmpty}
          <Pagination
            companyId={company.id}
            view="articles"
            page={articlePage}
            totalPages={articleTotalPages}
          />
        </div>
      )}

      {view === "assets" && (
        <div className="panel overflow-hidden">
          {assets.length ? <AssetRows assets={assets} now={now} /> : assetEmpty}
          <Pagination
            companyId={company.id}
            view="assets"
            page={assetPage}
            totalPages={assetTotalPages}
          />
        </div>
      )}
    </div>
  );
}
