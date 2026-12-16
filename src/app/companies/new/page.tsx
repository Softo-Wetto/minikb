import Link from "@/components/app-link";
import { ShieldAlert } from "lucide-react";
import CompanyForm from "@/components/company-form";
import { EmptyState, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { canEdit } from "@/lib/roles";

export default async function NewCompanyPage() {
  const profile = await requireUser();

  if (!canEdit(profile.role)) {
    return (
      <div className="page-narrow">
        <EmptyState
          icon={ShieldAlert}
          title="You can't add clients"
          description="Ask an admin for editor access."
          action={<Link href="/companies" className="btn btn-secondary">Back to clients</Link>}
        />
      </div>
    );
  }

  return (
    <div className="page-narrow">
      <PageHeader title="New client" back={{ href: "/companies", label: "Clients" }} />
      <CompanyForm mode="create" />
    </div>
  );
}
