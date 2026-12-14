"use client";

import { useState } from "react";
import type { ArticleRevision } from "@/types/database";
import { formatRelativeDate } from "@/lib/utils";

export default function ArticleRevisionHistory({
  revisions,
  onRestore,
}: {
  revisions: ArticleRevision[];
  onRestore: (revision: ArticleRevision) => void;
}) {
  const [showAll, setShowAll] = useState(false);

  if (!revisions.length) {
    return <p className="text-sm text-fg-3">No earlier versions yet.</p>;
  }

  const visible = showAll ? revisions : revisions.slice(0, 5);
  const now = new Date();

  return (
    <div>
      <ul className="-mx-2 space-y-0.5">
        {visible.map((revision) => (
          <li
            key={revision.id}
            className="group flex items-center justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-surface-2"
          >
            <div className="min-w-0">
              <p className="truncate text-sm text-fg">Version {revision.revision_number}</p>
              <p className="truncate text-[13px] text-fg-3">
                {revision.save_mode === "draft" ? "Draft" : "Published"}
                {revision.created_at ? ` · ${formatRelativeDate(revision.created_at, now)}` : ""}
              </p>
            </div>
            <button
              type="button"
              title={`Restore revision ${revision.revision_number}`}
              onClick={() => onRestore(revision)}
              className="btn btn-ghost btn-sm shrink-0 text-fg-2"
            >
              Restore
            </button>
          </li>
        ))}
      </ul>
      {revisions.length > 5 && (
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          className="mt-2 text-[13px] text-fg-3 transition-colors hover:text-fg"
        >
          {showAll ? "Show fewer" : `Show all ${revisions.length}`}
        </button>
      )}
    </div>
  );
}
