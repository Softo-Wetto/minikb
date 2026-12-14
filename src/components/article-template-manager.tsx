"use client";

import { useState } from "react";
import Link from "next/link";
import { LayoutTemplate, Pencil, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { deleteRecord, updateRecord } from "@/lib/pocketbase/client";
import type { ArticleTemplate } from "@/types/database";

export default function ArticleTemplateManager({
  templates,
  canDelete,
}: {
  templates: ArticleTemplate[];
  canDelete: boolean;
}) {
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
    } catch (error) {
      alert(error instanceof Error ? error.message : "Unable to update template.");
    } finally {
      setSavingId(null);
    }
  }

  async function removeTemplate(template: ArticleTemplate) {
    if (!window.confirm(`Delete the "${template.name}" template? This cannot be undone.`)) return;

    setSavingId(template.id);
    try {
      await deleteRecord("article_templates", template.id);
      setItems((current) => current.filter((item) => item.id !== template.id));
    } catch (error) {
      alert(error instanceof Error ? error.message : "Unable to delete template.");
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
    <div className="panel divide-line overflow-hidden">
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
              <p className="truncate text-[0.9375rem] font-medium text-fg">{template.name}</p>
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
