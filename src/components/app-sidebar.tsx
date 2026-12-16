"use client";

import Link from "@/components/app-link";
import { usePathname, useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import {
  BookOpenText,
  Clock3,
  Building2,
  FilePlus2,
  FolderTree,
  LayoutDashboard,
  LayoutTemplate,
  Plus,
  Search,
  Server,
  ShieldCheck,
  Star,
} from "lucide-react";
import CompanyAvatar from "@/components/company-avatar";
import MiniKbLogo from "@/components/minikb-logo";
import NewMenu from "@/components/new-menu";
import UserMenu from "@/components/user-menu";
import type { ClientContext } from "@/hooks/use-client-context";
import {
  companyWorkspaceHref,
  normalizeClientView,
  type ClientView,
} from "@/lib/client-workspace";
import { getCompanyWebsiteHostname } from "@/lib/company-branding";
import {
  readRecentArticles,
  subscribeToRecentArticles,
  type RecentArticle,
} from "@/lib/recent-articles";
import type { ShellProfile } from "@/components/app-shell";

const LIBRARY_PATHS = ["/articles/favorites", "/articles/folders", "/articles/templates"];
const RECENT_LIMIT = 4;
const noRecentArticles: RecentArticle[] = [];

function isWithin(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function AppSidebar({
  profile,
  context,
  onOpenSearch,
}: {
  profile: ShellProfile | null;
  context: ClientContext;
  onOpenSearch: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const role = profile?.role ?? "viewer";
  const canEdit = role === "admin" || role === "editor";
  const { clientId, company, counts } = context;
  const inLibrary = LIBRARY_PATHS.some((path) => isWithin(pathname, path));

  const mainNav = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard, active: pathname === "/" },
    {
      href: "/articles",
      label: "Articles",
      icon: BookOpenText,
      active: !clientId && !inLibrary && isWithin(pathname, "/articles"),
    },
    {
      href: "/companies",
      label: "Clients",
      icon: Building2,
      active: !clientId && isWithin(pathname, "/companies"),
    },
    {
      href: "/assets",
      label: "Assets",
      icon: Server,
      active: !clientId && isWithin(pathname, "/assets"),
    },
  ];

  const libraryNav = [
    { href: "/articles/favorites", label: "Favorites", icon: Star },
    { href: "/articles/folders", label: "Folders", icon: FolderTree },
    { href: "/articles/templates", label: "Templates", icon: LayoutTemplate },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-4">
        <Link href="/" className="group rounded-md" aria-label="MiniKB dashboard">
          <MiniKbLogo markClassName="transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-105" />
        </Link>
        {canEdit && <NewMenu variant="icon" />}
      </div>

      <div className="px-3 pb-2">
        <button
          type="button"
          onClick={onOpenSearch}
          className="group flex h-9 w-full items-center gap-2.5 rounded-lg border border-line bg-canvas/60 px-2.5 text-left text-sm text-fg-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)] transition-colors hover:border-line-2 hover:bg-surface-2 hover:text-fg-2"
        >
          <Search className="h-4 w-4 shrink-0 transition-colors group-hover:text-fg-2" />
          <span className="flex-1">Search</span>
          <kbd className="kbd">Ctrl K</kbd>
        </button>
      </div>

      <nav aria-label="Main" className="min-h-0 flex-1 space-y-6 overflow-y-auto px-3 pb-4 pt-2">
        <div className="space-y-0.5">
          {mainNav.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className="nav-item"
              >
                <Icon />
                {item.label}
              </Link>
            );
          })}
        </div>

        {clientId && (
          <ClientSection
            clientId={clientId}
            companyName={company?.name}
            website={company?.website}
            counts={counts}
            canEdit={canEdit}
            pathname={pathname}
            view={normalizeClientView(searchParams.get("view"))}
          />
        )}

        <div>
          <p className="nav-heading">Library</p>
          <div className="space-y-0.5">
            {libraryNav.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isWithin(pathname, item.href) ? "page" : undefined}
                  className="nav-item"
                >
                  <Icon />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>

        <RecentSection pathname={pathname} />

        {role === "admin" && (
          <div>
            <p className="nav-heading">Workspace</p>
            <Link
              href="/admin"
              aria-current={isWithin(pathname, "/admin") ? "page" : undefined}
              className="nav-item"
            >
              <ShieldCheck />
              Admin
            </Link>
          </div>
        )}
      </nav>

      <div className="shrink-0 border-t border-line p-3">
        <UserMenu profile={profile} />
      </div>
    </div>
  );
}

/** The last few articles opened in this browser, for jumping back quickly. */
function RecentSection({ pathname }: { pathname: string }) {
  const items = useSyncExternalStore(subscribeToRecentArticles, readRecentArticles, () => noRecentArticles);
  if (items.length === 0) return null;

  return (
    <div>
      <p className="nav-heading">Recent</p>
      <div className="space-y-px">
        {items.slice(0, RECENT_LIMIT).map((item) => {
          const href = `/articles/${item.id}`;
          return (
            <Link
              key={item.id}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className="nav-sub"
              title={item.title}
            >
              <Clock3 className="h-3.5 w-3.5 shrink-0 opacity-70" />
              <span className="truncate">{item.title}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function ClientSection({
  clientId,
  companyName,
  website,
  counts,
  canEdit,
  pathname,
  view,
}: {
  clientId: string;
  companyName?: string;
  website?: string | null;
  counts: ClientContext["counts"];
  canEdit: boolean;
  pathname: string;
  view: ClientView;
}) {
  const companyPath = companyWorkspaceHref(clientId, "overview");
  const activeSection: ClientView | null = pathname.startsWith("/articles/")
    ? "articles"
    : pathname.startsWith("/assets/")
      ? "assets"
      : pathname.startsWith("/companies/")
        ? view
        : null;
  const clientItems = [
    {
      label: "Overview",
      icon: Building2,
      section: "overview" as const,
      count: counts ? counts.articles + counts.assets : null,
    },
    { label: "Articles", icon: BookOpenText, section: "articles" as const, count: counts?.articles ?? null },
    { label: "Assets", icon: Server, section: "assets" as const, count: counts?.assets ?? null },
  ];
  const hostname = getCompanyWebsiteHostname(website);

  return (
    <div>
      <p className="nav-heading">Client</p>
      <div className="mb-1.5 flex items-center gap-2.5 px-2.5 py-1.5">
        <CompanyAvatar name={companyName || "Client"} website={website} size="xs" />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-fg">{companyName || "Loading client…"}</p>
          {hostname && <p className="truncate text-[0.8125rem] text-fg-3">{hostname}</p>}
        </div>
      </div>
      <div className="space-y-0.5">
        {clientItems.map((item) => {
          const Icon = item.icon;
          const active = item.section === activeSection;
          const href = companyWorkspaceHref(clientId, item.section);
          const stayingOnCompanyPage = pathname === companyPath;

          return (
            <Link
              key={item.section}
              href={href}
              scroll={!stayingOnCompanyPage}
              aria-current={active ? "page" : undefined}
              className="nav-item nav-item-client"
            >
              <Icon />
              {item.label}
              {item.count !== null && <span className="nav-count">{item.count}</span>}
            </Link>
          );
        })}
      </div>
      {canEdit && (
        <div className="mt-2 flex gap-1.5 px-1">
          <Link
            href={`/articles/new?companyId=${encodeURIComponent(clientId)}`}
            className="btn btn-ghost btn-sm flex-1 border border-line"
          >
            <FilePlus2 />
            Article
          </Link>
          <Link
            href={`/assets/new?companyId=${encodeURIComponent(clientId)}`}
            className="btn btn-ghost btn-sm flex-1 border border-line"
          >
            <Plus />
            Asset
          </Link>
        </div>
      )}
    </div>
  );
}
