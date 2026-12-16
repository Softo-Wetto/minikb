import type { PocketBaseError } from "@/lib/pocketbase/types";

const NETWORK_PATTERN = /failed to fetch|networkerror|load failed|network request failed/i;

function fieldLabel(field: string) {
  const words = field.replace(/_id$/, "").replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Turns anything thrown by a save, upload or delete into one short sentence a
 * person can act on, instead of PocketBase's raw message and JSON field dump.
 */
export function describeError(error: unknown, fallback = "Something went wrong. Try again.") {
  if (!(error instanceof Error)) return fallback;

  const { status, summary, data } = error as PocketBaseError;

  if (error.name === "TypeError" && NETWORK_PATTERN.test(error.message)) {
    return "Couldn't reach the server. Check your connection and try again.";
  }
  if (error.name === "TimeoutError") return "The server took too long to answer. Try again.";
  if (error.message === "Not logged in" || status === 401) {
    return "Your session has expired. Sign in again to continue.";
  }
  if (status === 403) return "You don't have permission to do that.";
  if (status === 404) return "That item no longer exists. It may have been deleted.";
  if (status === 429) return "Too many requests at once. Wait a few seconds and try again.";
  if (status === 413) return "That file is too large to upload.";
  if (status !== undefined && status >= 500) return "The server had a problem. Try again in a moment.";

  if (data) {
    const [field, detail] = Object.entries(data)[0];
    if (detail?.message) return `${fieldLabel(field)}: ${detail.message.replace(/\.?$/, ".")}`;
  }

  const firstLine = (summary || error.message).split("\n")[0].trim();
  if (!firstLine || /^PocketBase request failed/.test(firstLine)) return fallback;
  return firstLine;
}
