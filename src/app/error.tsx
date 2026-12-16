"use client";

import { useEffect } from "react";
import { RotateCw } from "lucide-react";
import { EmptyState } from "@/components/ui";

/** Shown in place of a page that failed to load. The sidebar stays usable. */
export default function PageError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="page">
      <EmptyState
        title="This page didn't load"
        description="The database may be slow to answer or briefly offline. Give it a moment, then try again."
        action={
          <button type="button" onClick={() => retry()} className="btn btn-primary">
            <RotateCw />
            Try again
          </button>
        }
      />
    </div>
  );
}
