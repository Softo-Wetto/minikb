"use client";

import { useRef, useState, type DragEvent } from "react";
import { Loader2, Upload } from "lucide-react";
import { createAttachment } from "@/lib/pocketbase/client";
import { cn } from "@/lib/utils";

export default function AttachmentUpload({
  articleId,
  assetId,
  onUploaded,
}: {
  articleId?: string;
  assetId?: string;
  onUploaded?: () => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadCount, setUploadCount] = useState(0);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function uploadFiles(files: File[]) {
    if (files.length === 0 || uploading) return;

    setUploading(true);
    setUploadCount(files.length);

    try {
      for (const file of files) {
        await createAttachment({ articleId, assetId, file });
      }
      onUploaded?.();
      if (!onUploaded) {
        window.location.reload();
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      if (inputRef.current) inputRef.current.value = "";
      setUploading(false);
      setUploadCount(0);
    }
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
        "flex items-center gap-3 rounded-lg border border-dashed px-4 py-3 text-sm transition-colors",
        uploading
          ? "cursor-progress border-line-2 text-fg-3"
          : "cursor-pointer border-line-2 text-fg-2 hover:border-fg-3 hover:text-fg",
        dragging && "border-accent bg-accent/5 text-fg",
      )}
    >
      {uploading ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
      ) : (
        <Upload className="h-4 w-4 shrink-0 text-fg-3" />
      )}
      <span>
        {uploading ? (
          `Uploading ${uploadCount} ${uploadCount === 1 ? "file" : "files"}…`
        ) : (
          <>
            <span className="font-medium text-fg">Upload files</span>
            <span className="hidden sm:inline"> or drop them here</span>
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
