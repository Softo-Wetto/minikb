"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { parseWorkspaceRecordRoute, type WorkspaceRecordRoute } from "@/lib/client-workspace";
import { getClientRecords } from "@/lib/pocketbase/client";
import type { RawPocketBaseRecord } from "@/types/database";

export type ClientCompany = RawPocketBaseRecord & {
  name: string;
  website?: string | null;
};

export type ClientCounts = {
  articles: number;
  assets: number;
};

export type ClientContext = {
  /** The client whose workspace the current route belongs to, if any. */
  clientId: string | null;
  /** Loaded details for `clientId`; null while loading or when unavailable. */
  company: ClientCompany | null;
  /** Article and asset totals for `clientId`; null until loaded. */
  counts: ClientCounts | null;
};

function escapedRecordFilter(field: string, value: string) {
  return `${field} = "${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/**
 * Resolves which client workspace the current route belongs to.
 *
 * Company routes and seeded creation routes carry the id directly; article and
 * asset records are looked up once to read their `company_id`. Every value is
 * keyed by the route it was loaded for, so a previous record's client is never
 * shown while the next one loads.
 */
export function useClientContext(): ClientContext {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [resolvedRecord, setResolvedRecord] = useState<{
    record: WorkspaceRecordRoute;
    companyId: string | null;
  } | null>(null);
  const [loadedClient, setLoadedClient] = useState<{
    clientId: string;
    company: ClientCompany | null;
    counts: ClientCounts;
  } | null>(null);

  const routeRecord = useMemo(() => parseWorkspaceRecordRoute(pathname), [pathname]);
  const routeCompanyId = routeRecord?.collection === "companies"
    ? routeRecord.id
    : pathname === "/articles/new" || pathname === "/assets/new"
      ? searchParams.get("companyId")
      : null;
  const resolvedCompanyId = routeRecord && resolvedRecord &&
    resolvedRecord.record.collection === routeRecord.collection &&
    resolvedRecord.record.id === routeRecord.id
      ? resolvedRecord.companyId
      : null;
  const clientId = routeCompanyId || resolvedCompanyId;

  useEffect(() => {
    let cancelled = false;

    async function resolveRecordClient() {
      if (routeCompanyId || !routeRecord) {
        setResolvedRecord(null);
        return;
      }

      try {
        const response = await getClientRecords<RawPocketBaseRecord & { company_id?: string | null }>(
          routeRecord.collection,
          new URLSearchParams({
            page: "1",
            perPage: "1",
            fields: "id,company_id",
            filter: escapedRecordFilter("id", routeRecord.id),
          }),
        );

        if (!cancelled) {
          setResolvedRecord({ record: routeRecord, companyId: response.items[0]?.company_id || null });
        }
      } catch {
        if (!cancelled) setResolvedRecord({ record: routeRecord, companyId: null });
      }
    }

    void resolveRecordClient();

    return () => {
      cancelled = true;
    };
  }, [routeRecord, routeCompanyId]);

  useEffect(() => {
    let cancelled = false;

    async function loadClient() {
      if (!clientId) {
        setLoadedClient(null);
        return;
      }

      const linkedFilter = escapedRecordFilter("company_id", clientId);
      const [companyResult, articleResult, assetResult] = await Promise.allSettled([
        getClientRecords<ClientCompany>(
          "companies",
          new URLSearchParams({
            page: "1",
            perPage: "1",
            fields: "id,name,website",
            filter: escapedRecordFilter("id", clientId),
          }),
        ),
        getClientRecords<RawPocketBaseRecord>(
          "articles",
          new URLSearchParams({ page: "1", perPage: "1", fields: "id", filter: linkedFilter }),
        ),
        getClientRecords<RawPocketBaseRecord>(
          "assets",
          new URLSearchParams({ page: "1", perPage: "1", fields: "id", filter: linkedFilter }),
        ),
      ]);

      if (cancelled) return;

      setLoadedClient({
        clientId,
        company: companyResult.status === "fulfilled" ? companyResult.value.items[0] ?? null : null,
        counts: {
          articles: articleResult.status === "fulfilled" ? articleResult.value.totalItems : 0,
          assets: assetResult.status === "fulfilled" ? assetResult.value.totalItems : 0,
        },
      });
    }

    void loadClient();

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  const current = loadedClient?.clientId === clientId ? loadedClient : null;

  return {
    clientId,
    company: current?.company ?? null,
    counts: current?.counts ?? null,
  };
}
