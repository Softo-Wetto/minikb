"use client";

import { useId, useMemo, useState } from "react";

type Props = {
  value: string;
  folders: string[];
  onChange: (folder: string) => void;
};

function normalizeFolder(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export default function ArticleFolderPicker({ value, folders, onChange }: Props) {
  const id = useId();
  const [adding, setAdding] = useState(false);
  const [newFolder, setNewFolder] = useState("");
  const [localFolders, setLocalFolders] = useState<string[]>([]);

  const options = useMemo(() => {
    return Array.from(
      new Set(
        ["General", ...folders, ...localFolders, value]
          .map((folder) => normalizeFolder(folder || ""))
          .filter(Boolean),
      ),
    );
  }, [folders, localFolders, value]);

  const selectedFolder = normalizeFolder(value) || "General";

  function createFolder() {
    const folder = normalizeFolder(newFolder);
    if (!folder) return;

    setLocalFolders((current) => Array.from(new Set([...current, folder])));
    onChange(folder);
    setNewFolder("");
    setAdding(false);
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <label className="label mb-0" htmlFor={`${id}-folder`}>Folder</label>
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="text-[13px] text-fg-3 transition-colors hover:text-fg"
          >
            New folder
          </button>
        )}
      </div>
      <select
        id={`${id}-folder`}
        value={selectedFolder}
        onChange={(event) => onChange(event.target.value)}
        className="field"
      >
        {options.map((folder) => (
          <option key={folder} value={folder}>
            {folder}
          </option>
        ))}
      </select>

      {adding && (
        <div className="mt-2 flex gap-2">
          <input
            autoFocus
            value={newFolder}
            aria-label="New folder name"
            onChange={(event) => setNewFolder(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                createFolder();
              }
              if (event.key === "Escape") {
                event.preventDefault();
                setAdding(false);
                setNewFolder("");
              }
            }}
            placeholder="Folder name"
            className="field field-sm min-w-0 flex-1"
          />
          <button
            type="button"
            onClick={createFolder}
            disabled={!normalizeFolder(newFolder)}
            className="btn btn-secondary btn-sm"
          >
            Add
          </button>
        </div>
      )}
    </div>
  );
}
