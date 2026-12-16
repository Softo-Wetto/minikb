import { cookies } from "next/headers";
import { cache } from "react";
import { parseAuthCookie } from "@/lib/pocketbase/auth-cookie";
import {
  escapeFilterValue,
  listRecords,
  normalizeRecord,
  normalizeUser,
  pbRequest,
} from "@/lib/pocketbase/shared";
import type { PocketBaseAuth, PocketBaseError } from "@/lib/pocketbase/types";
import type { RawPocketBaseRecord } from "@/lib/pocketbase/types";

export const getServerAuth = cache(async (): Promise<PocketBaseAuth | null> => {
  const cookieStore = await cookies();
  const auth = parseAuthCookie(cookieStore.get("minikb_pb_auth")?.value);
  return auth?.token && auth.user?.id ? auth : null;
});

export const getServerUser = cache(async () => {
  const auth = await getServerAuth();
  if (!auth) return null;

  for (let attempt = 1; ; attempt += 1) {
    try {
      const user = await pbRequest<RawPocketBaseRecord>(
        `/api/collections/users/records/${auth.user.id}`,
        { token: auth.token }
      );

      return normalizeUser(user);
    } catch (error) {
      // PocketBase turned the session down: signed out. Anything else is a
      // connection problem, which must not throw people out to the sign-in page.
      const status = (error as PocketBaseError).status;
      if (status && status < 500 && status !== 429) return null;
      if (attempt === 2) throw error;
    }
  }
});

export async function getRecords<T extends RawPocketBaseRecord>(
  collection: string,
  options: {
    sort?: string;
    filter?: string;
    fields?: string;
    perPage?: number;
    page?: number;
  } = {}
) {
  const auth = await getServerAuth();
  const params = new URLSearchParams({
    page: String(options.page ?? 1),
    perPage: String(options.perPage ?? 200),
  });

  if (options.sort) params.set("sort", options.sort);
  if (options.filter) params.set("filter", options.filter);
  if (options.fields) params.set("fields", options.fields);

  return listRecords<T>(collection, params, auth?.token);
}

export async function getRecord<T extends RawPocketBaseRecord>(
  collection: string,
  id: string
) {
  const auth = await getServerAuth();
  const record = await pbRequest<T>(`/api/collections/${collection}/records/${id}`, {
    token: auth?.token,
  });

  return normalizeRecord(record);
}

/** Like getRecord, but null when it doesn't exist. Connection problems still throw. */
export async function findRecord<T extends RawPocketBaseRecord>(
  collection: string,
  id: string
) {
  try {
    return await getRecord<T>(collection, id);
  } catch (error) {
    const status = (error as PocketBaseError).status;
    if (status && status < 500 && status !== 429) return null;
    throw error;
  }
}

export function equalsFilter(field: string, value: string) {
  return `${field} = "${escapeFilterValue(value)}"`;
}

export function notEqualsFilter(field: string, value: string) {
  return `${field} != "${escapeFilterValue(value)}"`;
}

export function searchFilter(fields: string[], value: string) {
  const escaped = escapeFilterValue(value);
  return fields.map((field) => `${field} ~ "${escaped}"`).join(" || ");
}
