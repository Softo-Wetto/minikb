"use client";

import { useRef, useState, type DragEvent } from "react";
import { Loader2, Upload } from "lucide-react";
import { toast } from "@/components/feedback";
import { describeError } from "@/lib/errors";
import { createAttachment } from "@/lib/pocketbase/client";
import { cn } from "@/lib/utils";
import type { Attachment } from "@/types/database";

/** Drop zone and file picker. Uploads one file at a time and reports each new record. */
export default function AttachmentUpload({
  articleId,
  assetId,
  onUploaded,
}: {
  articleId?: string;
  assetId?: string;
  onUploaded?: (attachment: Attachment) => void;
}) {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const uploading = progress !== null;

  async function uploadFiles(files: File[]) {
    if (files.length === 0 || uploading) return;

    let uploaded = 0;
    let lastUploaded = "";
    setProgress({ done: 0, total: files.length });

    // Keep going after a failure, so one bad file doesn't block the rest.
    for (const file of files) {
      try {
        const record = (await createAttachment({ articleId, assetId, file })) as unknown as Attachment;
        uploaded += 1;
        lastUploaded = file.name;
        onUploaded?.(record);
      } catch (error) {
        toast.error(`Couldn't upload ${file.name}`, { description: describeError(error) });
      }
      setProgress((current) => (current ? { ...current, done: current.done + 1 } : current));
    }

    if (uploaded > 0) {
      toast.success(uploaded === 1 ? "File uploaded" : `${uploaded} files uploaded`, {
        description: uploaded === 1 ? lastUploaded : undefined,
      });
    }

    if (inputRef.current) inputRef.current.value = "";
    setProgress(null);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    void uploadFiles(Array.from(event.dataTransfer.files ?? []));
  }

  return (
    <label
      onDragOver={(event) => {
        event.preventDefault();
        if (!uploading) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={cn(
        "flex items-center gap-3 rounded-lg border border-dashed px-3.5 py-3 text-sm transition-[border-color,background-color,color] duration-150",
        uploading
          ? "cursor-progress border-line-2 text-fg-3"
          : "cursor-pointer border-line-2 text-fg-2 hover:border-fg-3 hover:bg-surface-2/50 hover:text-fg",
        dragging && "scale-[1.01] border-accent bg-accent/5 text-fg",
      )}
    >
      {uploading ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
      ) : (
        <Upload className={cn("h-4 w-4 shrink-0 transition-colors", dragging ? "text-accent-fg" : "text-fg-3")} />
      )}
      <span className="min-w-0">
        {progress ? (
          progress.total === 1 ? (
            "Uploading…"
          ) : (
            `Uploading ${Math.min(progress.done + 1, progress.total)} of ${progress.total}…`
          )
        ) : dragging ? (
          <span className="font-medium text-fg">Drop to upload</span>
        ) : (
          <>
            <span className="font-medium text-fg">Add files</span> or drop them here
          </>
        )}
      </span>
      <input
        ref={inputRef}
        type="file"
        multiple
        onChange={(event) => void uploadFiles(Array.from(event.target.files ?? []))}
        className="sr-only"
        disabled={uploading}
      />
    </label>
  );
}
