"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/app-link";
import { LayoutTemplate, Pencil, Trash2 } from "lucide-react";
import { confirmDialog, toast } from "@/components/feedback";
import { EmptyState } from "@/components/ui";
import { describeError } from "@/lib/errors";
import { deleteRecord, updateRecord } from "@/lib/pocketbase/client";
import type { ArticleTemplate } from "@/types/database";

export default function ArticleTemplateManager({
  templates,
  canDelete,
}: {
  templates: ArticleTemplate[];
  canDelete: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(templates);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftDescription, setDraftDescription] = useState("");

  function startEditing(template: ArticleTemplate) {
    setEditingId(template.id);
    setDraftName(template.name);
    setDraftDescription(template.description || "");
  }

  async function saveTemplate(template: ArticleTemplate) {
    setSavingId(template.id);
    try {
      const updated = await updateRecord<ArticleTemplate>("article_templates", template.id, {
        name: draftName.trim() || template.name,
        description: draftDescription.trim(),
        updated_at: new Date().toISOString(),
      });
      setItems((current) => current.map((item) => (item.id === template.id ? updated : item)));
      setEditingId(null);
      router.refresh();
      toast.success("Template updated");
    } catch (error) {
      toast.error("Couldn't update the template", { description: describeError(error) });
    } finally {
      setSavingId(null);
    }
  }

  async function removeTemplate(template: ArticleTemplate) {
    const confirmed = await confirmDialog({
      title: `Delete "${template.name}"?`,
      description: "Articles already made from it stay as they are. This can't be undone.",
      confirmLabel: "Delete template",
      tone: "danger",
    });
    if (!confirmed) return;

    setSavingId(template.id);
    try {
      await deleteRecord("article_templates", template.id);
      setItems((current) => current.filter((item) => item.id !== template.id));
      router.refresh();
      toast.success("Template deleted");
    } catch (error) {
      toast.error("Couldn't delete the template", { description: describeError(error) });
    } finally {
      setSavingId(null);
    }
  }

  if (!items.length) {
    return (
      <div className="panel">
        <EmptyState
          icon={LayoutTemplate}
          title="No templates yet"
          description="Open an article, edit it, and choose Save as template."
          action={<Link href="/articles" className="btn btn-secondary">Go to articles</Link>}
        />
      </div>
    );
  }

  return (
    <div className="panel stagger divide-line overflow-hidden">
      {items.map((template) => {
        const isEditing = editingId === template.id;
        const isSaving = savingId === template.id;

        if (isEditing) {
          return (
            <form
              key={template.id}
              className="space-y-3 px-4 py-4"
              onSubmit={(event) => {
                event.preventDefault();
                void saveTemplate(template);
              }}
            >
              <div>
                <label className="label" htmlFor={`template-name-${template.id}`}>Name</label>
                <input
                  id={`template-name-${template.id}`}
                  autoFocus
                  value={draftName}
                  onChange={(event) => setDraftName(event.target.value)}
                  className="field"
                />
              </div>
              <div>
                <label className="label" htmlFor={`template-description-${template.id}`}>Description</label>
                <textarea
                  id={`template-description-${template.id}`}
                  value={draftDescription}
                  onChange={(event) => setDraftDescription(event.target.value)}
                  rows={2}
                  className="field"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEditingId(null)} className="btn btn-ghost btn-sm">
                  Cancel
                </button>
                <button type="submit" disabled={isSaving} className="btn btn-primary btn-sm">
                  Save
                </button>
              </div>
            </form>
          );
        }

        return (
          <div key={template.id} className="group flex items-center gap-3 px-4 py-3">
            <LayoutTemplate className="h-4 w-4 shrink-0 text-fg-3" />
            <div className="min-w-0 flex-1">
              <p className="flex min-w-0 items-center gap-2">
                <span className="truncate text-[0.9375rem] font-medium text-fg">{template.name}</span>
                {template.company_id && <span className="badge badge-sky shrink-0">Client default</span>}
              </p>
              <p className="truncate text-[13px] text-fg-3">
                {[template.category || "General", template.description || template.summary]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Link
                href={`/articles/new?template=${encodeURIComponent(template.id)}`}
                className="btn btn-secondary btn-sm"
              >
                Use
              </Link>
              <button
                type="button"
                onClick={() => startEditing(template)}
                className="btn btn-ghost btn-icon btn-sm text-fg-3"
                title="Rename"
                aria-label={`Rename ${template.name}`}
              >
                <Pencil />
              </button>
              {canDelete && (
                <button
                  type="button"
                  onClick={() => removeTemplate(template)}
                  disabled={isSaving}
                  className="btn btn-ghost btn-icon btn-sm text-fg-3 hover:text-red-300"
                  title="Delete template"
                  aria-label={`Delete ${template.name}`}
                >
                  <Trash2 />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
