"use client";

import Link from "@/components/app-link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { Search, Star, StarOff } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui";
import type { FavoriteArticle } from "@/lib/article-favorites";
import {
  readFavoriteArticles,
  removeFavoriteArticle,
  selectFavoriteArticles,
  subscribeToFavoriteArticles,
} from "@/lib/article-favorites";

const emptyFavorites: FavoriteArticle[] = [];

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "earlier";

  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function FavoriteArticlesPage() {
  const items = useSyncExternalStore(
    subscribeToFavoriteArticles,
    readFavoriteArticles,
    () => emptyFavorites,
  );
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest" | "title">("newest");
  const categories = useMemo(
    () =>
      Array.from(new Set(items.map((item) => item.category || "General"))).sort(
        (left, right) => left.localeCompare(right),
      ),
    [items],
  );
  const visibleItems = selectFavoriteArticles(items, { category, query, sort });

  function removeFavorite(item: FavoriteArticle) {
    removeFavoriteArticle(item.id);
  }

  return (
    <div className="page-narrow">
      <PageHeader
        title="Favorites"
        description={`${items.length} saved article${items.length === 1 ? "" : "s"}. Favorites are kept in this browser.`}
      />

      {items.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={Star}
            title="No favorites yet"
            description="Open a central knowledge base article and select Favorite to keep it here."
            action={
              <Link href="/articles?scope=central" className="btn btn-secondary">
                Browse articles
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <label className="field-icon min-w-[12rem] flex-[1_1_14rem]">
              <Search />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search favorites"
                aria-label="Search favorite articles"
                className="field"
              />
            </label>

            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="field w-auto min-w-[9rem] flex-1 sm:flex-none"
              aria-label="Filter favorites by folder"
            >
              <option value="">All folders</option>
              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as typeof sort)}
              className="field w-auto min-w-[10rem] flex-1 sm:flex-none"
              aria-label="Sort favorite articles"
            >
              <option value="newest">Recently added</option>
              <option value="oldest">Oldest first</option>
              <option value="title">Title A–Z</option>
            </select>
          </div>

          {visibleItems.length === 0 ? (
            <div className="panel">
              <EmptyState
                icon={Search}
                title="No matching favorites"
                action={
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setCategory("");
                    }}
                    className="btn btn-secondary"
                  >
                    Clear filters
                  </button>
                }
              />
            </div>
          ) : (
            <div className="panel stagger divide-line overflow-hidden">
              {visibleItems.map((item) => (
                <div key={item.id} className="group relative flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
                  <Star className="h-4 w-4 shrink-0 fill-orange-300/80 text-orange-300" />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/articles/${item.id}`}
                      className="stretched-link block truncate text-[0.9375rem] font-medium text-fg group-hover:text-white"
                    >
                      {item.title}
                    </Link>
                    <p className="truncate text-[13px] text-fg-3">
                      {item.category || "General"} · Added {formatDate(item.favoritedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFavorite(item)}
                    className="btn btn-ghost btn-icon btn-sm relative z-10 shrink-0 text-fg-3 hover:text-red-300"
                    title="Remove from favorites"
                    aria-label={`Remove ${item.title} from favorites`}
                  >
                    <StarOff />
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
