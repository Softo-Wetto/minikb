"use client";

import { Fragment, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Folder,
  FolderOpen,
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
import {
  attachmentFolder,
  filesInFolder,
  groupByFolder,
  mergeReplacedAttachment,
  type FileFolder,
} from "@/lib/attachment-files";
import { cn, formatFileSize } from "@/lib/utils";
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

function countLabel(count: number) {
  return `${count} ${count === 1 ? "file" : "files"}`;
}

/** Nested rows step in by a little; the column is narrow. */
function indent(depth: number) {
  return { paddingLeft: `${0.75 + depth * 0.875}rem` };
}

function FileRow({
  file,
  depth,
  canManage,
  busy,
  onReplace,
  onDelete,
}: {
  file: AttachmentItem;
  depth: number;
  canManage: boolean;
  busy: "replacing" | "deleting" | null;
  onReplace: () => void;
  onDelete: () => void;
}) {
  const url = fileUrl(file);
  const kind = fileKind(file.mime_type, file.file_name);
  const Icon = kind.icon;

  return (
    <li
      style={indent(depth)}
      className="group relative flex items-center gap-3 py-2.5 pr-3 transition-colors hover:bg-surface-2"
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
          {busy === "replacing"
            ? "Replacing…"
            : busy === "deleting"
              ? "Deleting…"
              : [kind.label, formatFileSize(file.file_size)].filter(Boolean).join(" · ")}
        </p>
      </div>

      <div className="relative z-10 flex shrink-0 items-center gap-0.5">
        {url && (
          <a
            href={url}
            download={file.file_name}
            className="btn btn-ghost btn-icon btn-sm"
            aria-label={`Download ${file.file_name}`}
            title="Download"
          >
            <Download className="h-4 w-4" />
          </a>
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
                  disabled={busy !== null}
                  onClick={() => {
                    close();
                    onReplace();
                  }}
                >
                  <RefreshCw />
                  Replace file
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item menu-item-danger"
                  disabled={busy !== null}
                  onClick={() => {
                    close();
                    onDelete();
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
}

function FolderRow({
  folder,
  depth,
  open,
  canManage,
  busy,
  onToggle,
  onDelete,
}: {
  folder: FileFolder<AttachmentItem>;
  depth: number;
  open: boolean;
  canManage: boolean;
  busy: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const Icon = open ? FolderOpen : Folder;

  return (
    <li
      style={indent(depth)}
      className="group relative flex items-center gap-3 py-2.5 pr-3 transition-colors hover:bg-surface-2"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent/10 text-accent-fg">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
      </span>

      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="stretched-link min-w-0 flex-1 text-left"
        title={folder.name}
      >
        <span className="block truncate text-sm font-medium text-fg">{folder.name}</span>
        <span className="mt-0.5 block text-[13px] text-fg-3">
          {busy ? "Deleting…" : [countLabel(folder.count), formatFileSize(folder.bytes)].filter(Boolean).join(" · ")}
        </span>
      </button>

      <div className="flex shrink-0 items-center gap-0.5">
        {canManage && (
          <div className="relative z-10">
            <Dropdown
              label={`More actions for the folder ${folder.name}`}
              align="end"
              buttonClassName="btn btn-ghost btn-icon btn-sm"
              buttonContent={<MoreHorizontal className="h-4 w-4" />}
            >
              {(close) => (
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item menu-item-danger"
                  disabled={busy}
                  onClick={() => {
                    close();
                    onDelete();
                  }}
                >
                  <Trash2 />
                  Delete folder
                </button>
              )}
            </Dropdown>
          </div>
        )}
        <ChevronRight
          aria-hidden="true"
          className={cn("mx-2 h-4 w-4 text-fg-3 transition-transform duration-150", open && "rotate-90")}
        />
      </div>
    </li>
  );
}

export default function AttachmentManager({
  attachments,
  articleId,
  assetId,
  canManage = false,
  heading,
}: AttachmentManagerProps) {
  const router = useRouter();
  const [items, setItems] = useState(attachments);
  const [openFolders, setOpenFolders] = useState<ReadonlySet<string>>(new Set());
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingFolder, setDeletingFolder] = useState<string | null>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const replacementInputRef = useRef<HTMLInputElement>(null);
  const replacementTargetRef = useRef<AttachmentItem | null>(null);
  const tree = useMemo(() => groupByFolder(items), [items]);

  function toggleFolder(path: string) {
    setOpenFolders((current) => {
      const next = new Set(current);
      if (!next.delete(path)) next.add(path);
      return next;
    });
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
      const folder = attachmentFolder(target);
      const replacement = await replaceAttachment({
        attachmentId: target.id,
        file: selectedFile,
        path: folder ? `${folder}/${selectedFile.name}` : undefined,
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
      router.refresh();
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
      router.refresh();
      toast.success("File deleted", { description: file.file_name });
    } catch (error) {
      toast.error("Couldn't delete the file", { description: describeError(error) });
    } finally {
      setDeletingId(null);
    }
  }

  async function deleteFolder(folder: FileFolder<AttachmentItem>) {
    const confirmed = await confirmDialog({
      title: `Delete the folder "${folder.name}"?`,
      description: `${folder.count === 1 ? "The file" : `All ${folder.count} files`} inside ${folder.count === 1 ? "is" : "are"} removed for everyone. This can't be undone.`,
      confirmLabel: "Delete folder",
      tone: "danger",
    });
    if (!confirmed) return;

    setDeletingFolder(folder.path);
    const queue = filesInFolder(items, folder.path);
    let failure: unknown = null;
    let left = 0;

    async function worker() {
      for (let file = queue.shift(); file; file = queue.shift()) {
        const { id } = file;
        try {
          await deleteRecord("attachments", id);
          setItems((current) => current.filter((item) => item.id !== id));
        } catch (error) {
          failure = error;
          left += 1;
        }
      }
    }

    await Promise.all(Array.from({ length: 4 }, worker));
    setDeletingFolder(null);
    router.refresh();

    if (failure) {
      toast.error(`Couldn't delete ${countLabel(left)} in ${folder.name}`, { description: describeError(failure) });
    } else {
      toast.success("Folder deleted", { description: folder.name });
    }
  }

  function renderFolder(folder: FileFolder<AttachmentItem>, depth: number): React.ReactNode {
    return (
      <>
        {folder.folders.map((child) => {
          const open = openFolders.has(child.path);
          return (
            <Fragment key={`folder:${child.path}`}>
              <FolderRow
                folder={child}
                depth={depth}
                open={open}
                canManage={canManage}
                busy={deletingFolder === child.path}
                onToggle={() => toggleFolder(child.path)}
                onDelete={() => void deleteFolder(child)}
              />
              {open && renderFolder(child, depth + 1)}
            </Fragment>
          );
        })}
        {folder.files.map((file) => (
          <FileRow
            key={file.id}
            file={file}
            depth={depth}
            canManage={canManage}
            busy={replacingId === file.id ? "replacing" : deletingId === file.id ? "deleting" : null}
            onReplace={() => chooseReplacement(file)}
            onDelete={() => void deleteAttachment(file)}
          />
        ))}
      </>
    );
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
        tabIndex={-1}
        aria-label="Choose replacement file"
        onChange={handleReplacement}
      />

      {items.length === 0 && !canManage && (
        <p className="text-sm text-fg-3">No files attached.</p>
      )}

      {items.length > 0 && (
        <ul className="stagger divide-line overflow-hidden rounded-lg border border-line">
          {renderFolder(tree, 0)}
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
