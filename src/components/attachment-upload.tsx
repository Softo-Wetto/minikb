"use client";

import { useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { FileUp, FolderUp, Upload } from "lucide-react";
import { confirmDialog, toast } from "@/components/feedback";
import {
  MAX_FILE_BYTES,
  MAX_FILES_PER_UPLOAD,
  pendingFromDrop,
  pendingFromInput,
  type PendingFile,
} from "@/lib/attachment-files";
import { describeError } from "@/lib/errors";
import { createAttachment } from "@/lib/pocketbase/client";
import { cn, formatFileSize } from "@/lib/utils";
import type { Attachment } from "@/types/database";

/** Uploads running at once. More than this slows every one of them down. */
const PARALLEL_UPLOADS = 3;

/** Uploads bigger than this ask first, in case the wrong folder was picked. */
const ASK_ABOVE_FILES = 40;

type Progress = { done: number; total: number; current: string };

/** Drop zone with file and folder pickers. Reports each record as it's saved. */
export default function AttachmentUpload({
  articleId,
  assetId,
  onUploaded,
}: {
  articleId?: string;
  assetId?: string;
  onUploaded?: (attachment: Attachment) => void;
}) {
  const router = useRouter();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const stopRef = useRef(false);
  const uploading = progress !== null;

  async function upload(pending: PendingFile[], fromFolder: boolean) {
    if (uploading) return;

    if (pending.length === 0) {
      if (fromFolder) toast.info("There are no files in that folder");
      return;
    }

    if (pending.length > MAX_FILES_PER_UPLOAD) {
      toast.error(`That's ${pending.length} files`, {
        description: `You can upload ${MAX_FILES_PER_UPLOAD} at a time. Pick a smaller folder, or zip it first.`,
      });
      return;
    }

    if (pending.length > ASK_ABOVE_FILES) {
      const size = formatFileSize(pending.reduce((total, item) => total + item.file.size, 0));
      const confirmed = await confirmDialog({
        title: `Upload ${pending.length} files?`,
        description: `${size ? `${size} in total. ` : ""}Folders inside keep their structure.`,
        confirmLabel: "Upload",
        tone: "primary",
      });
      if (!confirmed) return;
    }

    const queue = [...pending];
    const failed: { name: string; reason: string }[] = [];
    let uploaded = 0;
    let lastUploaded = "";
    stopRef.current = false;
    setProgress({ done: 0, total: pending.length, current: pending[0].file.name });

    async function worker() {
      for (let item = queue.shift(); item && !stopRef.current; item = queue.shift()) {
        const { file, path } = item;
        setProgress((current) => current && { ...current, current: file.name });

        try {
          if (file.size > MAX_FILE_BYTES) throw new Error("It's larger than the 100 MB limit.");
          const record = await createAttachment({ articleId, assetId, file, path });
          uploaded += 1;
          lastUploaded = file.name;
          onUploaded?.(record as unknown as Attachment);
        } catch (error) {
          failed.push({ name: file.name, reason: describeError(error) });
          // Signed out: every file after this one would fail the same way.
          const { status, message } = error as { status?: number; message?: string };
          if (status === 401 || message === "Not logged in") stopRef.current = true;
        }

        setProgress((current) => current && { ...current, done: current.done + 1 });
      }
    }

    await Promise.all(Array.from({ length: PARALLEL_UPLOADS }, worker));
    setProgress(null);
    if (uploaded > 0) router.refresh();

    if (uploaded + failed.length < pending.length) {
      toast.info("Upload stopped", {
        description: `${uploaded} of ${pending.length} files were uploaded.`,
      });
    } else if (uploaded === 1) {
      toast.success("File uploaded", { description: lastUploaded });
    } else if (uploaded > 1) {
      toast.success(`${uploaded} files uploaded`);
    }

    if (failed.length === 1) {
      toast.error(`Couldn't upload ${failed[0].name}`, { description: failed[0].reason });
    } else if (failed.length > 1) {
      const names = failed.slice(0, 3).map((item) => item.name).join(", ");
      const more = failed.length > 3 ? ` and ${failed.length - 3} more` : "";
      toast.error(`${failed.length} files weren't uploaded`, {
        description: `${names}${more}. ${failed[0].reason}`,
      });
    }
  }

  async function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (uploading) return;

    try {
      const pending = await pendingFromDrop(event.dataTransfer);
      await upload(pending, true);
    } catch {
      toast.error("Couldn't read that folder", { description: "Try the Add folder button instead." });
    }
  }

  function handleChoice(event: React.ChangeEvent<HTMLInputElement>, fromFolder: boolean) {
    const pending = pendingFromInput(event.currentTarget.files ?? []);
    // Cleared straight away so choosing the same thing again still counts as a change.
    event.currentTarget.value = "";
    void upload(pending, fromFolder);
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        if (!uploading) setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={handleDrop}
      className={cn(
        "relative rounded-lg border border-dashed border-line-2 p-3 transition-[border-color,background-color] duration-150",
        dragging && "border-accent bg-accent/5",
      )}
    >
      {progress ? (
        <div role="status" className="animate-fade-in">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium tabular-nums text-fg">
              {progress.total === 1
                ? "Uploading"
                : `Uploading ${Math.min(progress.done + 1, progress.total)} of ${progress.total}`}
            </p>
            {progress.total > 1 && (
              <button
                type="button"
                onClick={() => {
                  stopRef.current = true;
                }}
                className="btn btn-ghost btn-sm -my-1 -mr-1"
              >
                Stop
              </button>
            )}
          </div>
          <p className="mt-0.5 truncate text-[13px] text-fg-3">{progress.current}</p>
          <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-surface-3">
            <div
              className={cn(
                "h-full rounded-full bg-accent transition-[width] duration-300",
                progress.total === 1 && "upload-bar-waiting",
              )}
              style={{ width: progress.total === 1 ? "100%" : `${(progress.done / progress.total) * 100}%` }}
            />
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn btn-secondary btn-sm"
            >
              <FileUp />
              Add files
            </button>
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="btn btn-secondary btn-sm"
            >
              <FolderUp />
              Add folder
            </button>
          </div>
          <p className="mt-2 text-center text-[13px] text-fg-3">or drop files and folders here</p>
        </>
      )}

      {dragging && (
        <p className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 rounded-lg bg-surface text-sm font-medium text-fg">
          <Upload className="h-4 w-4 text-accent-fg" />
          Drop to upload
        </p>
      )}

      <input
        ref={fileInputRef}
        type="file"
        multiple
        hidden
        aria-label="Choose files to upload"
        onChange={(event) => handleChoice(event, false)}
      />
      <input
        ref={folderInputRef}
        type="file"
        hidden
        aria-label="Choose a folder to upload"
        onChange={(event) => handleChoice(event, true)}
        // Not in React's types, but every current browser understands it.
        {...{ webkitdirectory: "" }}
      />
    </div>
  );
}
