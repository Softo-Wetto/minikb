"use client";

import { useRef, useState } from "react";
import {
  Archive,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  MoreHorizontal,
  Paperclip,
  RefreshCw,
  Trash2,
} from "lucide-react";
import AttachmentUpload from "@/components/attachment-upload";
import Dropdown from "@/components/dropdown";
import { confirmDialog, toast } from "@/components/feedback";
import { describeError } from "@/lib/errors";
import {
  deleteRecord,
  replaceAttachment,
} from "@/lib/pocketbase/client";
import { getPocketBaseFileUrl } from "@/lib/pocketbase/config";
import { mergeReplacedAttachment } from "@/lib/attachment-files";
import type { Attachment } from "@/types/database";

type AttachmentItem = Pick<
  Attachment,
  | "id"
  | "file"
  | "file_name"
  | "file_path"
  | "file_size"
  | "mime_type"
  | "updated_at"
>;

type AttachmentManagerProps = {
  attachments: AttachmentItem[];
  articleId?: string;
  assetId?: string;
  canManage?: boolean;
  /** Renders a heading with a live file count above the list. */
  heading?: string;
};

function formatFileSize(bytes?: number | null) {
  if (!bytes || bytes < 1) return null;

  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  return `${size >= 10 || unitIndex === 0 ? size.toFixed(0) : size.toFixed(1)} ${units[unitIndex]}`;
}

function fileKind(mimeType?: string | null, fileName?: string | null) {
  const type = mimeType?.toLowerCase() ?? "";
  const name = fileName?.toLowerCase() ?? "";
  const extension = name.includes(".") ? name.split(".").pop()?.toUpperCase() : undefined;

  if (type.includes("image") || /\.(png|jpe?g|gif|webp|svg)$/.test(name)) {
    return { label: extension ?? "Image", icon: ImageIcon };
  }

  if (type.includes("pdf") || name.endsWith(".pdf")) {
    return { label: "PDF", icon: FileText };
  }

  if (/\.(zip|7z|rar|tar|gz)$/.test(name)) {
    return { label: extension ?? "Archive", icon: Archive };
  }

  return { label: extension ?? "File", icon: Paperclip };
}

export default function AttachmentManager({
  attachments,
  articleId,
  assetId,
  canManage = false,
  heading,
}: AttachmentManagerProps) {
  const [items, setItems] = useState(attachments);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const replacementInputRef = useRef<HTMLInputElement>(null);
  const replacementTargetRef = useRef<AttachmentItem | null>(null);

  function fileUrl(file: AttachmentItem) {
    const url = getPocketBaseFileUrl(
      "attachments",
      file.id,
      file.file || file.file_path,
    );

    if (!url || !file.updated_at) return url;
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}v=${encodeURIComponent(file.updated_at)}`;
  }

  function chooseReplacement(file: AttachmentItem) {
    replacementTargetRef.current = file;
    replacementInputRef.current?.click();
  }

  async function handleReplacement(event: React.ChangeEvent<HTMLInputElement>) {
    const selectedFile = event.currentTarget.files?.[0];
    const target = replacementTargetRef.current;
    event.currentTarget.value = "";

    if (!selectedFile || !target) {
      replacementTargetRef.current = null;
      return;
    }

    setReplacingId(target.id);

    try {
      const replacement = await replaceAttachment({
        attachmentId: target.id,
        file: selectedFile,
      });
      const nextItem: AttachmentItem = {
        id: replacement.id,
        file: replacement.file,
        file_name: replacement.file_name,
        file_path: replacement.file_path,
        file_size: replacement.file_size,
        mime_type: replacement.mime_type,
        updated_at: replacement.updated_at,
      };

      setItems((current) => mergeReplacedAttachment(current, nextItem));
      toast.success("File replaced", { description: nextItem.file_name });
    } catch (error) {
      toast.error("Couldn't replace the file", { description: describeError(error) });
    } finally {
      replacementTargetRef.current = null;
      setReplacingId(null);
    }
  }

  async function deleteAttachment(file: AttachmentItem) {
    const confirmed = await confirmDialog({
      title: `Delete "${file.file_name}"?`,
      description: "The file is removed for everyone. This can't be undone.",
      confirmLabel: "Delete file",
      tone: "danger",
    });
    if (!confirmed) return;

    setDeletingId(file.id);

    try {
      await deleteRecord("attachments", file.id);
      setItems((current) => current.filter((item) => item.id !== file.id));
      toast.success("File deleted", { description: file.file_name });
    } catch (error) {
      toast.error("Couldn't delete the file", { description: describeError(error) });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-3">
      {heading && (
        <h2 className="flex items-baseline gap-2 text-base font-semibold text-fg">
          {heading}
          {items.length > 0 && <span className="text-sm font-normal tabular-nums text-fg-3">{items.length}</span>}
        </h2>
      )}
      <input
        ref={replacementInputRef}
        type="file"
        className="sr-only"
        aria-label="Choose replacement file"
        onChange={handleReplacement}
      />

      {items.length === 0 && !canManage && (
        <p className="text-sm text-fg-3">No files attached.</p>
      )}

      {items.length > 0 && (
        <ul className="stagger divide-line overflow-hidden rounded-lg border border-line">
          {items.map((file) => {
            const url = fileUrl(file);
            const kind = fileKind(file.mime_type, file.file_name);
            const size = formatFileSize(file.file_size);
            const Icon = kind.icon;
            const busy = deletingId === file.id || replacingId === file.id;

            return (
              <li
                key={file.id}
                className="group relative flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-surface-2"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-surface-3 text-fg-2 transition-colors group-hover:text-fg">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
                </span>

                <div className="min-w-0 flex-1">
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="stretched-link block truncate text-sm font-medium text-fg"
                      title={file.file_name}
                    >
                      {file.file_name}
                    </a>
                  ) : (
                    <p className="truncate text-sm font-medium text-fg" title={file.file_name}>
                      {file.file_name}
                    </p>
                  )}
                  <p className="mt-0.5 text-[13px] text-fg-3">
                    {replacingId === file.id
                      ? "Replacing…"
                      : deletingId === file.id
                        ? "Deleting…"
                        : [kind.label, size].filter(Boolean).join(" · ")}
                  </p>
                </div>

                <div className="relative z-10 flex shrink-0 items-center gap-0.5">
                  {url && (
                    <>
                      <a
                        href={url}
                        download={file.file_name}
                        className="btn btn-ghost btn-icon btn-sm"
                        aria-label={`Download ${file.file_name}`}
                        title="Download"
                      >
                        <Download className="h-4 w-4" />
                      </a>
                    </>
                  )}

                  {canManage && (
                    <Dropdown
                      label={`More actions for ${file.file_name}`}
                      align="end"
                      buttonClassName="btn btn-ghost btn-icon btn-sm"
                      buttonContent={<MoreHorizontal className="h-4 w-4" />}
                    >
                      {(close) => (
                        <>
                          {url && (
                            <a
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              role="menuitem"
                              className="menu-item"
                              onClick={() => close()}
                            >
                              <ExternalLink />
                              Open in new tab
                            </a>
                          )}
                          <button
                            type="button"
                            role="menuitem"
                            className="menu-item"
                            disabled={busy}
                            onClick={() => {
                              close();
                              chooseReplacement(file);
                            }}
                          >
                            <RefreshCw />
                            Replace file
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            className="menu-item menu-item-danger"
                            disabled={busy}
                            onClick={() => {
                              close();
                              void deleteAttachment(file);
                            }}
                          >
                            <Trash2 />
                            Delete
                          </button>
                        </>
                      )}
                    </Dropdown>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {canManage && (
        <AttachmentUpload
          articleId={articleId}
          assetId={assetId}
          onUploaded={(attachment) => setItems((current) => [attachment, ...current])}
        />
      )}
    </div>
  );
}
