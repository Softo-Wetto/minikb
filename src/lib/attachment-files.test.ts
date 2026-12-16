import assert from "node:assert/strict";
import test from "node:test";

import {
  attachmentFolder,
  buildAttachmentFileFormData,
  filesInFolder,
  groupByFolder,
  isClutter,
  mergeReplacedAttachment,
  pendingFromDrop,
  pendingFromInput,
} from "./attachment-files.ts";

test("builds complete replacement metadata from the selected file", () => {
  const file = new File(["replacement content"], "updated-runbook.pdf", {
    type: "application/pdf",
  });

  const formData = buildAttachmentFileFormData(file);

  assert.equal(formData.get("file"), file);
  assert.equal(formData.get("file_name"), "updated-runbook.pdf");
  assert.equal(formData.get("file_path"), "updated-runbook.pdf");
  assert.equal(formData.get("file_size"), "19");
  assert.equal(formData.get("mime_type"), "application/pdf");
});

test("keeps a replaced attachment in its existing list position", () => {
  const current = [
    { id: "first", file_name: "network-map.pdf" },
    { id: "target", file_name: "old-runbook.pdf" },
    { id: "last", file_name: "rack-photo.png" },
  ];
  const replacement = { id: "target", file_name: "new-runbook.pdf" };

  const next = mergeReplacedAttachment(current, replacement);

  assert.deepEqual(next, [current[0], replacement, current[2]]);
  assert.notEqual(next, current);
});

test("keeps a file's place in its folder when it uploads", () => {
  const formData = buildAttachmentFileFormData(new File(["x"], "fw.conf"), "Configs/office/fw.conf");

  assert.equal(formData.get("file_name"), "fw.conf");
  assert.equal(formData.get("file_path"), "Configs/office/fw.conf");
});

test("leaves out the clutter operating systems put in folders", () => {
  for (const path of ["Docs/.DS_Store", "Docs/Thumbs.db", "Docs/desktop.ini", "Docs/~$plan.docx", "__MACOSX/Docs/a.txt", "site/.git/config"]) {
    assert.equal(isClutter(path), true, path);
  }
  for (const path of ["plan.docx", "Docs/.env.example", "Docs/thumbs.txt"]) {
    assert.equal(isClutter(path), false, path);
  }
});

test("reads folder positions from a folder picker", () => {
  const inFolder = new File(["x"], "a.txt");
  Object.defineProperty(inFolder, "webkitRelativePath", { value: "Docs/a.txt" });

  assert.deepEqual(
    pendingFromInput([inFolder, new File(["x"], "loose.txt"), new File(["x"], "Thumbs.db")]).map((item) => item.path),
    ["Docs/a.txt", "loose.txt"],
  );
});

/** A stand-in for the browser's dropped folders, which arrive in batches. */
function fakeFolder(name: string, children: object[], batchSize = 2) {
  return {
    name, isFile: false, isDirectory: true,
    createReader() {
      let position = 0;
      return {
        readEntries(resolve: (entries: object[]) => void) {
          resolve(children.slice(position, position + batchSize));
          position += batchSize;
        },
      };
    },
  };
}

function fakeFile(name: string) {
  return { name, isFile: true, isDirectory: false, file: (resolve: (file: File) => void) => resolve(new File(["x"], name)) };
}

function fakeDrop(entries: object[]) {
  return {
    files: [],
    items: entries.map((entry) => ({ kind: "file", webkitGetAsEntry: () => entry })),
  } as unknown as Pick<DataTransfer, "items" | "files">;
}

test("finds every file in a dropped folder, however many batches it takes", async () => {
  const pending = await pendingFromDrop(fakeDrop([
    fakeFolder("Configs", [
      fakeFile("1.txt"), fakeFile("2.txt"), fakeFile("3.txt"), fakeFile(".DS_Store"),
      fakeFolder("office", [fakeFile("fw.conf")]),
      fakeFolder("node_modules", [fakeFile("junk.js")]),
    ]),
    fakeFile("loose.pdf"),
  ]));

  assert.deepEqual(pending.map((item) => item.path), [
    "Configs/1.txt", "Configs/2.txt", "Configs/3.txt", "Configs/office/fw.conf", "loose.pdf",
  ]);
});

const stored = [
  { id: "1", file_name: "notes.txt", file_path: "notes.txt", file_size: 10 },
  { id: "2", file_name: "b10.conf", file_path: "Configs/b10.conf", file_size: 20 },
  { id: "3", file_name: "b9.conf", file_path: "Configs/b9.conf", file_size: 30 },
  { id: "4", file_name: "fw.conf", file_path: "Configs/office/fw.conf", file_size: 40 },
  { id: "5", file_name: "old.pdf", file_path: "storage/8f2c/d41d8c.pdf", file_size: 50 },
  { id: "6", file_name: "plain.pdf", file_path: null, file_size: null },
];

test("arranges files into the folders they were uploaded in", () => {
  const root = groupByFolder(stored);

  // Files on their own, and older ones with a storage path, stay at the top level.
  assert.deepEqual(root.files.map((file) => file.id), ["1", "5", "6"]);
  assert.equal(root.count, 6);

  const [configs] = root.folders;
  assert.equal(configs.name, "Configs");
  assert.equal(configs.count, 3);
  assert.equal(configs.bytes, 90);
  assert.deepEqual(configs.files.map((file) => file.file_name), ["b9.conf", "b10.conf"]);
  assert.equal(configs.folders[0].path, "Configs/office");
});

test("deleting a folder covers the folders inside it and nothing beside it", () => {
  const items = [...stored, { id: "7", file_name: "x.txt", file_path: "Configs-old/x.txt", file_size: 1 }];
  assert.deepEqual(filesInFolder(items, "Configs").map((file) => file.id), ["2", "3", "4"]);
  assert.equal(attachmentFolder(items[3]), "Configs/office");
});
