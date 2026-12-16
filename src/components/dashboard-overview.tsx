import Link from "@/components/app-link";
import {
  AlertCircle,
  ArrowRight,
  BookOpenText,
  Building2,
  CheckCircle2,
  Pin,
  Server,
} from "lucide-react";
import FavoriteArticles from "@/components/favorite-articles";
import NewMenu from "@/components/new-menu";
import QuickCapture from "@/components/quick-capture";
import RecentViews from "@/components/recent-views";
import WorkItemBoard from "@/components/work-item-board";
import { DetailList, PageHeader, SectionHeading, StatStrip } from "@/components/ui";
import { formatRelativeDate } from "@/lib/utils";
import type { WorkItem } from "@/types/database";

export type RecentItem = {
  id: string;
  kind: "article" | "asset";
  title: string;
  href: string;
  meta: string;
  client: string | null;
  draft: boolean;
  updatedAt?: string | null;
};

export type AttentionItem = {
  id: string;
  label: string;
  reason: string;
  href: string;
  kind: "article" | "asset" | "client";
};

type DashboardOverviewProps = {
  canEdit: boolean;
  stats: { articles: number; drafts: number; clients: number; assets: number; files: number };
  clientsWithArticles: number;
  clientsWithAssets: number;
  library: { folders: number; pinned: number; internal: number; public: number };
  assetTypes: Array<{ label: string; count: number }>;
  recentItems: RecentItem[];
  attention: AttentionItem[];
  pinned: Array<{ id: string; title: string; category: string }>;
  workItems: WorkItem[];
};

const kindIcons = {
  article: BookOpenText,
  asset: Server,
  client: Building2,
};

export default function DashboardOverview({
  canEdit,
  stats,
  clientsWithArticles,
  clientsWithAssets,
  library,
  assetTypes,
  recentItems,
  attention,
  pinned,
  workItems,
}: DashboardOverviewProps) {
  const openWorkItems = workItems.filter((item) => item.status === "open").length;

  return (
    <div className="page">
      <PageHeader
        title="Dashboard"
        actions={canEdit ? <NewMenu /> : undefined}
      />

      <StatStrip
        className="mb-10"
        items={[
          {
            label: "Articles",
            value: stats.articles,
            href: "/articles",
            detail: stats.drafts > 0 ? `${stats.drafts} draft${stats.drafts === 1 ? "" : "s"}` : "All published",
          },
          {
            label: "Clients",
            value: stats.clients,
            href: "/companies",
            detail: stats.clients > 0 ? `${clientsWithArticles} of ${stats.clients} have articles` : "None yet",
          },
          {
            label: "Assets",
            value: stats.assets,
            href: "/assets",
            detail: stats.clients > 0 ? `${clientsWithAssets} of ${stats.clients} clients covered` : "None yet",
          },
          { label: "Files", value: stats.files, detail: "Attached to records" },
        ]}
      />

      <div className="grid gap-x-10 gap-y-10 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-10">
          <section>
            <SectionHeading
              title="Recently updated"
              action={
                <Link href="/articles" className="inline-flex items-center gap-1 text-sm text-fg-2 hover:text-fg">
                  All articles
                  <ArrowRight className="h-4 w-4" />
                </Link>
              }
            />
            {recentItems.length === 0 ? (
              <p className="panel px-4 py-8 text-center text-sm text-fg-3">Nothing here yet.</p>
            ) : (
              <div className="panel stagger divide-line overflow-hidden">
                {recentItems.map((item) => {
                  const Icon = kindIcons[item.kind];
                  return (
                    <Link key={item.id} href={item.href} className="row-link group">
                      <Icon className="h-4 w-4 shrink-0 text-fg-3" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.9375rem] font-medium text-fg group-hover:text-white">
                          {item.title}
                        </span>
                        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[0.8125rem] text-fg-3">
                          <span className="truncate">{item.meta}</span>
                          {item.client && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate text-sky-300/90">{item.client}</span>
                            </>
                          )}
                        </span>
                      </span>
                      {item.draft && <span className="badge badge-sky">Draft</span>}
                      <span className="hidden shrink-0 text-[0.8125rem] text-fg-3 sm:block">
                        {formatRelativeDate(item.updatedAt)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <SectionHeading title="Needs attention" count={attention.length} />
            {attention.length === 0 ? (
              <div className="panel flex items-center gap-3 px-4 py-4 text-sm text-fg-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                Every client has articles, every asset has a client, and every article has a summary.
              </div>
            ) : (
              <div className="panel stagger divide-line overflow-hidden">
                {attention.slice(0, 8).map((item) => {
                  const Icon = kindIcons[item.kind];
                  return (
                    <Link key={item.id} href={item.href} className="row-link group">
                      <Icon className="h-4 w-4 shrink-0 text-fg-3" />
                      <span className="min-w-0 flex-1 truncate text-[0.9375rem] text-fg">{item.label}</span>
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-[0.8125rem] text-amber-300/90">
                        <AlertCircle className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">{item.reason}</span>
                      </span>
                    </Link>
                  );
                })}
                {attention.length > 8 && (
                  <p className="px-4 py-3 text-[0.8125rem] text-fg-3">
                    {attention.length - 8} more. The admin page lists every gap.
                  </p>
                )}
              </div>
            )}
          </section>
        </div>

        <aside className="min-w-0 space-y-10">
          <section>
            <SectionHeading title="Follow-ups" count={openWorkItems} />
            <QuickCapture />
            <WorkItemBoard items={workItems} />
          </section>

          {pinned.length > 0 && (
            <section>
              <SectionHeading title="Pinned" />
              <ul className="-mx-2 space-y-0.5">
                {pinned.map((article) => (
                  <li key={article.id}>
                    <Link
                      href={`/articles/${article.id}`}
                      className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-[0.9375rem] text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
                    >
                      <Pin className="h-4 w-4 shrink-0 text-accent-fg" />
                      <span className="truncate">{article.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <FavoriteArticles />
          <RecentViews />

          <section>
            <SectionHeading title="At a glance" />
            <DetailList
              items={[
                { label: "Folders", value: library.folders },
                { label: "Pinned articles", value: library.pinned },
                { label: "Internal only", value: library.internal },
                { label: "Public", value: library.public },
              ]}
            />
            {assetTypes.length > 0 && (
              <>
                <p className="mb-2 mt-6 text-[0.8125rem] font-medium text-fg-3">Assets by type</p>
                <DetailList
                  items={assetTypes.map((type) => ({
                    label: type.label,
                    value: type.count,
                  }))}
                />
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
