"use client";

import Link from "@/components/app-link";
import { useSyncExternalStore } from "react";
import { Star } from "lucide-react";
import { SectionHeading } from "@/components/ui";
import type { FavoriteArticle } from "@/lib/article-favorites";
import {
  readFavoriteArticles,
  selectFavoriteArticles,
  subscribeToFavoriteArticles,
} from "@/lib/article-favorites";

const emptyFavorites: FavoriteArticle[] = [];

export default function FavoriteArticles() {
  const items = useSyncExternalStore(
    subscribeToFavoriteArticles,
    readFavoriteArticles,
    () => emptyFavorites,
  );
  const previewItems = selectFavoriteArticles(items, { limit: 5 });

  return (
    <section>
      <SectionHeading
        title="Favorites"
        count={items.length || undefined}
        action={
          items.length > 0 ? (
            <Link
              href="/articles/favorites"
              className="text-sm text-fg-2 hover:text-fg"
              aria-label={`View all ${items.length} favorite article${items.length === 1 ? "" : "s"}`}
            >
              View all
            </Link>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <p className="px-1 text-sm text-fg-3">Star an article to keep it here.</p>
      ) : (
        <ul className="-mx-2 space-y-0.5">
          {previewItems.map((item) => (
            <li key={item.id}>
              <Link
                href={`/articles/${item.id}`}
                className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-[0.9375rem] text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
              >
                <Star className="h-4 w-4 shrink-0 fill-orange-300/25 text-accent-fg" />
                <span className="min-w-0 flex-1 truncate">{item.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
