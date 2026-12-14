import ProfileSettingsForm from "@/components/profile-settings-form";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";

export default async function ProfilePage() {
  const profile = await requireUser();

  return (
    <div className="page-narrow">
      <PageHeader title="Settings" />
      <ProfileSettingsForm profile={profile} />
    </div>
  );
}
