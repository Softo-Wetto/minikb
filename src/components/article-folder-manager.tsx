"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Folder,
  FolderPlus,
  Pencil,
  Trash2,
} from "lucide-react";
import Modal from "@/components/modal";
import {
  createRecord,
  deleteRecord,
  getClientRecords,
  getCurrentAuth,
  updateRecord,
} from "@/lib/pocketbase/client";
import type { ArticleFolderOption } from "@/lib/article-folders";
import type { ArticleFolder, RawPocketBaseRecord } from "@/types/database";
import { toast } from "@/components/feedback";
import { describeError } from "@/lib/errors";

type ArticleRow = RawPocketBaseRecord & {
  category: string | null;
};

function normalizeFolder(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

function escapeFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export default function ArticleFolderManager({
  initialFolders,
}: {
  initialFolders: ArticleFolderOption[];
}) {
  const router = useRouter();
  const [folders, setFolders] = useState(initialFolders);
  const [newFolder, setNewFolder] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ArticleFolderOption | null>(null);
  const [moveTo, setMoveTo] = useState("General");

  const folderNames = useMemo(() => folders.map((folder) => folder.name), [folders]);

  async function ensureManaged(folder: ArticleFolderOption, index: number) {
    if (folder.id) return folder.id;

    const auth = getCurrentAuth();
    const record = await createRecord<ArticleFolder>("article_folders", {
      name: folder.name,
      sort_order: index + 1,
      ...(auth?.user.id ? { created_by: auth.user.id } : {}),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    setFolders((current) =>
      current.map((item) =>
        item.name === folder.name
          ? { ...item, id: record.id, managed: true, sort_order: index + 1 }
          : item,
      ),
    );

    return record.id;
  }

  async function updateFolderOrder(nextFolders: ArticleFolderOption[]) {
    setBusy("order");

    try {
      for (const [index, folder] of nextFolders.entries()) {
        const id = await ensureManaged(folder, index);
        await updateRecord("article_folders", id, {
          sort_order: index + 1,
          updated_at: new Date().toISOString(),
        });
      }

      setFolders(
        nextFolders.map((folder, index) => ({
          ...folder,
          sort_order: index + 1,
          managed: true,
        })),
      );
      router.refresh();
    } catch (error) {
      toast.error("Couldn't save the folder order", { description: describeError(error) });
    } finally {
      setBusy(null);
    }
  }

  async function moveFolder(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= folders.length) return;

    const next = [...folders];
    const [item] = next.splice(index, 1);
    next.splice(nextIndex, 0, item);
    await updateFolderOrder(next);
  }

  async function createFolder() {
    const name = normalizeFolder(newFolder);
    if (!name) return;
    if (folderNames.some((folder) => folder.toLowerCase() === name.toLowerCase())) {
      toast.error("That folder already exists");
      return;
    }

    setBusy("create");

    try {
      const auth = getCurrentAuth();
      const sortOrder = folders.length + 1;
      const record = await createRecord<ArticleFolder>("article_folders", {
        name,
        sort_order: sortOrder,
        ...(auth?.user.id ? { created_by: auth.user.id } : {}),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      setFolders((current) => [
        ...current,
        {
          id: record.id,
          name,
          sort_order: sortOrder,
          articleCount: 0,
          managed: true,
        },
      ]);
      setNewFolder("");
      router.refresh();
      toast.success(`Folder "${name}" created`);
    } catch (error) {
      toast.error("Couldn't create the folder", { description: describeError(error) });
    } finally {
      setBusy(null);
    }
  }

  async function getArticlesInFolder(name: string) {
    const articles: ArticleRow[] = [];
    let page = 1;
    let totalPages = 1;

    do {
      const response = await getClientRecords<ArticleRow>(
        "articles",
        new URLSearchParams({
          page: String(page),
          perPage: "200",
          fields: "id,category",
          filter: `category = "${escapeFilterValue(name)}"`,
        }),
      );

      articles.push(...response.items);
      totalPages = response.totalPages || 1;
      page += 1;
    } while (page <= totalPages);

    return articles;
  }

  async function renameFolder(folder: ArticleFolderOption) {
    const nextName = normalizeFolder(editingName);
    if (!nextName || nextName === folder.name) {
      setEditing(null);
      return;
    }

    if (folderNames.some((name) => name.toLowerCase() === nextName.toLowerCase())) {
      toast.error("That folder already exists");
      return;
    }

    setBusy(folder.name);

    try {
      const index = folders.findIndex((item) => item.name === folder.name);
      const id = await ensureManaged(folder, Math.max(index, 0));
      await updateRecord("article_folders", id, {
        name: nextName,
        updated_at: new Date().toISOString(),
      });

      const articles = await getArticlesInFolder(folder.name);
      await Promise.all(
        articles.map((article) =>
          updateRecord("articles", article.id, {
            category: nextName,
            updated_at: new Date().toISOString(),
          }),
        ),
      );

      setFolders((current) =>
        current.map((item) =>
          item.name === folder.name
            ? { ...item, id, name: nextName, managed: true }
            : item,
        ),
      );
      setEditing(null);
      router.refresh();
      toast.success(`Renamed to "${nextName}"`, { description: `Articles in "${folder.name}" moved with it.` });
    } catch (error) {
      toast.error("Couldn't rename the folder", { description: describeError(error) });
    } finally {
      setBusy(null);
    }
  }

  function startDelete(folder: ArticleFolderOption) {
    if (folder.name === "General") {
      toast.info("General can't be deleted", { description: "It's where articles without a folder live." });
      return;
    }

    setDeleting(folder);
    setMoveTo(folderNames.find((name) => name !== folder.name) || "General");
  }

  async function deleteFolder(folder: ArticleFolderOption, replacement: string) {
    const replacementName = normalizeFolder(replacement);
    if (!replacementName || replacementName === folder.name) return;

    setBusy(folder.name);

    try {
      const articles = await getArticlesInFolder(folder.name);
      await Promise.all(
        articles.map((article) =>
          updateRecord("articles", article.id, {
            category: replacementName,
            updated_at: new Date().toISOString(),
          }),
        ),
      );

      if (folder.id) {
        await deleteRecord("article_folders", folder.id);
      }

      setFolders((current) => {
        const replacementExists = current.some((item) => item.name === replacementName);
        const withoutDeleted = current.filter((item) => item.name !== folder.name);
        const movedCount = articles.length || folder.articleCount;

        return replacementExists
          ? withoutDeleted.map((item) =>
              item.name === replacementName
                ? { ...item, articleCount: item.articleCount + movedCount }
                : item,
            )
          : [
              ...withoutDeleted,
              {
                name: replacementName,
                sort_order: null,
                articleCount: movedCount,
                managed: false,
              },
            ];
      });

      setDeleting(null);
      router.refresh();
      toast.success(`Folder "${folder.name}" deleted`);
    } catch (error) {
      toast.error("Couldn't delete the folder", { description: describeError(error) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <form
        className="mb-4 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void createFolder();
        }}
      >
        <label htmlFor="new-folder" className="sr-only">New folder name</label>
        <input
          id="new-folder"
          value={newFolder}
          onChange={(event) => setNewFolder(event.target.value)}
          placeholder="New folder name"
          className="field min-w-0 flex-1 sm:max-w-sm"
        />
        <button
          type="submit"
          disabled={busy === "create" || !normalizeFolder(newFolder)}
          className="btn btn-primary"
        >
          <FolderPlus />
          Add folder
        </button>
      </form>


      <div className="panel stagger divide-line overflow-hidden">
        {folders.map((folder, index) => {
          const isEditing = editing === folder.name;
          const isBusy = busy === folder.name || busy === "order";

          return (
            <div key={folder.name} className="group flex items-center gap-3 px-4 py-2.5 hover:bg-surface-2/60">
              <Folder className="h-4 w-4 shrink-0 text-fg-3" />

              {isEditing ? (
                <form
                  className="flex min-w-0 flex-1 gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void renameFolder(folder);
                  }}
                >
                  <input
                    autoFocus
                    value={editingName}
                    aria-label={`Rename ${folder.name}`}
                    onChange={(event) => setEditingName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setEditing(null);
                    }}
                    className="field field-sm min-w-0 flex-1"
                  />
                  <button type="submit" disabled={isBusy} className="btn btn-primary btn-sm">
                    Save
                  </button>
                  <button type="button" onClick={() => setEditing(null)} className="btn btn-ghost btn-sm">
                    Cancel
                  </button>
                </form>
              ) : (
                <>
                  <p className="min-w-0 flex-1 truncate text-[0.9375rem] text-fg">{folder.name}</p>
                  <span className="shrink-0 text-sm tabular-nums text-fg-3">
                    {folder.articleCount} article{folder.articleCount === 1 ? "" : "s"}
                  </span>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => moveFolder(index, -1)}
                      disabled={index === 0 || isBusy}
                      className="btn btn-ghost btn-icon btn-sm text-fg-3"
                      title="Move up"
                      aria-label={`Move ${folder.name} up`}
                    >
                      <ArrowUp />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveFolder(index, 1)}
                      disabled={index === folders.length - 1 || isBusy}
                      className="btn btn-ghost btn-icon btn-sm text-fg-3"
                      title="Move down"
                      aria-label={`Move ${folder.name} down`}
                    >
                      <ArrowDown />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(folder.name);
                        setEditingName(folder.name);
                      }}
                      disabled={isBusy}
                      className="btn btn-ghost btn-icon btn-sm text-fg-3"
                      title="Rename"
                      aria-label={`Rename ${folder.name}`}
                    >
                      <Pencil />
                    </button>
                    <button
                      type="button"
                      onClick={() => startDelete(folder)}
                      disabled={folder.name === "General" || isBusy}
                      className="btn btn-ghost btn-icon btn-sm text-fg-3 hover:text-red-300"
                      title={folder.name === "General" ? "General can't be deleted" : "Delete"}
                      aria-label={`Delete ${folder.name}`}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        size="sm"
        title={deleting ? `Delete "${deleting.name}"?` : "Delete folder"}
        description={
          deleting && deleting.articleCount > 0
            ? `Its ${deleting.articleCount} article${deleting.articleCount === 1 ? "" : "s"} will move to another folder.`
            : "It has no articles."
        }
        footer={
          <>
            <button type="button" onClick={() => setDeleting(null)} className="btn btn-ghost">
              Cancel
            </button>
            <button
              type="button"
              disabled={!deleting || busy === deleting?.name}
              onClick={() => deleting && void deleteFolder(deleting, moveTo)}
              className="btn btn-danger"
            >
              Delete folder
            </button>
          </>
        }
      >
        {deleting && deleting.articleCount > 0 && (
          <div>
            <label className="label" htmlFor="move-to-folder">Move articles to</label>
            <select
              id="move-to-folder"
              value={moveTo}
              onChange={(event) => setMoveTo(event.target.value)}
              className="field"
            >
              {Array.from(new Set(["General", ...folderNames]))
                .filter((name) => name !== deleting.name)
                .map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
            </select>
          </div>
        )}
      </Modal>
    </div>
  );
}
