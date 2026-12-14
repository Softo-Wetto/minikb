import Link from "next/link";
import { ArrowLeft, Pencil, Server } from "lucide-react";
import AttachmentManager from "@/components/attachment-manager";
import CopyButton from "@/components/copy-button";
import { DetailList, EmptyState } from "@/components/ui";
import { companyWorkspaceHref } from "@/lib/client-workspace";
import { settleConcurrent } from "@/lib/concurrent-loaders";
import {
  equalsFilter,
  getRecord,
  getRecords,
} from "@/lib/pocketbase/server";
import { requireUser } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { assetTypeLabel, formatDate } from "@/lib/utils";
import type { Asset, Attachment, Company, Json } from "@/types/database";

function metadataObject(metadata?: Json): Record<string, unknown> {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return {};
  }

  return metadata as Record<string, unknown>;
}

function valueOf(metadata: Record<string, unknown>, key: string) {
  const value = metadata[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export default async function AssetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireUser();

  const { id } = await params;
  let asset: Asset | null = null;

  try {
    asset = await getRecord<Asset>("assets", id);
  } catch {
    asset = null;
  }

  if (!asset) {
    return (
      <div className="page">
        <EmptyState
          icon={Server}
          title="Asset not found"
          description="It may have been deleted."
          action={<Link href="/assets" className="btn btn-secondary">Back to assets</Link>}
        />
      </div>
    );
  }

  const metadata = metadataObject(asset.metadata);

  const [companyResult, attachmentsResult] = await settleConcurrent([
    () => asset.company_id
      ? getRecord<Company>("companies", asset.company_id)
      : Promise.resolve(null),
    () => getRecords<Attachment>("attachments", {
      filter: equalsFilter("asset_id", asset.id),
      sort: "-created_at",
    }),
  ]);

  const company = companyResult.status === "fulfilled" ? companyResult.value : null;
  const attachments = attachmentsResult.status === "fulfilled" ? attachmentsResult.value.items : [];
  if (attachmentsResult.status === "rejected") {
    console.error("Unable to load asset attachments", attachmentsResult.reason);
  }

  const editor = canEdit(profile.role);
  const typeLabel = assetTypeLabel(asset.asset_type);
  const notes = valueOf(metadata, "notes");
  const details = [
    { label: "Hostname", value: valueOf(metadata, "hostname"), mono: true },
    { label: "IP address", value: valueOf(metadata, "ip_address"), mono: true },
    { label: "URL", value: valueOf(metadata, "url"), mono: false },
    { label: "Serial number", value: valueOf(metadata, "serial_number"), mono: true },
    { label: "Location", value: valueOf(metadata, "location"), mono: false },
  ].filter((item): item is { label: string; value: string; mono: boolean } => Boolean(item.value));

  return (
    <div className="page">
      <Link
        href={company ? companyWorkspaceHref(company.id, "assets") : "/assets"}
        className="mb-4 inline-flex items-center gap-1 text-sm text-fg-2 transition-colors hover:text-fg"
      >
        <ArrowLeft className="h-4 w-4" />
        {company ? company.name : "Assets"}
      </Link>

      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="badge">{typeLabel}</span>
            {company && (
              <Link href={`/companies/${company.id}`} className="badge badge-sky hover:brightness-125">
                {company.name}
              </Link>
            )}
          </div>
          <h1 className="text-[1.75rem] font-semibold leading-tight tracking-[-0.015em] text-fg">
            {asset.name}
          </h1>
          {asset.description && (
            <p className="mt-2 max-w-3xl text-[1.0625rem] leading-relaxed text-fg-2">
              {asset.description}
            </p>
          )}
        </div>
        {editor && (
          <Link href={`/assets/${asset.id}/edit`} className="btn btn-secondary shrink-0">
            <Pencil />
            Edit
          </Link>
        )}
      </header>

      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="min-w-0 space-y-10">
          <section>
            <h2 className="mb-3 text-base font-semibold text-fg">Details</h2>
            {details.length === 0 ? (
              <p className="text-sm text-fg-3">
                No hostname, IP address, URL, serial number or location recorded yet.
              </p>
            ) : (
              <dl className="panel divide-line overflow-hidden">
                {details.map((item) => {
                  const isUrl = item.label === "URL" && /^https?:\/\//i.test(item.value);

                  return (
                    <div key={item.label} className="flex items-center gap-4 px-4 py-2.5">
                      <dt className="w-32 shrink-0 text-sm text-fg-3">{item.label}</dt>
                      <dd className={`min-w-0 flex-1 break-all text-[0.9375rem] ${item.mono ? "font-mono text-[0.875rem]" : ""}`}>
                        {isUrl ? (
                          <a href={item.value} target="_blank" rel="noreferrer" className="link">
                            {item.value}
                          </a>
                        ) : (
                          <span className="text-fg">{item.value}</span>
                        )}
                      </dd>
                      <CopyButton value={item.value} label={item.label.toLowerCase()} className="-my-1 shrink-0" />
                    </div>
                  );
                })}
              </dl>
            )}
          </section>

          {notes && (
            <section>
              <h2 className="mb-3 text-base font-semibold text-fg">Notes</h2>
              <p className="whitespace-pre-wrap text-[0.9375rem] leading-relaxed text-fg-2">{notes}</p>
            </section>
          )}

          <section id="files">
            <h2 className="mb-3 flex items-baseline gap-2 text-base font-semibold text-fg">
              Files
              {attachments.length > 0 && <span className="text-sm font-normal text-fg-3">{attachments.length}</span>}
            </h2>
            <AttachmentManager attachments={attachments} assetId={asset.id} canManage={editor} />
          </section>
        </div>

        <aside className="min-w-0">
          <DetailList
            items={[
              { label: "Type", value: typeLabel },
              {
                label: "Client",
                value: company ? (
                  <Link href={`/companies/${company.id}`} className="link">{company.name}</Link>
                ) : (
                  "None"
                ),
              },
              { label: "Created", value: formatDate(asset.created_at) },
              { label: "Updated", value: formatDate(asset.updated_at) },
            ]}
          />
        </aside>
      </div>
    </div>
  );
}
