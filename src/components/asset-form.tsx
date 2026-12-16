"use client";

import { useMemo, useState } from "react";
import Link from "@/components/app-link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import {
  createRecord,
  getCurrentAuth,
  updateRecord,
} from "@/lib/pocketbase/client";
import type { Asset, AssetType, Company, Json } from "@/types/database";
import { toast } from "@/components/feedback";
import { describeError } from "@/lib/errors";

type CompanyOption = Pick<Company, "id" | "name">;

type AssetFormProps = {
  asset?: Asset;
  companies: CompanyOption[];
  initialCompanyId?: string;
};

const assetTypes: Array<{ value: AssetType; label: string }> = [
  { value: "domain", label: "Domain" },
  { value: "server", label: "Server" },
  { value: "firewall", label: "Firewall" },
  { value: "m365_tenant", label: "Microsoft 365 tenant" },
  { value: "wifi", label: "Wi-Fi" },
  { value: "printer", label: "Printer" },
  { value: "workstation", label: "Workstation" },
  { value: "other", label: "Other" },
];

function metadataObject(metadata?: Json): Record<string, unknown> {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return {};
  }

  return metadata as Record<string, unknown>;
}

function metadataString(metadata: Record<string, unknown>, key: string) {
  const value = metadata[key];
  return typeof value === "string" ? value : "";
}

function compactMetadata(values: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value.trim().length > 0)
  );
}

export default function AssetForm({
  asset,
  companies,
  initialCompanyId = "",
}: AssetFormProps) {
  const router = useRouter();
  const isEditing = Boolean(asset);
  const metadata = useMemo(() => metadataObject(asset?.metadata), [asset?.metadata]);
  const [name, setName] = useState(asset?.name || "");
  const [assetType, setAssetType] = useState<AssetType>(asset?.asset_type || "server");
  const [companyId, setCompanyId] = useState(asset?.company_id || initialCompanyId);
  const [description, setDescription] = useState(asset?.description || "");
  const [hostname, setHostname] = useState(metadataString(metadata, "hostname"));
  const [ipAddress, setIpAddress] = useState(metadataString(metadata, "ip_address"));
  const [primaryUrl, setPrimaryUrl] = useState(metadataString(metadata, "url"));
  const [serialNumber, setSerialNumber] = useState(metadataString(metadata, "serial_number"));
  const [location, setLocation] = useState(metadataString(metadata, "location"));
  const [notes, setNotes] = useState(metadataString(metadata, "notes"));
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    const auth = getCurrentAuth();
    const now = new Date().toISOString();
    const payload: Record<string, unknown> = {
      name,
      asset_type: assetType,
      description: description || "",
      company_id: companyId || null,
      metadata: compactMetadata({
        hostname,
        ip_address: ipAddress,
        url: primaryUrl,
        serial_number: serialNumber,
        location,
        notes,
      }),
      updated_at: now,
    };

    if (!isEditing) {
      payload.created_at = now;
      if (auth?.user.id) payload.created_by = auth.user.id;
    }

    try {
      const saved = isEditing && asset
        ? await updateRecord<Asset>("assets", asset.id, payload)
        : await createRecord<Asset>("assets", payload);
      toast.success(isEditing ? "Asset saved" : "Asset created");
      // Clear pages loaded ahead of time first, so the next one shows this save.
      router.refresh();
      router.push(`/assets/${saved.id}`);
    } catch (error) {
      toast.error("Couldn't save the asset", { description: describeError(error) });
      setSaving(false);
    }
  }

  const cancelHref = asset ? `/assets/${asset.id}` : companyId ? `/companies/${companyId}` : "/assets";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="panel space-y-5 p-5 sm:p-6">
        <div>
          <label className="label" htmlFor="asset-name">Name</label>
          <input
            id="asset-name"
            className="field"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus={!isEditing}
            placeholder="e.g. Main file server"
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="asset-type">Type</label>
            <select
              id="asset-type"
              className="field"
              value={assetType}
              onChange={(e) => setAssetType(e.target.value as AssetType)}
            >
              {assetTypes.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="asset-client">Client</label>
            <select
              id="asset-client"
              className="field"
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
            >
              <option value="">No client</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="asset-description">Description</label>
          <textarea
            id="asset-description"
            className="field"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What it is and what it's for"
          />
        </div>
      </section>

      <section className="panel p-5 sm:p-6">
        <h2 className="mb-4 text-base font-semibold text-fg">Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="asset-hostname" label="Hostname" value={hostname} onChange={setHostname} placeholder="fs01.local" mono />
          <Field id="asset-ip" label="IP address" value={ipAddress} onChange={setIpAddress} placeholder="10.0.0.12" mono />
          <Field id="asset-url" label="URL" value={primaryUrl} onChange={setPrimaryUrl} placeholder="https://" />
          <Field id="asset-serial" label="Serial number" value={serialNumber} onChange={setSerialNumber} mono />
          <Field id="asset-location" label="Location" value={location} onChange={setLocation} placeholder="Server room, rack 2" />
        </div>
        <div className="mt-4">
          <label className="label" htmlFor="asset-notes">Notes</label>
          <textarea
            id="asset-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
            className="field"
          />
        </div>
      </section>

      <div className="flex items-center justify-end gap-2">
        <Link href={cancelHref} className="btn btn-ghost">
          Cancel
        </Link>
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {saving ? "Saving…" : isEditing ? "Save changes" : "Create asset"}
        </button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  placeholder,
  mono = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  mono?: boolean;
}) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input
        id={id}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        className={mono ? "field font-mono text-[0.9375rem]" : "field"}
      />
    </div>
  );
}
