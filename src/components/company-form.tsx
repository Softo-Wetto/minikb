"use client";

import { useMemo, useState } from "react";
import Link from "@/components/app-link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import CompanyAvatar from "@/components/company-avatar";
import {
  createRecord,
  getCurrentAuth,
  updateRecord,
} from "@/lib/pocketbase/client";
import type { Company, RawPocketBaseRecord } from "@/types/database";
import { toast } from "@/components/feedback";
import { describeError } from "@/lib/errors";

type CompanyFormProps = {
  mode: "create" | "edit";
  company?: Company;
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function normalizeWebsite(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export default function CompanyForm({ mode, company }: CompanyFormProps) {
  const router = useRouter();
  const [name, setName] = useState(company?.name ?? "");
  const [website, setWebsite] = useState(company?.website ?? "");
  const [description, setDescription] = useState(company?.description ?? "");
  const [saving, setSaving] = useState(false);

  const normalizedWebsite = useMemo(() => normalizeWebsite(website), [website]);
  const isEdit = mode === "edit";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const cleanName = name.trim();
    if (!cleanName) return;

    setSaving(true);
    const auth = getCurrentAuth();
    const now = new Date().toISOString();

    const payload = {
      name: cleanName,
      slug: company?.slug || `${slugify(cleanName)}-${Date.now()}`,
      website: normalizedWebsite,
      description: description.trim(),
      updated_at: now,
    };

    try {
      if (isEdit && company) {
        await updateRecord("companies", company.id, payload);
        toast.success("Client saved");
        router.refresh();
        router.push(`/companies/${company.id}`);
        return;
      }

      const record = await createRecord<RawPocketBaseRecord>("companies", {
        ...payload,
        created_at: now,
        ...(auth?.user.id ? { created_by: auth.user.id } : {}),
      });

      toast.success("Client created");
      router.refresh();
      router.push(`/companies/${record.id}`);
    } catch (error) {
      toast.error(isEdit ? "Couldn't save the client" : "Couldn't create the client", {
        description: describeError(error),
      });
      setSaving(false);
    }
  }

  const cancelHref = company ? `/companies/${company.id}` : "/companies";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="panel space-y-5 p-5 sm:p-6">
        <div>
          <label className="label" htmlFor="company-name">Name</label>
          <div className="flex items-center gap-3">
            <CompanyAvatar name={name || "Client"} website={normalizedWebsite} size="sm" />
            <input
              id="company-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus={!isEdit}
              placeholder="Braille House"
              className="field"
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="company-website">Website</label>
          <input
            id="company-website"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="example.com"
            inputMode="url"
            className="field"
          />
          <p className="hint">
            {website.trim() && normalizedWebsite !== website.trim()
              ? `Saved as ${normalizedWebsite}`
              : "Used for the client's logo."}
          </p>
        </div>

        <div>
          <label className="label" htmlFor="company-description">Notes</label>
          <textarea
            id="company-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            placeholder="Support context, scope, contacts or reminders"
            className="field"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <Link href={cancelHref} className="btn btn-ghost">
          Cancel
        </Link>
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {saving
            ? "Saving…"
            : isEdit
              ? "Save changes"
              : "Create client"}
        </button>
      </div>
    </form>
  );
}
