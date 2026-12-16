"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import Modal from "@/components/modal";
import type { ArticleFormFields } from "@/lib/article-editing";
import { createRecord, getCurrentAuth } from "@/lib/pocketbase/client";
import { toast } from "@/components/feedback";
import { describeError } from "@/lib/errors";

export default function SaveArticleTemplateButton({
  fields,
  className,
}: {
  fields: ArticleFormFields;
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  async function saveTemplate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!name.trim()) return;

    setSaving(true);
    try {
      const auth = getCurrentAuth();
      await createRecord("article_templates", {
        name: name.trim(),
        description: description.trim(),
        title: fields.title.trim() || name.trim(),
        summary: fields.summary,
        content: fields.content,
        category: fields.category || "General",
        company_id: fields.companyId || null,
        tags: fields.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        is_pinned: fields.isPinned,
        is_internal: fields.isInternal,
        created_by: auth?.user.id || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      router.refresh();
      toast.success("Template saved", { description: name.trim() });
      setOpen(false);
      setName("");
      setDescription("");
    } catch (error) {
      toast.error("Couldn't save the template", { description: describeError(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={className ?? "text-[13px] text-fg-3 transition-colors hover:text-fg"}
      >
        Save as template
      </button>

      {open && (
        <Modal
          open
          as="form"
          onSubmit={saveTemplate}
          onClose={() => setOpen(false)}
          size="sm"
          title="Save as template"
          description="New articles can start from this one's structure."
          footer={
            <>
              <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost">
                Cancel
              </button>
              <button type="submit" disabled={saving || !name.trim()} className="btn btn-primary">
                {saving && <LoaderCircle className="h-4 w-4 animate-spin" />}
                Save template
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <div>
              <label className="label" htmlFor="template-name">Name</label>
              <input
                id="template-name"
                autoFocus
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. VPS handover"
                className="field"
              />
            </div>
            <div>
              <label className="label" htmlFor="template-description">Description</label>
              <textarea
                id="template-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                placeholder="When to use it"
                className="field"
              />
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
