"use client";

import { useEffect, useRef, useState } from "react";
import type { ArticleTemplate } from "@/types/database";
import { confirmDialog, toast } from "@/components/feedback";

export default function ArticleTemplatePicker({
  templates,
  initialTemplateId,
  hasContent,
  onApply,
}: {
  templates: ArticleTemplate[];
  initialTemplateId?: string;
  hasContent: boolean;
  onApply: (template: ArticleTemplate) => void;
}) {
  const [selectedId, setSelectedId] = useState(initialTemplateId || "");
  const didApplyInitial = useRef(false);

  useEffect(() => {
    if (!initialTemplateId || didApplyInitial.current) return;
    const template = templates.find((item) => item.id === initialTemplateId);
    if (!template) return;

    didApplyInitial.current = true;
    onApply(template);
  }, [initialTemplateId, onApply, templates]);

  async function applySelectedTemplate() {
    const template = templates.find((item) => item.id === selectedId);
    if (!template) return;

    if (hasContent) {
      const confirmed = await confirmDialog({
        title: `Apply "${template.name}"?`,
        description: "The template replaces the title, summary, body and details you've entered so far.",
        confirmLabel: "Apply template",
      });
      if (!confirmed) return;
    }

    onApply(template);
    toast.success(`Applied "${template.name}"`);
  }

  if (templates.length === 0) {
    return <p className="text-sm text-fg-3">No templates yet.</p>;
  }

  return (
    <div className="flex gap-2">
      <select
        value={selectedId}
        onChange={(event) => setSelectedId(event.target.value)}
        className="field field-sm min-w-0 flex-1"
        aria-label="Article template"
      >
        <option value="">Choose a template</option>
        {templates.map((template) => (
          <option key={template.id} value={template.id}>
            {template.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={applySelectedTemplate}
        disabled={!selectedId}
        className="btn btn-secondary btn-sm"
      >
        Apply
      </button>
    </div>
  );
}
