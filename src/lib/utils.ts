export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function formatDate(dateString?: string | null): string {
  if (!dateString) return "Unknown date";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "Invalid date";

  return date.toLocaleDateString("en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(dateString?: string | null): string {
  if (!dateString) return "Unknown date";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "Invalid date";

  return date.toLocaleString("en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
/**
 * Short, human date for lists: "Today", "Yesterday", "3 days ago",
 * "23 Aug" this year, "23 Aug 2025" otherwise.
 */
export function formatRelativeDate(dateString?: string | null, now = new Date()): string {
  if (!dateString) return "";

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";

  const startOfDay = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);

  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days > 1 && days < 7) return `${days} days ago`;

  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

/** Reads after a verb: "today", "yesterday", "3 days ago" or "on 23 Aug". */
export function relativeDatePhrase(dateString?: string | null, now = new Date()): string {
  const relative = formatRelativeDate(dateString, now);
  if (!relative) return "";
  if (relative === "Today" || relative === "Yesterday") return relative.toLowerCase();
  if (relative.endsWith("ago")) return relative;
  return `on ${relative}`;
}

const ASSET_TYPE_LABELS: Record<string, string> = {
  domain: "Domain",
  server: "Server",
  firewall: "Firewall",
  m365_tenant: "Microsoft 365 tenant",
  wifi: "Wi-Fi",
  printer: "Printer",
  workstation: "Workstation",
  other: "Other",
};

export function assetTypeLabel(value?: string | null): string {
  if (!value) return "Asset";
  return ASSET_TYPE_LABELS[value] ?? humanizeLabel(value, "Asset");
}

/** "server_room" -> "Server Room" */
export function humanizeLabel(value?: string | null, fallback = "Other"): string {
  const text = (value || "").trim();
  if (!text) return fallback;
  return text.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function formatFileSize(bytes?: number | null): string | null {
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
