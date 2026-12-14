"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  BookOpenText,
  Building2,
  CornerDownLeft,
  FilePlus2,
  FolderTree,
  History,
  LayoutDashboard,
  LayoutTemplate,
  LoaderCircle,
  Plus,
  Search,
  Server,
  ShieldCheck,
  Star,
  UserRound,
} from "lucide-react";
import { runGuardedNavigation } from "@/hooks/use-unsaved-changes-guard";
import { getClientRecords } from "@/lib/pocketbase/client";
import {
  readRecentArticles,
  subscribeToRecentArticles,
  type RecentArticle,
} from "@/lib/recent-articles";
import { cn } from "@/lib/utils";
import type { RawPocketBaseRecord } from "@/types/database";

type PaletteItem = {
  id: string;
  label: string;
  detail?: string;
  href: string;
  group: string;
  icon: typeof Search;
};

const emptyRecent: RecentArticle[] = [];

function escapeFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function matches(label: string, query: string) {
  return label.toLowerCase().includes(query.toLowerCase());
}

export default function CommandPalette({
  open,
  onClose,
  role,
}: {
  open: boolean;
  onClose: () => void;
  role: "admin" | "editor" | "viewer";
}) {
  if (!open) return null;
  return <PaletteDialog onClose={onClose} role={role} />;
}

function PaletteDialog({
  onClose,
  role,
}: {
  onClose: () => void;
  role: "admin" | "editor" | "viewer";
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const [query, setQuery] = useState("");
  const [remote, setRemote] = useState<{ query: string; items: PaletteItem[] } | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const recent = useSyncExternalStore(subscribeToRecentArticles, readRecentArticles, () => emptyRecent);
  const canEdit = role === "admin" || role === "editor";
  const trimmed = query.trim();
  const searching = trimmed.length >= 2 && remote?.query !== trimmed;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (trimmed.length < 2) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const escaped = escapeFilterValue(trimmed);

      try {
        const [articles, companies, assets] = await Promise.all([
          getClientRecords<RawPocketBaseRecord & { title: string; category?: string | null; summary?: string | null }>(
            "articles",
            new URLSearchParams({
              page: "1",
              perPage: "6",
              fields: "id,title,summary,category",
              filter: `title ~ "${escaped}" || summary ~ "${escaped}" || category ~ "${escaped}"`,
            }),
          ),
          getClientRecords<RawPocketBaseRecord & { name: string; website?: string | null }>(
            "companies",
            new URLSearchParams({
              page: "1",
              perPage: "4",
              fields: "id,name,website",
              filter: `name ~ "${escaped}" || website ~ "${escaped}" || description ~ "${escaped}"`,
            }),
          ),
          getClientRecords<RawPocketBaseRecord & { name: string; asset_type?: string | null }>(
            "assets",
            new URLSearchParams({
              page: "1",
              perPage: "4",
              fields: "id,name,asset_type",
              filter: `name ~ "${escaped}" || description ~ "${escaped}" || asset_type ~ "${escaped}"`,
            }),
          ),
        ]);

        if (cancelled) return;
        setRemote({
          query: trimmed,
          items: [
            ...articles.items.map((article) => ({
              id: `article-${article.id}`,
              label: article.title,
              detail: article.category || undefined,
              href: `/articles/${article.id}`,
              group: "Articles",
              icon: BookOpenText,
            })),
            ...companies.items.map((company) => ({
              id: `company-${company.id}`,
              label: company.name,
              detail: company.website?.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") || undefined,
              href: `/companies/${company.id}`,
              group: "Clients",
              icon: Building2,
            })),
            ...assets.items.map((asset) => ({
              id: `asset-${asset.id}`,
              label: asset.name,
              detail: asset.asset_type?.replace(/_/g, " ") || undefined,
              href: `/assets/${asset.id}`,
              group: "Assets",
              icon: Server,
            })),
          ],
        });
      } catch {
        if (!cancelled) setRemote({ query: trimmed, items: [] });
      }
    }, 160);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [trimmed]);

  const commands = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [
      { id: "go-dashboard", label: "Dashboard", href: "/", group: "Go to", icon: LayoutDashboard },
      { id: "go-articles", label: "Articles", href: "/articles", group: "Go to", icon: BookOpenText },
      { id: "go-clients", label: "Clients", href: "/companies", group: "Go to", icon: Building2 },
      { id: "go-assets", label: "Assets", href: "/assets", group: "Go to", icon: Server },
      { id: "go-favorites", label: "Favorites", href: "/articles/favorites", group: "Go to", icon: Star },
      { id: "go-folders", label: "Folders", href: "/articles/folders", group: "Go to", icon: FolderTree },
      { id: "go-templates", label: "Templates", href: "/articles/templates", group: "Go to", icon: LayoutTemplate },
      { id: "go-profile", label: "Profile settings", href: "/profile", group: "Go to", icon: UserRound },
    ];

    if (role === "admin") {
      items.push({ id: "go-admin", label: "Admin", href: "/admin", group: "Go to", icon: ShieldCheck });
    }

    if (canEdit) {
      items.unshift(
        { id: "new-article", label: "New article", href: "/articles/new", group: "Create", icon: FilePlus2 },
        { id: "new-asset", label: "New asset", href: "/assets/new", group: "Create", icon: Plus },
        { id: "new-client", label: "New client", href: "/companies/new", group: "Create", icon: Building2 },
      );
    }

    return items;
  }, [canEdit, role]);

  const items = useMemo<PaletteItem[]>(() => {
    if (!trimmed) {
      return [
        ...recent.slice(0, 5).map((article) => ({
          id: `recent-${article.id}`,
          label: article.title,
          href: `/articles/${article.id}`,
          group: "Recently viewed",
          icon: History,
        })),
        ...commands,
      ];
    }

    const remoteItems = remote?.query === trimmed ? remote.items : [];
    return [
      ...remoteItems,
      ...commands.filter((command) => matches(command.label, trimmed)),
    ];
  }, [commands, recent, remote, trimmed]);

  const fallbackHref = `/articles?q=${encodeURIComponent(trimmed)}`;
  const boundedIndex = Math.min(activeIndex, Math.max(items.length - 1, 0));

  function go(href: string) {
    onClose();
    runGuardedNavigation(() => router.push(href));
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!items.length) return;
      const next = (boundedIndex + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      setActiveIndex(next);
      listRef.current
        ?.querySelector<HTMLElement>(`[data-index="${next}"]`)
        ?.scrollIntoView({ block: "nearest" });
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      const item = items[boundedIndex];
      if (item) go(item.href);
      else if (trimmed) go(fallbackHref);
    }
  }

  let lastGroup = "";

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center px-3 pt-[12vh]" onKeyDown={onKeyDown}>
      <div className="dialog-backdrop animate-fade-in" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search MiniKB"
        className="dialog animate-pop-in relative z-[91] flex max-h-[70vh] w-full max-w-xl flex-col overflow-hidden"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          {searching ? (
            <LoaderCircle className="h-5 w-5 shrink-0 animate-spin text-fg-3" />
          ) : (
            <Search className="h-5 w-5 shrink-0 text-fg-3" />
          )}
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search articles, clients and assets"
            aria-label="Search"
            aria-controls="command-palette-results"
            aria-activedescendant={items[boundedIndex] ? `palette-${items[boundedIndex].id}` : undefined}
            className="h-14 min-w-0 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-fg-3"
          />
          <kbd className="kbd hidden sm:inline-flex">Esc</kbd>
        </div>

        <div ref={listRef} id="command-palette-results" role="listbox" className="min-h-0 flex-1 overflow-y-auto p-2">
          {items.length === 0 && !searching && (
            <button
              type="button"
              onClick={() => go(fallbackHref)}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-fg-2 hover:bg-surface-2"
            >
              <Search className="h-4 w-4 text-fg-3" />
              Search all article text for &ldquo;{trimmed}&rdquo;
            </button>
          )}

          {items.map((item, index) => {
            const Icon = item.icon;
            const showGroup = item.group !== lastGroup;
            lastGroup = item.group;
            const active = index === boundedIndex;

            return (
              <div key={item.id}>
                {showGroup && (
                  <p className="px-3 pb-1.5 pt-3 text-[0.8125rem] font-medium text-fg-3 first:pt-1.5">
                    {item.group}
                  </p>
                )}
                <button
                  type="button"
                  id={`palette-${item.id}`}
                  role="option"
                  aria-selected={active}
                  data-index={index}
                  onMouseMove={() => setActiveIndex(index)}
                  onClick={() => go(item.href)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left",
                    active ? "bg-surface-3" : "hover:bg-surface-2",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0 text-fg-3" />
                  <span className="min-w-0 flex-1 truncate text-[0.9375rem] text-fg">{item.label}</span>
                  {item.detail && (
                    <span className="hidden max-w-[40%] truncate text-[0.8125rem] text-fg-3 sm:block">
                      {item.detail}
                    </span>
                  )}
                  {active && <CornerDownLeft className="h-4 w-4 shrink-0 text-fg-3" />}
                </button>
              </div>
            );
          })}
        </div>

        {trimmed.length >= 2 && items.length > 0 && (
          <button
            type="button"
            onClick={() => go(fallbackHref)}
            className="flex items-center gap-2 border-t border-line px-4 py-3 text-left text-sm text-fg-2 hover:bg-surface-2"
          >
            <Search className="h-4 w-4 text-fg-3" />
            Search all article text for &ldquo;{trimmed}&rdquo;
          </button>
        )}
      </div>
    </div>
  );
}
