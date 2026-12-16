import Link from "@/components/app-link";
import { Plus, Search, Server, X } from "lucide-react";
import FilterForm from "@/components/filter-form";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { settleConcurrent } from "@/lib/concurrent-loaders";
import { getRecords } from "@/lib/pocketbase/server";
import { loadWithUser, requireUser } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { assetTypeLabel, formatRelativeDate } from "@/lib/utils";
import type { Asset, Company } from "@/types/database";

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; companyId?: string }>;
}) {
  const { q = "", type = "", companyId = "" } = await searchParams;

  const [profile, [assetResult, companyResult]] = await loadWithUser(requireUser, () => settleConcurrent([
    () => getRecords<Asset>("assets", {
      fields: "id,name,asset_type,description,company_id,updated_at,created_at",
      sort: "-updated_at",
    }),
    () => getRecords<Company>("companies", {
      fields: "id,name",
      sort: "name",
    }),
  ]));

  const assets = assetResult.status === "fulfilled" ? assetResult.value.items : [];
  const companies = companyResult.status === "fulfilled"
    ? companyResult.value.items.map((company) => ({ id: company.id, name: company.name }))
    : [];
  const companyById = new Map(companies.map((company) => [company.id, company.name]));
  const types = Array.from(new Set(assets.map((asset) => asset.asset_type).filter(Boolean)));
  const query = q.trim().toLowerCase();
  const filteredAssets = assets.filter((asset) => {
    const companyName = asset.company_id ? companyById.get(asset.company_id) || "" : "";
    const matchesQuery = !query
      || asset.name.toLowerCase().includes(query)
      || (asset.description || "").toLowerCase().includes(query)
      || companyName.toLowerCase().includes(query);
    const matchesType = !type || asset.asset_type === type;
    const matchesCompany = !companyId
      || (companyId === "unassigned" ? !asset.company_id : asset.company_id === companyId);

    return matchesQuery && matchesType && matchesCompany;
  });
  const hasFilters = Boolean(query || type || companyId);
  const editor = canEdit(profile.role);
  const now = new Date();

  return (
    <div className="page">
      <PageHeader
        title="Assets"
        description={
          hasFilters
            ? `${filteredAssets.length} of ${assets.length} assets`
            : `${assets.length} asset${assets.length === 1 ? "" : "s"}`
        }
        actions={
          editor ? (
            <Link href="/assets/new" className="btn btn-primary">
              <Plus />
              New asset
            </Link>
          ) : undefined
        }
      />

      <FilterForm action="/assets" className="mb-4 flex flex-wrap items-center gap-2">
        <label className="field-icon min-w-[14rem] flex-[1_1_16rem]">
          <Search className="filter-search-icon" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search names, notes and clients"
            aria-label="Search assets"
            className="field"
          />
        </label>

        <select
          name="type"
          aria-label="Type"
          defaultValue={type}
          className="field w-auto min-w-[9rem] flex-1 sm:flex-none"
        >
          <option value="">Any type</option>
          {types.map((assetType) => (
            <option key={assetType} value={assetType}>
              {assetTypeLabel(assetType)}
            </option>
          ))}
        </select>

        <select
          name="companyId"
          aria-label="Client"
          defaultValue={companyId}
          className="field w-auto min-w-[10rem] flex-1 sm:flex-none"
        >
          <option value="">All clients</option>
          <option value="unassigned">No client</option>
          {companies.length > 0 && (
            <optgroup label="Client">
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>

        {hasFilters && (
          <Link href="/assets" className="btn btn-ghost">
            <X />
            Clear
          </Link>
        )}
      </FilterForm>

      {assetResult.status === "rejected" && (
        <Notice tone="error" className="mb-4">Assets could not be loaded. Try again in a moment.</Notice>
      )}

      {filteredAssets.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={Server}
            title={hasFilters ? "No assets match these filters" : "No assets yet"}
            description={
              hasFilters
                ? "Try a different search, type or client."
                : "Record domains, servers, tenants and devices here."
            }
            action={
              hasFilters ? (
                <Link href="/assets" className="btn btn-secondary">Clear filters</Link>
              ) : editor ? (
                <Link href="/assets/new" className="btn btn-primary">New asset</Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col" className="hidden md:table-cell">Type</th>
                  <th scope="col" className="hidden sm:table-cell">Client</th>
                  <th scope="col" className="w-32 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="stagger">
                {filteredAssets.map((asset) => {
                  const clientName = asset.company_id ? companyById.get(asset.company_id) || "Client" : null;

                  return (
                    <tr key={asset.id} className="group">
                      <td className="max-w-0 w-full">
                        <Link
                          href={`/assets/${asset.id}`}
                          className="stretched-link block truncate font-medium text-fg group-hover:text-white"
                        >
                          {asset.name}
                        </Link>
                        <p className="truncate text-sm text-fg-3">
                          <span className="md:hidden">{assetTypeLabel(asset.asset_type)}</span>
                          <span className="md:hidden">{asset.description ? " · " : ""}</span>
                          {asset.description}
                        </p>
                      </td>
                      <td className="hidden whitespace-nowrap text-fg-2 md:table-cell">
                        {assetTypeLabel(asset.asset_type)}
                      </td>
                      <td className="hidden max-w-[14rem] truncate whitespace-nowrap sm:table-cell">
                        {clientName ? (
                          <span className="text-sky-300/90">{clientName}</span>
                        ) : (
                          <span className="text-fg-3">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap text-right text-sm text-fg-3">
                        {formatRelativeDate(asset.updated_at || asset.created_at, now)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
