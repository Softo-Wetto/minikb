/** PocketBase's limit for the attachments collection. */
export const MAX_FILE_BYTES = 100 * 1024 * 1024;

/** The most files one upload can add, so a stray drop can't send a whole drive. */
export const MAX_FILES_PER_UPLOAD = 300;

/** A file to upload, with its place in the folder it came from ("Configs/office/fw.conf"). */
export type PendingFile = { file: File; path: string };

// Files the operating system leaves in folders, and Office's lock files.
const CLUTTER = /^(?:\.DS_Store|\._.*|Thumbs\.db|desktop\.ini|~\$.*)$/i;
const CLUTTER_FOLDERS = new Set(["__MACOSX", ".git", "node_modules"]);

export function isClutter(path: string) {
  const parts = path.split("/");
  const name = parts.pop() ?? "";
  return CLUTTER.test(name) || parts.some((part) => CLUTTER_FOLDERS.has(part));
}

/** Files from an <input>. A folder picker fills in webkitRelativePath. */
export function pendingFromInput(files: Iterable<File>): PendingFile[] {
  return Array.from(files, (file) => ({ file, path: file.webkitRelativePath || file.name }))
    .filter((item) => !isClutter(item.path));
}

type Entry = Pick<FileSystemEntry, "isFile" | "isDirectory" | "name">;

async function readEntry(entry: Entry, parent: string): Promise<PendingFile[]> {
  const path = parent ? `${parent}/${entry.name}` : entry.name;

  if (entry.isFile) {
    if (isClutter(path)) return [];
    const file = await new Promise<File>((resolve, reject) =>
      (entry as FileSystemFileEntry).file(resolve, reject));
    return [{ file, path }];
  }
  if (!entry.isDirectory || isClutter(`${path}/x`)) return [];

  // readEntries hands back about 100 at a time, so keep asking until it's empty.
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  const found: PendingFile[] = [];
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
      reader.readEntries(resolve, reject));
    if (batch.length === 0) return found;
    for (const child of batch) found.push(...await readEntry(child, path));
  }
}

/** Files from a drop, looking inside any folders. Call it during the drop event. */
export async function pendingFromDrop(
  transfer: Pick<DataTransfer, "items" | "files">,
): Promise<PendingFile[]> {
  // Entries have to be taken now: the browser empties the list after the event.
  const entries = Array.from(transfer.items ?? [])
    .filter((item) => item.kind === "file")
    .map((item) => item.webkitGetAsEntry?.() ?? null);

  if (entries.length === 0 || entries.some((entry) => entry === null)) {
    return pendingFromInput(transfer.files ?? []);
  }

  const found = await Promise.all(entries.map((entry) => readEntry(entry!, "")));
  return found.flat();
}

export function buildAttachmentFileFormData(file: File, path = file.name) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("file_name", file.name);
  formData.append("file_path", path);
  formData.append("file_size", String(file.size));
  formData.append("mime_type", file.type || "");
  return formData;
}

export function mergeReplacedAttachment<T extends { id: string }>(
  items: T[],
  replacement: T,
) {
  return items.map((item) =>
    item.id === replacement.id ? replacement : item,
  );
}

type FileLike = { file_name: string; file_path?: string | null; file_size?: number | null };

/**
 * The folder a file was uploaded in, or "" when it was added on its own. Paths
 * that don't end in the file's name are storage locations, not folders.
 */
export function attachmentFolder(item: FileLike) {
  const parts = (item.file_path || "").split("/").filter(Boolean);
  return parts.pop() === item.file_name ? parts.join("/") : "";
}

export type FileFolder<T> = {
  name: string;
  path: string;
  folders: FileFolder<T>[];
  files: T[];
  /** Files in here and every folder below. */
  count: number;
  bytes: number;
};

/** Arranges a flat list of files into the folders they were uploaded in. */
export function groupByFolder<T extends FileLike>(items: T[]): FileFolder<T> {
  const makeFolder = (name: string, path: string): FileFolder<T> =>
    ({ name, path, folders: [], files: [], count: 0, bytes: 0 });
  const root = makeFolder("", "");

  for (const item of items) {
    let folder = root;
    folder.count += 1;
    folder.bytes += item.file_size || 0;

    for (const name of attachmentFolder(item).split("/").filter(Boolean)) {
      let next = folder.folders.find((child) => child.name === name);
      if (!next) {
        next = makeFolder(name, folder.path ? `${folder.path}/${name}` : name);
        folder.folders.push(next);
      }
      next.count += 1;
      next.bytes += item.file_size || 0;
      folder = next;
    }

    folder.files.push(item);
  }

  const byName = (left: string, right: string) =>
    left.localeCompare(right, undefined, { numeric: true, sensitivity: "base" });
  const sort = (folder: FileFolder<T>) => {
    folder.folders.sort((left, right) => byName(left.name, right.name));
    // Loose files keep the newest-first order they arrive in.
    if (folder !== root) folder.files.sort((left, right) => byName(left.file_name, right.file_name));
    folder.folders.forEach(sort);
  };
  sort(root);

  return root;
}

export function filesInFolder<T extends FileLike>(items: T[], path: string) {
  return items.filter((item) => {
    const folder = attachmentFolder(item);
    return folder === path || folder.startsWith(`${path}/`);
  });
}
