import Link from "@/components/app-link";
import { Building2, Plus, Search, X } from "lucide-react";
import CompanyAvatar from "@/components/company-avatar";
import FilterForm from "@/components/filter-form";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { settleConcurrent } from "@/lib/concurrent-loaders";
import { getCompanyWebsiteHostname } from "@/lib/company-branding";
import { getRecords } from "@/lib/pocketbase/server";
import { loadWithUser, requireUser } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { formatRelativeDate } from "@/lib/utils";
import type { Company, RawPocketBaseRecord } from "@/types/database";

type CompanyLinkRecord = RawPocketBaseRecord & {
  company_id?: string | null;
};

const STATUS_LABELS: Record<string, string> = {
  "needs-docs": "Without articles",
  "needs-assets": "Without assets",
  "missing-website": "Without website",
};

function countByCompany(items: CompanyLinkRecord[]) {
  const counts = new Map<string, number>();
  for (const item of items) {
    if (item.company_id) counts.set(item.company_id, (counts.get(item.company_id) || 0) + 1);
  }
  return counts;
}

export default async function CompaniesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; sort?: string }>;
}) {
  const { q = "", status = "", sort = "name" } = await searchParams;

  const [profile, [companyResult, articleResult, assetResult]] = await loadWithUser(requireUser, () => settleConcurrent([
    () => getRecords<Company>("companies", {
      fields: "id,name,website,description,updated_at,created_at",
      sort: sort === "recent" ? "-updated_at" : "name",
    }),
    () => getRecords<CompanyLinkRecord>("articles", {
      fields: "id,company_id",
      filter: 'company_id != ""',
      perPage: 500,
    }),
    () => getRecords<CompanyLinkRecord>("assets", {
      fields: "id,company_id",
      filter: 'company_id != ""',
      perPage: 500,
    }),
  ]));

  const companies = companyResult.status === "fulfilled" ? companyResult.value.items : [];
  const articleCounts = articleResult.status === "fulfilled"
    ? countByCompany(articleResult.value.items)
    : new Map<string, number>();
  const assetCounts = assetResult.status === "fulfilled"
    ? countByCompany(assetResult.value.items)
    : new Map<string, number>();

  const query = q.trim().toLowerCase();
  const filteredCompanies = companies.filter((company) => {
    const articleCount = articleCounts.get(company.id) || 0;
    const assetCount = assetCounts.get(company.id) || 0;
    const matchesQuery = !query || (
      company.name.toLowerCase().includes(query) ||
      (company.website || "").toLowerCase().includes(query) ||
      (company.description || "").toLowerCase().includes(query)
    );
    const matchesStatus =
      !status ||
      (status === "needs-docs" && articleCount === 0) ||
      (status === "needs-assets" && assetCount === 0) ||
      (status === "missing-website" && !company.website);

    return matchesQuery && matchesStatus;
  });

  const statusCounts: Record<string, number> = {
    "needs-docs": companies.filter((company) => !articleCounts.get(company.id)).length,
    "needs-assets": companies.filter((company) => !assetCounts.get(company.id)).length,
    "missing-website": companies.filter((company) => !company.website).length,
  };
  const hasFilters = Boolean(query || status);
  const editor = canEdit(profile.role);
  const now = new Date();

  return (
    <div className="page">
      <PageHeader
        title="Clients"
        description={
          hasFilters
            ? `${filteredCompanies.length} of ${companies.length} clients`
            : `${companies.length} client${companies.length === 1 ? "" : "s"}`
        }
        actions={
          editor ? (
            <Link href="/companies/new" className="btn btn-primary">
              <Plus />
              New client
            </Link>
          ) : undefined
        }
      />

      <FilterForm action="/companies" className="mb-4 flex flex-wrap items-center gap-2">
        <label className="field-icon min-w-[14rem] flex-[1_1_16rem]">
          <Search className="filter-search-icon" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search names, websites and notes"
            aria-label="Search clients"
            className="field"
          />
        </label>

        <select
          name="status"
          aria-label="Show"
          defaultValue={status}
          className="field w-auto min-w-[10rem] flex-1 sm:flex-none"
        >
          <option value="">All clients</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{`${label} (${statusCounts[value] ?? 0})`}</option>
          ))}
        </select>

        <select
          name="sort"
          aria-label="Sort"
          defaultValue={sort === "recent" ? "recent" : ""}
          className="field w-auto min-w-[10rem] flex-1 sm:flex-none"
        >
          <option value="">Name A–Z</option>
          <option value="recent">Recently updated</option>
        </select>

        {hasFilters && (
          <Link href={sort === "recent" ? "/companies?sort=recent" : "/companies"} className="btn btn-ghost">
            <X />
            Clear
          </Link>
        )}
      </FilterForm>

      {companyResult.status === "rejected" && (
        <Notice tone="error" className="mb-4">Clients could not be loaded. Try again in a moment.</Notice>
      )}

      {filteredCompanies.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={Building2}
            title={hasFilters ? "No clients match these filters" : "No clients yet"}
            description={
              hasFilters
                ? "Try a different search or filter."
                : "Add a client to keep their articles and assets together."
            }
            action={
              hasFilters ? (
                <Link href="/companies" className="btn btn-secondary">Clear filters</Link>
              ) : editor ? (
                <Link href="/companies/new" className="btn btn-primary">New client</Link>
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
                  <th scope="col">Client</th>
                  <th scope="col" className="w-24 text-right">Articles</th>
                  <th scope="col" className="hidden w-24 text-right sm:table-cell">Assets</th>
                  <th scope="col" className="hidden w-32 text-right md:table-cell">Updated</th>
                </tr>
              </thead>
              <tbody className="stagger">
                {filteredCompanies.map((company) => {
                  const articleCount = articleCounts.get(company.id) || 0;
                  const assetCount = assetCounts.get(company.id) || 0;
                  const hostname = getCompanyWebsiteHostname(company.website);

                  return (
                    <tr key={company.id} className="group">
                      <td className="max-w-0 w-full">
                        <div className="flex min-w-0 items-center gap-3">
                          <CompanyAvatar name={company.name} website={company.website} size="sm" />
                          <div className="min-w-0">
                            <Link
                              href={`/companies/${company.id}`}
                              className="stretched-link block truncate font-medium text-fg group-hover:text-white"
                            >
                              {company.name}
                            </Link>
                            <p className="truncate text-sm text-fg-3">
                              {company.description || hostname || "No website"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className={`text-right tabular-nums ${articleCount ? "text-fg-2" : "text-fg-3"}`}>
                        {articleCount}
                      </td>
                      <td className={`hidden text-right tabular-nums sm:table-cell ${assetCount ? "text-fg-2" : "text-fg-3"}`}>
                        {assetCount}
                      </td>
                      <td className="hidden whitespace-nowrap text-right text-sm text-fg-3 md:table-cell">
                        {formatRelativeDate(company.updated_at || company.created_at, now)}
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
