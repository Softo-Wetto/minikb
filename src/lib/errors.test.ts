import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { describeError } from "./errors.ts";

function pocketBaseError(status: number, summary: string, data?: Record<string, { code?: string; message?: string }>) {
  return Object.assign(new Error(`${summary}\n${data ? JSON.stringify(data) : ""}`), { status, summary, data });
}

test("explains lost connections, expired sessions and missing permissions in plain words", () => {
  assert.match(describeError(new TypeError("Failed to fetch")), /Couldn't reach the server/);
  assert.match(describeError(new Error("Not logged in")), /session has expired/);
  assert.match(describeError(pocketBaseError(401, "The request requires valid record authorization token.")), /session has expired/);
  assert.match(describeError(pocketBaseError(403, "Only admins can perform this action.")), /permission/);
  assert.match(describeError(pocketBaseError(404, "The requested resource wasn't found.")), /no longer exists/);
  assert.match(describeError(pocketBaseError(413, "Request entity too large")), /too large/);
  assert.match(describeError(pocketBaseError(502, "Bad gateway")), /server had a problem/);
});

test("turns PocketBase field errors into one readable sentence instead of a JSON dump", () => {
  const message = describeError(
    pocketBaseError(400, "Failed to create record.", { company_id: { code: "validation_missing_rel_records", message: "Missing related records" } }),
  );
  assert.equal(message, "Company: Missing related records.");
  assert.doesNotMatch(message, /[{}"]/);
});

test("keeps the first line of other messages and falls back when there is nothing useful", () => {
  assert.equal(describeError(pocketBaseError(400, "Failed to authenticate.")), "Failed to authenticate.");
  assert.equal(describeError(new Error("PocketBase request failed (400)"), "Couldn't save."), "Couldn't save.");
  assert.equal(describeError("boom", "Couldn't save."), "Couldn't save.");
});

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry) ? [path] : [];
  });
}

test("never uses the browser's alert, confirm or prompt pop-ups", () => {
  const sourceRoot = fileURLToPath(new URL("..", import.meta.url));
  for (const file of sourceFiles(sourceRoot)) {
    // The feedback host falls back to the browser only if it isn't mounted.
    if (file.endsWith("feedback.tsx")) continue;
    const text = readFileSync(file, "utf8");
    assert.doesNotMatch(text, /(?:window\.|[^.\w])(?:alert|confirm|prompt)\(/, file);
  }
});
