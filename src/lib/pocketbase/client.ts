"use client";

import {
  clearBrowserAuth,
  getBrowserAuth,
  saveBrowserAuth,
} from "@/lib/pocketbase/auth-cookie";
import {
  normalizeRecord,
  normalizeUser,
  pbRequest as basePbRequest,
} from "@/lib/pocketbase/shared";
import { buildAttachmentFileFormData } from "@/lib/attachment-files";
import type {
  Attachment,
  PocketBaseAuth,
  PocketBaseList,
  RawPocketBaseRecord,
  UserProfile,
} from "@/lib/pocketbase/types";

async function pbRequest<T>(
  path: string,
  options: Parameters<typeof basePbRequest<T>>[1] = {}
) {
  try {
    return await basePbRequest<T>(path, options);
  } catch (error) {
    const status = error instanceof Error && "status" in error
      ? (error as { status?: number }).status
      : undefined;

    if (status === 401 || status === 403) {
      clearBrowserAuth();
    }

    throw error;
  }
}

export async function signInWithPassword(email: string, password: string) {
  const response = await pbRequest<{ token: string; record: RawPocketBaseRecord }>(
    "/api/collections/users/auth-with-password",
    {
      method: "POST",
      body: JSON.stringify({ identity: email, password }),
    }
  );

  const auth: PocketBaseAuth = {
    token: response.token,
    user: normalizeUser(response.record),
  };

  saveBrowserAuth(auth);
  return auth;
}

export function signOut() {
  clearBrowserAuth();
}

export function getCurrentAuth() {
  return getBrowserAuth();
}

export async function updateCurrentUser(data: {
  username?: string | null;
  full_name?: string | null;
  email?: string | null;
}) {
  const auth = getBrowserAuth();
  if (!auth) throw new Error("Not logged in");

  const record = await pbRequest<RawPocketBaseRecord>(
    `/api/collections/users/records/${auth.user.id}`,
    {
      method: "PATCH",
      token: auth.token,
      body: JSON.stringify(data),
    }
  );

  const nextAuth: PocketBaseAuth = {
    token: auth.token,
    user: normalizeUser(record),
  };

  saveBrowserAuth(nextAuth);
  return nextAuth.user;
}

export async function changeCurrentUserPassword({
  oldPassword,
  password,
  passwordConfirm,
}: {
  oldPassword: string;
  password: string;
  passwordConfirm: string;
}) {
  const auth = getBrowserAuth();
  if (!auth) throw new Error("Not logged in");

  await pbRequest<UserProfile>(`/api/collections/users/records/${auth.user.id}`, {
    method: "PATCH",
    token: auth.token,
    body: JSON.stringify({
      oldPassword,
      password,
      passwordConfirm,
    }),
  });
}

export async function createRecord<T extends RawPocketBaseRecord>(
  collection: string,
  data: Record<string, unknown>
) {
  const auth = getBrowserAuth();
  const record = await pbRequest<T>(`/api/collections/${collection}/records`, {
    method: "POST",
    token: auth?.token,
    body: JSON.stringify(data),
  });

  return normalizeRecord(record);
}

export async function updateRecord<T extends RawPocketBaseRecord>(
  collection: string,
  id: string,
  data: Record<string, unknown>
) {
  const auth = getBrowserAuth();
  const record = await pbRequest<T>(`/api/collections/${collection}/records/${id}`, {
    method: "PATCH",
    token: auth?.token,
    body: JSON.stringify(data),
  });

  return normalizeRecord(record);
}

export async function deleteRecord(collection: string, id: string) {
  const auth = getBrowserAuth();
  await pbRequest<void>(`/api/collections/${collection}/records/${id}`, {
    method: "DELETE",
    token: auth?.token,
  });
}

export async function createAttachment({
  articleId,
  assetId,
  file,
  path,
}: {
  articleId?: string;
  assetId?: string;
  file: File;
  /** Where the file sits in an uploaded folder, e.g. "Configs/office/fw.conf". */
  path?: string;
}) {
  const auth = getBrowserAuth();
  if (!auth) {
    throw new Error("Not logged in");
  }

  const formData = buildAttachmentFileFormData(file, path);
  if (articleId) formData.append("article_id", articleId);
  if (assetId) formData.append("asset_id", assetId);
  formData.append("uploaded_by", auth.user.id);

  const record = await pbRequest<RawPocketBaseRecord>(
    "/api/collections/attachments/records",
    {
      method: "POST",
      token: auth.token,
      body: formData,
    }
  );

  return normalizeRecord(record);
}

export async function replaceAttachment({
  attachmentId,
  file,
  path,
}: {
  attachmentId: string;
  file: File;
  path?: string;
}) {
  const auth = getBrowserAuth();
  if (!auth) {
    throw new Error("Not logged in");
  }

  const record = await pbRequest<RawPocketBaseRecord>(
    `/api/collections/attachments/records/${attachmentId}`,
    {
      method: "PATCH",
      token: auth.token,
      body: buildAttachmentFileFormData(file, path),
    },
  );

  return normalizeRecord(record) as unknown as Attachment;
}

export async function getClientRecords<T extends RawPocketBaseRecord>(
  collection: string,
  params: URLSearchParams
) {
  // Answered by /api/records rather than PocketBase directly: going straight to
  // the other server costs a second round trip for the browser's CORS check.
  const data = await pbRequest<PocketBaseList<T>>(
    `/api/records/${collection}?${params.toString()}`,
    { baseUrl: "" },
  );

  return { ...data, items: data.items.map((item) => normalizeRecord(item)) };
}
