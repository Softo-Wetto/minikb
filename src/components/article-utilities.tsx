"use client";

import Link from "@/components/app-link";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Check, Link2, MoreHorizontal, Pencil, Printer, Star } from "lucide-react";
import Dropdown from "@/components/dropdown";
import { toast } from "@/components/feedback";
import type { FavoriteArticle } from "@/lib/article-favorites";
import {
  readFavoriteArticles,
  subscribeToFavoriteArticles,
  toggleFavoriteArticle,
} from "@/lib/article-favorites";
import { recordRecentArticle } from "@/lib/recent-articles";

const emptyFavoriteArticlesSnapshot: FavoriteArticle[] = [];

/** Action bar for the reading view, plus the reading-progress line. */
export default function ArticleUtilities({
  articleId,
  title,
  category,
  companyId,
  editHref,
  moreActions,
}: {
  articleId: string;
  title: string;
  category?: string | null;
  companyId?: string | null;
  editHref?: string;
  moreActions?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const [progress, setProgress] = useState(0);
  // Bumped on each click so the star only pops when it's toggled, not on load.
  const [starPops, setStarPops] = useState(0);
  const isCentralArticle = !companyId;
  const favoriteArticles = useSyncExternalStore(
    subscribeToFavoriteArticles,
    readFavoriteArticles,
    () => emptyFavoriteArticlesSnapshot
  );
  const isFavorite = favoriteArticles.some((item) => item.id === articleId);

  useEffect(() => {
    recordRecentArticle({ id: articleId, title });
  }, [articleId, title]);

  useEffect(() => {
    function updateProgress() {
      const height = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(height > 0 ? Math.min(100, Math.max(0, (window.scrollY / height) * 100)) : 0);
    }

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    return () => window.removeEventListener("scroll", updateProgress);
  }, []);

  function toggleFavorite() {
    toggleFavoriteArticle({
      id: articleId,
      title,
      category: category || "General",
    });
    setStarPops((value) => value + 1);
    if (isFavorite) toast.info("Removed from favorites");
    else toast.success("Added to favorites");
  }

  async function copyLink() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  return (
    <>
      <div className="print-hidden pointer-events-none fixed inset-x-0 top-0 z-40 h-0.5 lg:left-64" aria-hidden="true">
        <div className="h-full bg-accent" style={{ width: `${progress}%` }} />
      </div>

      <div className="print-hidden flex flex-wrap items-center gap-1.5">
        {editHref && (
          <Link href={editHref} className="btn btn-secondary btn-sm">
            <Pencil />
            Edit
          </Link>
        )}

        {isCentralArticle ? (
          <button
            type="button"
            onClick={toggleFavorite}
            aria-pressed={isFavorite}
            className="btn btn-ghost btn-sm"
          >
            <Star
              key={starPops}
              className={isFavorite ? `fill-orange-300 text-orange-300 ${starPops > 0 ? "animate-star-pop" : ""}` : undefined}
            />
            {isFavorite ? "Favorited" : "Favorite"}
          </button>
        ) : null}

        <button type="button" onClick={copyLink} className="btn btn-ghost btn-sm">
          {copied ? <Check /> : <Link2 />}
          {copied ? "Copied" : "Copy link"}
        </button>

        <button type="button" onClick={() => window.print()} className="btn btn-ghost btn-sm">
          <Printer />
          Print
        </button>

        {moreActions ? (
          <Dropdown
            label="More actions"
            buttonClassName="btn btn-ghost btn-icon btn-sm"
            buttonContent={<MoreHorizontal />}
            menuClassName="w-48"
          >
            {() => moreActions}
          </Dropdown>
        ) : null}
      </div>
    </>
  );
}
