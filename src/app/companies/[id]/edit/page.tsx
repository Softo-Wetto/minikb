import Link from "@/components/app-link";
import { Building2, ShieldAlert } from "lucide-react";
import CompanyForm from "@/components/company-form";
import { EmptyState, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { canEdit } from "@/lib/roles";
import { getRecord } from "@/lib/pocketbase/server";
import type { Company } from "@/types/database";

export default async function EditCompanyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireUser();
  const { id } = await params;

  if (!canEdit(profile.role)) {
    return (
      <div className="page-narrow">
        <EmptyState
          icon={ShieldAlert}
          title="You can't edit clients"
          description="Ask an admin for editor access."
          action={<Link href={`/companies/${encodeURIComponent(id)}`} className="btn btn-secondary">Back to client</Link>}
        />
      </div>
    );
  }

  let company: Company | null = null;

  try {
    company = await getRecord<Company>("companies", id);
  } catch {
    company = null;
  }

  if (!company) {
    return (
      <div className="page-narrow">
        <EmptyState
          icon={Building2}
          title="Client not found"
          description="It may have been deleted."
          action={<Link href="/companies" className="btn btn-secondary">Back to clients</Link>}
        />
      </div>
    );
  }

  return (
    <div className="page-narrow">
      <PageHeader
        title="Edit client"
        back={{ href: `/companies/${company.id}`, label: company.name }}
      />
      <CompanyForm mode="edit" company={company} />
    </div>
  );
}
