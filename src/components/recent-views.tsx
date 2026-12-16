"use client";

import Link from "@/components/app-link";
import { useSyncExternalStore } from "react";
import { SectionHeading } from "@/components/ui";
import type { RecentArticle } from "@/lib/recent-articles";
import {
  readRecentArticles,
  subscribeToRecentArticles,
} from "@/lib/recent-articles";
import { formatRelativeDate } from "@/lib/utils";

const emptyRecentArticles: RecentArticle[] = [];

export default function RecentViews() {
  const items = useSyncExternalStore(
    subscribeToRecentArticles,
    readRecentArticles,
    () => emptyRecentArticles
  );

  return (
    <section>
      <SectionHeading title="Recently viewed" />

      {items.length === 0 ? (
        <p className="px-1 text-sm text-fg-3">Articles you open will show up here.</p>
      ) : (
        <ul className="-mx-2 space-y-0.5">
          {items.slice(0, 6).map((item) => (
            <li key={item.id}>
              <Link
                href={`/articles/${item.id}`}
                className="flex items-center gap-3 rounded-lg px-2 py-2 text-[0.9375rem] text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
              >
                <span className="min-w-0 flex-1 truncate">{item.title}</span>
                <span className="shrink-0 text-[0.8125rem] text-fg-3">{formatRelativeDate(item.viewedAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
