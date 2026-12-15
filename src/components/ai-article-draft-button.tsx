"use client";

import { useState } from "react";
import { Loader2, PenLine } from "lucide-react";
import { toast } from "@/components/feedback";
import Modal from "@/components/modal";
import { Notice } from "@/components/ui";

export type GeneratedArticleDraft = {
  title: string;
  summary: string;
  content: string;
  category: string;
  tags: string[];
};

type Props = {
  currentTitle: string;
  currentSummary: string;
  currentContent: string;
  currentCategory: string;
  currentTags: string;
  onApply: (draft: GeneratedArticleDraft) => void;
  className?: string;
};

const PROMPT_IDEAS = [
  "VPS storage check with Linux commands and troubleshooting steps",
  "Onboarding checklist for a new client workstation",
  "Incident response steps for a failed backup alert",
];

/** Writes a first draft from a short description, for the editor to refine. */
export default function AiArticleDraftButton({
  currentTitle,
  currentSummary,
  currentContent,
  currentCategory,
  currentTags,
  onApply,
  className,
}: Props) {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [draft, setDraft] = useState<GeneratedArticleDraft | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const hasExistingContent =
    currentTitle.trim() ||
    currentSummary.trim() ||
    currentContent.replace(/<[^>]+>/g, "").trim();

  async function generateDraft() {
    setLoading(true);
    setError("");
    setDraft(null);

    try {
      const response = await fetch("/api/ai/article-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          existing: {
            title: currentTitle,
            summary: currentSummary,
            content: currentContent,
            category: currentCategory,
            tags: currentTags,
          },
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        draft?: GeneratedArticleDraft;
        error?: string;
      };

      if (!response.ok || !data.draft) {
        throw new Error(data.error || "Unable to write a draft.");
      }

      setDraft(data.draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to write a draft.");
    } finally {
      setLoading(false);
    }
  }

  function applyDraft() {
    if (draft) {
      onApply(draft);
      toast.success("Draft added", { description: "Review it, then save when you're happy." });
      setOpen(false);
      setDraft(null);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={className ?? "btn btn-secondary btn-sm"}
      >
        <PenLine className="h-4 w-4" />
        Draft from a prompt
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="lg"
        title="Draft from a prompt"
        description="Describe the article. The draft fills the title, summary, body, folder and tags for you to review."
        footer={
          draft ? (
            <>
              <button type="button" onClick={() => setDraft(null)} className="btn btn-ghost">
                Discard
              </button>
              <button type="button" onClick={applyDraft} className="btn btn-primary">
                {hasExistingContent ? "Replace with this draft" : "Use this draft"}
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost">
                Cancel
              </button>
              <button
                type="button"
                onClick={generateDraft}
                disabled={loading || prompt.trim().length < 4}
                className="btn btn-primary"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading ? "Writing…" : "Write draft"}
              </button>
            </>
          )
        }
      >
        {draft ? (
          <div className="space-y-3">
            {hasExistingContent && (
              <Notice tone="warning">
                Using this draft replaces the article&apos;s current title, summary and body.
              </Notice>
            )}
            <div className="animate-fade-up rounded-lg border border-line bg-surface-2 p-4">
              <h3 className="text-xl font-semibold text-fg">{draft.title}</h3>
              {draft.summary && <p className="mt-2 text-sm leading-6 text-fg-2">{draft.summary}</p>}
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="badge">{draft.category || "General"}</span>
                {draft.tags.map((tag) => (
                  <span key={tag} className="badge">
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <label htmlFor="draft-prompt" className="sr-only">
              Describe the article
            </label>
            <textarea
              id="draft-prompt"
              autoFocus
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              rows={5}
              placeholder="Who it's for, which systems, commands, risks and tone."
              className="field"
            />
            <div className="flex flex-wrap gap-1.5">
              {PROMPT_IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setPrompt(idea)}
                  className="rounded-md bg-surface-2 px-2.5 py-1 text-[13px] text-fg-2 transition-colors hover:bg-surface-3 hover:text-fg"
                >
                  {idea}
                </button>
              ))}
            </div>
            {error && <Notice tone="error">{error}</Notice>}
          </div>
        )}
      </Modal>
    </>
  );
}
