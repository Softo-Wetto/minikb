import Link from "@/components/app-link";
import { Server } from "lucide-react";
import AssetForm from "@/components/asset-form";
import { EmptyState, PageHeader } from "@/components/ui";
import { settleConcurrent } from "@/lib/concurrent-loaders";
import { getRecord, getRecords } from "@/lib/pocketbase/server";
import { requireEditor } from "@/lib/auth";
import type { Asset, Company } from "@/types/database";

export default async function EditAssetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireEditor();

  const { id } = await params;
  const [assetResult, companiesResult] = await settleConcurrent([
    () => getRecord<Asset>("assets", id),
    () => getRecords<Company>("companies", {
      fields: "id,name",
      sort: "name",
    }),
  ]);

  const asset = assetResult.status === "fulfilled" ? assetResult.value : null;
  const companies = companiesResult.status === "fulfilled"
    ? companiesResult.value.items.map((company) => ({
      id: company.id,
      name: company.name,
    }))
    : [];

  if (!asset) {
    return (
      <div className="page-narrow">
        <EmptyState
          icon={Server}
          title="Asset not found"
          description="It may have been deleted."
          action={<Link href="/assets" className="btn btn-secondary">Back to assets</Link>}
        />
      </div>
    );
  }

  return (
    <div className="page-narrow">
      <PageHeader title="Edit asset" back={{ href: `/assets/${asset.id}`, label: asset.name }} />
      <AssetForm asset={asset} companies={companies} />
    </div>
  );
}
