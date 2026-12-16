import Link from "@/components/app-link";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import AdminSettingsForm from "@/components/admin-settings-form";
import AdminUserManagement from "@/components/admin-user-management";
import { DetailList, PageHeader, SectionHeading, StatStrip } from "@/components/ui";
import { getAdminSettings } from "@/lib/admin-settings";
import { getArticleFolderOptions } from "@/lib/article-folders";
import { buildArticlesHref } from "@/lib/article-filters";
import { requireAdmin } from "@/lib/auth";
import { companyWorkspaceHref } from "@/lib/client-workspace";
import { getRecords } from "@/lib/pocketbase/server";
import { POCKETBASE_URL } from "@/lib/pocketbase/config";
import { assetTypeLabel, formatDate, formatRelativeDate } from "@/lib/utils";
import type {
  ActivityLog,
  AppRole,
  Article,
  Asset,
  Attachment,
  Company,
  RawPocketBaseRecord,
  UserProfile,
} from "@/types/database";

type AdminUser = RawPocketBaseRecord & Pick<UserProfile, "username" | "full_name" | "email" | "role">;
type AdminArticle = RawPocketBaseRecord &
  Pick<Article, "title" | "summary" | "category" | "company_id" | "is_draft" | "is_internal">;
type AdminAsset = RawPocketBaseRecord & Pick<Asset, "name" | "asset_type" | "company_id">;
type AdminCompany = RawPocketBaseRecord & Pick<Company, "name">;
type AdminAttachment = RawPocketBaseRecord & Pick<Attachment, "file_name" | "article_id" | "asset_id">;
type AdminActivityLog = RawPocketBaseRecord &
  Pick<ActivityLog, "action" | "target_collection" | "record_id" | "record_label" | "detail" | "actor">;

type HealthGroup = {
  title: string;
  count: number;
  items: Array<{ label: string; detail?: string; href: string }>;
};

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "users", label: "Users" },
  { value: "settings", label: "Settings" },
  { value: "activity", label: "Activity" },
] as const;

type AdminTab = (typeof TABS)[number]["value"];

function normalizeTab(value?: string | string[]): AdminTab {
  const tab = Array.isArray(value) ? value[0] : value;
  return TABS.some((item) => item.value === tab) ? (tab as AdminTab) : "overview";
}

async function loadItems<T extends RawPocketBaseRecord>(
  collection: string,
  options: Parameters<typeof getRecords<T>>[1],
) {
  try {
    const { items } = await getRecords<T>(collection, options);
    return items;
  } catch {
    return [];
  }
}

function isOlderThan(value: string | null | undefined, days: number) {
  if (!value) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  return Date.now() - date.getTime() > days * 24 * 60 * 60 * 1000;
}

function roleCount(users: AdminUser[], role: AppRole) {
  return users.filter((user) => user.role === role).length;
}

/** A count that opens the matching list. */
function StatLink({ href, value }: { href: string; value: number }) {
  return (
    <Link href={href} className="tabular-nums text-fg transition-colors hover:text-accent-fg hover:underline">
      {value}
    </Link>
  );
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  await requireAdmin();
  const tab = normalizeTab((await searchParams).tab);

  return (
    <div className="page">
      <PageHeader title="Admin" />

      <nav aria-label="Admin sections" className="tabs mb-8">
        {TABS.map((item) => (
          <Link
            key={item.value}
            href={item.value === "overview" ? "/admin" : `/admin?tab=${item.value}`}
            scroll={false}
            aria-current={item.value === tab ? "page" : undefined}
            className="tab"
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {tab === "overview" && <OverviewTab />}
      {tab === "users" && <UsersTab />}
      {tab === "settings" && <SettingsTab />}
      {tab === "activity" && <ActivityTab />}
    </div>
  );
}

async function OverviewTab() {
  const [users, articles, assets, companies, attachments, folders] = await Promise.all([
    loadItems<AdminUser>("users", { fields: "id,role", perPage: 500 }),
    loadItems<AdminArticle>("articles", {
      fields: "id,title,summary,category,company_id,is_draft,is_internal,created_at,updated_at",
      sort: "-updated_at",
      perPage: 500,
    }),
    loadItems<AdminAsset>("assets", {
      fields: "id,name,asset_type,company_id",
      sort: "-updated_at",
      perPage: 500,
    }),
    loadItems<AdminCompany>("companies", { fields: "id,name", sort: "name", perPage: 500 }),
    loadItems<AdminAttachment>("attachments", {
      fields: "id,file_name,article_id,asset_id",
      sort: "-created_at",
      perPage: 500,
    }),
    getArticleFolderOptions().catch(() => []),
  ]);

  const draftArticles = articles.filter((article) => article.is_draft);
  const internalArticles = articles.filter((article) => article.is_internal);
  const articlesMissingSummary = articles.filter((article) => !article.summary?.trim());
  const articlesWithoutFolder = articles.filter((article) => !article.category?.trim());
  const staleDrafts = draftArticles.filter((article) =>
    isOlderThan(article.updated_at || article.created_at, 14)
  );

  const articleCompanyIds = new Set(articles.map((article) => article.company_id).filter(Boolean));
  const assetCompanyIds = new Set(assets.map((asset) => asset.company_id).filter(Boolean));
  const companiesWithoutDocs = companies.filter((company) => !articleCompanyIds.has(company.id));
  const companiesWithoutAssets = companies.filter((company) => !assetCompanyIds.has(company.id));
  const assetsWithoutCompany = assets.filter((asset) => !asset.company_id);
  const orphanAttachments = attachments.filter((file) => !file.article_id && !file.asset_id);
  const emptyFolders = folders.filter((folder) => folder.articleCount === 0);

  const healthGroups: HealthGroup[] = [
    {
      title: "Articles without a summary",
      count: articlesMissingSummary.length,
      items: articlesMissingSummary.map((article) => ({
        label: article.title,
        href: `/articles/${article.id}/edit`,
      })),
    },
    {
      title: "Drafts untouched for 2 weeks",
      count: staleDrafts.length,
      items: staleDrafts.map((article) => ({
        label: article.title,
        detail: formatRelativeDate(article.updated_at || article.created_at),
        href: `/articles/${article.id}/edit`,
      })),
    },
    {
      title: "Articles without a folder",
      count: articlesWithoutFolder.length,
      items: articlesWithoutFolder.map((article) => ({
        label: article.title,
        href: `/articles/${article.id}/edit`,
      })),
    },
    {
      title: "Clients without articles",
      count: companiesWithoutDocs.length,
      items: companiesWithoutDocs.map((company) => ({
        label: company.name,
        href: `/companies/${company.id}`,
      })),
    },
    {
      title: "Clients without assets",
      count: companiesWithoutAssets.length,
      items: companiesWithoutAssets.map((company) => ({
        label: company.name,
        href: companyWorkspaceHref(company.id, "assets"),
      })),
    },
    {
      title: "Assets without a client",
      count: assetsWithoutCompany.length,
      items: assetsWithoutCompany.map((asset) => ({
        label: asset.name,
        detail: assetTypeLabel(asset.asset_type),
        href: `/assets/${asset.id}/edit`,
      })),
    },
    {
      title: "Empty folders",
      count: emptyFolders.length,
      items: emptyFolders.map((folder) => ({
        label: folder.name,
        href: "/articles/folders",
      })),
    },
    {
      title: "Files not attached to anything",
      count: orphanAttachments.length,
      items: orphanAttachments.map((file) => ({
        label: file.file_name,
        href: "/admin",
      })),
    },
  ];

  const openGroups = healthGroups.filter((group) => group.count > 0);
  const clearGroups = healthGroups.filter((group) => group.count === 0);

  return (
    <div className="space-y-10">
      <StatStrip
        items={[
          { label: "Users", value: users.length, detail: `${roleCount(users, "admin")} admin`, href: "/admin?tab=users" },
          { label: "Articles", value: articles.length, detail: `${draftArticles.length} drafts`, href: "/articles" },
          { label: "Clients", value: companies.length, detail: `${companies.length - companiesWithoutDocs.length} with articles`, href: "/companies" },
          { label: "Assets", value: assets.length, detail: `${assetsWithoutCompany.length} without a client`, href: "/assets" },
          { label: "Files", value: attachments.length },
        ]}
      />

      <div className="grid items-start gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section>
          <SectionHeading title="Cleanup" count={openGroups.reduce((sum, group) => sum + group.count, 0)} />
          {openGroups.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-fg-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              Nothing to tidy up.
            </p>
          ) : (
            <div className="space-y-4">
              {openGroups.map((group) => (
                <div key={group.title} className="panel overflow-hidden">
                  <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
                    <h3 className="flex items-center gap-2 text-sm font-medium text-fg">
                      <AlertCircle className="h-4 w-4 text-amber-300/90" />
                      {group.title}
                    </h3>
                    <span className="text-sm tabular-nums text-fg-3">{group.count}</span>
                  </div>
                  <div className="divide-line">
                    {group.items.slice(0, 5).map((item) => (
                      <Link
                        key={`${item.href}-${item.label}`}
                        href={item.href}
                        className="row-link group py-2.5 text-[0.9375rem]"
                      >
                        <span className="min-w-0 flex-1 truncate group-hover:text-white">{item.label}</span>
                        {item.detail && (
                          <span className="shrink-0 text-[13px] text-fg-3">{item.detail}</span>
                        )}
                      </Link>
                    ))}
                    {group.count > 5 && (
                      <p className="px-4 py-2.5 text-[13px] text-fg-3">{group.count - 5} more</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {clearGroups.length > 0 && openGroups.length > 0 && (
            <p className="mt-4 flex items-start gap-2 text-[13px] text-fg-3">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300/80" />
              <span>Clear: {clearGroups.map((group) => group.title.toLowerCase()).join(", ")}.</span>
            </p>
          )}
        </section>

        <aside className="space-y-8">
          <section>
            <SectionHeading title="Articles" />
            <DetailList
              items={[
                {
                  label: "Published",
                  value: <StatLink href={buildArticlesHref({}, { status: "published" })} value={articles.length - draftArticles.length} />,
                },
                {
                  label: "Drafts",
                  value: <StatLink href={buildArticlesHref({}, { status: "draft" })} value={draftArticles.length} />,
                },
                {
                  label: "Internal only",
                  value: <StatLink href={buildArticlesHref({}, { visibility: "internal" })} value={internalArticles.length} />,
                },
                {
                  label: "Public",
                  value: <StatLink href={buildArticlesHref({}, { visibility: "public" })} value={articles.length - internalArticles.length} />,
                },
                { label: "Folders", value: <StatLink href="/articles/folders" value={folders.length} /> },
              ]}
            />
          </section>

          <section>
            <SectionHeading title="Database" />
            <p className="flex items-center gap-2 text-sm text-fg-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
              PocketBase connected
            </p>
            <p className="mt-1 break-all text-[13px] text-fg-3">{POCKETBASE_URL}</p>
            <p className="mt-3 text-[13px] leading-relaxed text-fg-3">
              Local checks: <code className="whitespace-nowrap text-fg-2">npm run pb:check</code>,{" "}
              <code className="whitespace-nowrap text-fg-2">npm run pb:import</code>
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}

async function UsersTab() {
  const users = await loadItems<AdminUser>("users", {
    fields: "id,username,full_name,email,role,created_at",
    sort: "-created_at",
    perPage: 500,
  });

  return <AdminUserManagement users={users} />;
}

async function SettingsTab() {
  const [settings, folders] = await Promise.all([
    getAdminSettings(),
    getArticleFolderOptions().catch(() => []),
  ]);

  return <AdminSettingsForm settings={settings} folders={folders.map((folder) => folder.name)} />;
}

async function ActivityTab() {
  const activityLogs = await loadItems<AdminActivityLog>("activity_logs", {
    fields: "id,action,target_collection,record_id,record_label,detail,actor,created_at",
    sort: "-created_at",
    perPage: 50,
  });

  if (activityLogs.length === 0) {
    return <p className="text-sm text-fg-3">No activity yet. Role and settings changes appear here.</p>;
  }

  return (
    <div className="panel divide-line overflow-hidden">
      {activityLogs.map((log) => (
        <div key={log.id} className="flex items-start justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-[0.9375rem] text-fg">{log.record_label || log.action}</p>
            <p className="mt-0.5 text-[13px] text-fg-3">{log.detail || log.action}</p>
          </div>
          <span className="shrink-0 text-[13px] text-fg-3" title={formatDate(log.created_at)}>
            {formatRelativeDate(log.created_at)}
          </span>
        </div>
      ))}
    </div>
  );
}
