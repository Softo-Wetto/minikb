"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import {
  deleteRecord,
  getClientRecords,
} from "@/lib/pocketbase/client";
import type { Attachment, RawPocketBaseRecord } from "@/types/database";
import { confirmDialog, toast } from "@/components/feedback";
import { describeError } from "@/lib/errors";

type Props = {
  articleId: string;
  articleTitle: string;
  companyId?: string | null;
  className?: string;
  label?: string;
};

function escapeFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export default function DeleteArticleButton({
  articleId,
  articleTitle,
  companyId,
  className,
  label = "Delete",
}: Props) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  async function deleteArticle() {
    const confirmed = await confirmDialog({
      title: `Delete "${articleTitle}"?`,
      description: "This permanently removes the article and its attached files. It can't be undone.",
      confirmLabel: "Delete article",
      tone: "danger",
    });
    if (!confirmed) return;

    setDeleting(true);
    try {
      const params = new URLSearchParams({
        page: "1",
        perPage: "1000",
        fields: "id",
        filter: `article_id = "${escapeFilterValue(articleId)}"`,
      });
      const attachments = await getClientRecords<RawPocketBaseRecord & Pick<Attachment, "id">>(
        "attachments",
        params
      );

      // An uploaded folder can leave hundreds of files here, so go a few at a time.
      const ids = attachments.items.map((attachment) => attachment.id);
      while (ids.length > 0) {
        await Promise.all(ids.splice(0, 6).map((id) => deleteRecord("attachments", id)));
      }
      await deleteRecord("articles", articleId);
      toast.success("Article deleted", { description: articleTitle });

      router.refresh();
      router.push(companyId ? `/articles?companyId=${encodeURIComponent(companyId)}` : "/articles");
    } catch (error) {
      console.error("Delete article error:", error);
      toast.error("Couldn't delete the article", { description: describeError(error) });
      setDeleting(false);
    }
  }

  return (
    <button
      type="button"
      onClick={deleteArticle}
      disabled={deleting}
      className={className || "btn btn-danger btn-sm"}
    >
      {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
      {deleting ? "Deleting…" : label}
    </button>
  );
}
