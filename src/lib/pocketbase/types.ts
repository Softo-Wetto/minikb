export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AppRole = "admin" | "editor" | "viewer";

export type AssetType =
  | "domain"
  | "server"
  | "firewall"
  | "m365_tenant"
  | "wifi"
  | "printer"
  | "workstation"
  | "other";

export type PocketBaseRecord = {
  id: string;
  created?: string;
  updated?: string;
  created_at: string;
  updated_at: string;
};

export type RawPocketBaseRecord = Record<string, unknown> & {
  id: string;
  created?: string;
  updated?: string;
  created_at?: string;
  updated_at?: string;
};

export type UserProfile = PocketBaseRecord & {
  email: string | null;
  username: string | null;
  full_name: string | null;
  role: AppRole;
};

export type Company = PocketBaseRecord & {
  name: string;
  slug?: string | null;
  description: string | null;
  website?: string | null;
  created_by?: string | null;
};

export type Article = PocketBaseRecord & {
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  company_id: string | null;
  category: string | null;
  tags: string[];
  is_pinned: boolean;
  is_internal: boolean;
  is_draft?: boolean | null;
  created_by: string | null;
};

export type ArticleRevision = PocketBaseRecord & {
  article_id: string;
  revision_number: number;
  title: string;
  summary: string | null;
  content: string;
  company_id: string | null;
  category: string | null;
  tags: string[] | null;
  is_pinned: boolean;
  is_internal: boolean;
  is_draft: boolean;
  save_mode: "publish" | "draft";
  created_by: string | null;
};

export type ArticleTemplate = PocketBaseRecord & {
  name: string;
  description: string | null;
  title: string;
  summary: string | null;
  content: string;
  company_id: string | null;
  category: string | null;
  tags: string[] | null;
  is_pinned: boolean;
  is_internal: boolean;
  created_by: string | null;
};
export type WorkItemKind = "task" | "note" | "idea";
export type WorkItemStatus = "open" | "done";

export type WorkItem = PocketBaseRecord & {
  kind: WorkItemKind;
  status: WorkItemStatus;
  title: string;
  note: string | null;
  due_at: string | null;
  article_id: string | null;
  company_id: string | null;
  created_by: string | null;
};

export type ArticleFolder = PocketBaseRecord & {
  name: string;
  sort_order: number | null;
  created_by?: string | null;
};

export type AppSetting = PocketBaseRecord & {
  key: string;
  value?: Json;
  description?: string | null;
  updated_by?: string | null;
};

export type ActivityLog = PocketBaseRecord & {
  action: string;
  target_collection?: string | null;
  record_id?: string | null;
  record_label?: string | null;
  detail?: string | null;
  actor?: string | null;
  setting_id?: string | null;
};

export type Asset = PocketBaseRecord & {
  company_id: string | null;
  name: string;
  asset_type: AssetType;
  description: string | null;
  metadata?: Json;
  created_by: string | null;
};

export type Attachment = PocketBaseRecord & {
  article_id: string | null;
  asset_id?: string | null;
  file?: string | null;
  file_name: string;
  file_path?: string | null;
  file_size: number | null;
  mime_type: string | null;
  uploaded_by: string | null;
};

export type PocketBaseAuth = {
  token: string;
  user: UserProfile;
};

export type PocketBaseList<T> = {
  page: number;
  perPage: number;
  totalItems: number;
  totalPages: number;
  items: T[];
};

export type PocketBaseError = Error & {
  status?: number;
  /** PocketBase's own message, without the field details appended to `message`. */
  summary?: string;
  /** Per-field validation errors, e.g. { title: { code, message } }. */
  data?: Record<string, { code?: string; message?: string }>;
};
