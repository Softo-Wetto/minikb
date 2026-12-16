"use client";

import { useMemo, useState } from "react";
import Link from "@/components/app-link";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle, Trash2 } from "lucide-react";
import { deleteRecord, updateRecord } from "@/lib/pocketbase/client";
import { cn } from "@/lib/utils";
import { isWorkItemOverdue, sortWorkItems } from "@/lib/work-items";
import type { WorkItem } from "@/types/database";
import { confirmDialog, toast } from "@/components/feedback";
import { describeError } from "@/lib/errors";

const kindDetails = {
  task: { label: "Task", tone: "badge" },
  note: { label: "Note", tone: "badge badge-sky" },
  idea: { label: "Idea", tone: "badge badge-violet" },
} as const;

function formatDueDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-AU", { day: "numeric", month: "short" });
}

export default function WorkItemBoard({ items }: { items: WorkItem[] }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const orderedItems = useMemo(() => sortWorkItems(items).slice(0, 8), [items]);

  async function toggleDone(item: WorkItem) {
    if (pendingId) return;
    setPendingId(item.id);
    try {
      await updateRecord("work_items", item.id, {
        status: item.status === "done" ? "open" : "done",
        updated_at: new Date().toISOString(),
      });
      router.refresh();
    } catch (error) {
      toast.error("Couldn't update the follow-up", { description: describeError(error) });
    } finally {
      setPendingId(null);
    }
  }

  async function remove(item: WorkItem) {
    if (pendingId) return;
    const confirmed = await confirmDialog({
      title: "Remove this follow-up?",
      description: item.title,
      confirmLabel: "Remove",
      tone: "danger",
    });
    if (!confirmed) return;

    setPendingId(item.id);
    try {
      await deleteRecord("work_items", item.id);
      toast.success("Follow-up removed");
      router.refresh();
    } catch (error) {
      toast.error("Couldn't remove the follow-up", { description: describeError(error) });
    } finally {
      setPendingId(null);
    }
  }

  if (orderedItems.length === 0) {
    return <p className="px-1 text-sm text-fg-3">No open follow-ups.</p>;
  }

  return (
    <ul className="-mx-2 space-y-0.5">
      {orderedItems.map((item) => {
        const detail = kindDetails[item.kind] ?? kindDetails.task;
        const overdue = isWorkItemOverdue(item);
        const isPending = pendingId === item.id;
        const done = item.status === "done";

        return (
          <li
            key={item.id}
            className="group flex items-start gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-surface-2"
          >
            <button
              type="button"
              onClick={() => toggleDone(item)}
              disabled={isPending}
              title={done ? "Reopen" : "Mark done"}
              aria-label={done ? `Reopen ${item.title}` : `Mark ${item.title} done`}
              className={cn(
                "mt-0.5 flex h-[1.125rem] w-[1.125rem] shrink-0 items-center justify-center rounded-[0.3125rem] border transition-colors",
                done
                  ? "border-emerald-400/50 bg-emerald-400/20 text-emerald-200"
                  : "border-line-2 text-transparent hover:border-orange-400 hover:text-orange-300",
              )}
            >
              {isPending ? <LoaderCircle className="h-3 w-3 animate-spin text-fg-2" /> : <Check className="h-3 w-3" />}
            </button>

            <div className="min-w-0 flex-1">
              <p className={cn("text-[0.9375rem] leading-snug", done ? "text-fg-3 line-through" : "text-fg")}>
                {item.title}
              </p>
              {item.note && <p className="mt-0.5 line-clamp-2 text-[0.8125rem] text-fg-3">{item.note}</p>}
              {(item.kind !== "task" || item.due_at || item.article_id) && (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[0.8125rem]">
                {item.kind !== "task" && <span className={detail.tone}>{detail.label}</span>}
                {item.due_at && (
                  <span className={overdue ? "text-red-300" : "text-fg-3"}>
                    {overdue ? "Overdue · " : "Due "}
                    {formatDueDate(item.due_at)}
                  </span>
                )}
                {item.article_id && (
                  <Link href={`/articles/${item.article_id}`} className="link">
                    Linked article
                  </Link>
                )}
              </div>
              )}
            </div>

            {done && (
              <button
                type="button"
                onClick={() => remove(item)}
                disabled={isPending}
                title="Delete"
                aria-label={`Delete ${item.title}`}
                className="btn btn-ghost btn-icon btn-sm opacity-0 transition-opacity hover:text-red-300 focus:opacity-100 group-hover:opacity-100"
              >
                <Trash2 />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
