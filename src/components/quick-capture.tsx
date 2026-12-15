"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckSquare2, Lightbulb, LoaderCircle, NotebookPen } from "lucide-react";
import { createRecord, getCurrentAuth } from "@/lib/pocketbase/client";
import { cn } from "@/lib/utils";
import type { WorkItemKind } from "@/types/database";
import { Notice } from "@/components/ui";
import { describeError } from "@/lib/errors";

const captureKinds: Array<{
  value: WorkItemKind;
  label: string;
  icon: typeof CheckSquare2;
}> = [
  { value: "task", label: "Task", icon: CheckSquare2 },
  { value: "note", label: "Note", icon: NotebookPen },
  { value: "idea", label: "Idea", icon: Lightbulb },
];

export default function QuickCapture() {
  const router = useRouter();
  const [kind, setKind] = useState<WorkItemKind>("task");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [isExpanded, setIsExpanded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || isSaving) return;

    setIsSaving(true);
    setError("");
    const now = new Date().toISOString();

    try {
      await createRecord("work_items", {
        kind,
        status: "open",
        title: cleanTitle,
        note: note.trim(),
        due_at: dueAt ? new Date(`${dueAt}T00:00:00`).toISOString() : null,
        created_by: getCurrentAuth()?.user.id || null,
        created_at: now,
        updated_at: now,
      });
      setTitle("");
      setNote("");
      setDueAt("");
      setIsExpanded(false);
      router.refresh();
    } catch (caught) {
      setError(describeError(caught, "Couldn't save this item."));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="mb-3">
      <div className="rounded-lg border border-line-2 bg-field transition-colors focus-within:border-orange-400/70">
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder={kind === "task" ? "Add a follow-up" : kind === "note" ? "Write a note" : "Write down an idea"}
          aria-label="New follow-up"
          className="h-11 w-full bg-transparent px-3 text-[0.9375rem] text-fg outline-none placeholder:text-fg-3"
        />

        {isExpanded && (
          <div className="space-y-2 px-3 pb-2">
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={2}
              placeholder="Details"
              aria-label="Details"
              className="field resize-y text-sm"
            />
            <label className="flex items-center gap-2 text-sm text-fg-2">
              Due
              <input
                type="date"
                value={dueAt}
                onChange={(event) => setDueAt(event.target.value)}
                className="field field-sm w-auto"
              />
            </label>
          </div>
        )}

        <div className="flex items-center gap-1 border-t border-line px-1.5 py-1.5">
          <div role="radiogroup" aria-label="Type" className="flex items-center gap-0.5">
            {captureKinds.map((option) => {
              const Icon = option.icon;
              const active = kind === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setKind(option.value)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[0.8125rem] font-medium transition-colors",
                    active ? "bg-surface-3 text-fg" : "text-fg-3 hover:text-fg-2",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {option.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setIsExpanded((value) => !value)}
            aria-pressed={isExpanded}
            title="Add details or a due date"
            aria-label="Add details or a due date"
            className={cn(
              "ml-auto inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors",
              isExpanded ? "bg-surface-3 text-fg" : "text-fg-3 hover:text-fg-2",
            )}
          >
            <CalendarDays className="h-4 w-4" />
          </button>
          <button
            type="submit"
            disabled={!title.trim() || isSaving}
            className="btn btn-primary btn-sm h-7"
          >
            {isSaving ? <LoaderCircle className="animate-spin" /> : "Add"}
          </button>
        </div>
      </div>

      {error && <Notice tone="error" className="mt-2">{error}</Notice>}
    </form>
  );
}
