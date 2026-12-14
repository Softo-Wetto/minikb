"use client";

import { History } from "lucide-react";
import type { RecoverySnapshot } from "@/lib/article-editing";

export default function ArticleRecoveryBanner({
  snapshot,
  onRestore,
  onDiscard,
}: {
  snapshot: RecoverySnapshot;
  onRestore: () => void;
  onDiscard: () => void;
}) {
  return (
    <div
      role="status"
      className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-400/25 bg-amber-400/[0.06] px-4 py-3"
    >
      <div className="flex min-w-0 items-start gap-3">
        <History className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <p className="text-sm text-amber-100/90">
          <span className="font-medium text-amber-50">Unsaved changes found in this browser.</span>{" "}
          {snapshot.title ? `Restore your edits to "${snapshot.title}"?` : "Restore them?"}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button type="button" onClick={onDiscard} className="btn btn-ghost btn-sm">
          Discard
        </button>
        <button type="button" onClick={onRestore} className="btn btn-secondary btn-sm">
          Restore
        </button>
      </div>
    </div>
  );
}
