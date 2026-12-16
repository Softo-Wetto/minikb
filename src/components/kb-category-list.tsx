import Link from "@/components/app-link";
import { Folder, FolderOpen, Library } from "lucide-react";
import { buildArticlesHref, type ArticleFilters } from "@/lib/article-filters";
import { cn } from "@/lib/utils";

type FolderCount = {
  name: string;
  articleCount: number;
};

/**
 * Folder and tag navigation for the article list. Every link keeps the other
 * active filters and only swaps the folder or tag.
 */
export default function KbCategoryList({
  folders,
  total,
  tags,
  filters,
}: {
  folders: FolderCount[];
  total: number;
  tags: string[];
  filters: ArticleFilters;
}) {
  const activeFolder = filters.category || "";
  const visibleFolders = folders.filter((folder) => folder.articleCount > 0 || folder.name === activeFolder);

  return (
    <nav aria-label="Folders and tags" className="min-w-0 space-y-6 lg:sticky lg:top-8 lg:self-start">
      <div>
        <div className="mb-1.5 flex items-center justify-between px-2.5">
          <p className="text-[0.8125rem] font-medium text-fg-3">Folders</p>
          <Link href="/articles/folders" className="text-[0.8125rem] text-fg-3 hover:text-fg">
            Manage
          </Link>
        </div>
        <div className="flex gap-1 overflow-x-auto pb-1 lg:block lg:space-y-0.5 lg:overflow-visible lg:pb-0">
          <Link
            href={buildArticlesHref(filters, { category: "" })}
            aria-current={!activeFolder ? "page" : undefined}
            className="nav-item shrink-0 text-sm"
          >
            <Library />
            All articles
            <span className="nav-count">{total}</span>
          </Link>
          {visibleFolders.map((folder) => {
            const active = folder.name === activeFolder;
            const Icon = active ? FolderOpen : Folder;
            return (
              <Link
                key={folder.name}
                href={buildArticlesHref(filters, { category: active ? "" : folder.name })}
                aria-current={active ? "page" : undefined}
                className="nav-item shrink-0 text-sm"
              >
                <Icon />
                <span className="truncate">{folder.name}</span>
                <span className="nav-count">{folder.articleCount}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {tags.length > 0 && (
        <div>
          <p className="mb-2 px-2.5 text-[0.8125rem] font-medium text-fg-3">Tags</p>
          <div className="flex flex-wrap gap-1.5 px-1.5">
            {tags.map((tag) => {
              const active = filters.tag === tag;
              return (
                <Link
                  key={tag}
                  href={buildArticlesHref(filters, { tag: active ? "" : tag })}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-md px-2 py-1 text-[0.8125rem] transition-colors",
                    active
                      ? "bg-orange-500/15 text-orange-200"
                      : "bg-surface-2 text-fg-2 hover:bg-surface-3 hover:text-fg",
                  )}
                >
                  #{tag}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </nav>
  );
}
