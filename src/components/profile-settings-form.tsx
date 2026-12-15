"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Notice, SectionHeading } from "@/components/ui";
import {
  changeCurrentUserPassword,
  updateCurrentUser,
} from "@/lib/pocketbase/client";
import type { UserProfile } from "@/types/database";
import { toast } from "@/components/feedback";
import { describeError } from "@/lib/errors";

export default function ProfileSettingsForm({ profile }: { profile: UserProfile }) {
  const router = useRouter();
  const [username, setUsername] = useState(profile.username || "");
  const [fullName, setFullName] = useState(profile.full_name || "");
  const [email, setEmail] = useState(profile.email || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileStatus, setProfileStatus] = useState<"idle" | "success" | "error">("idle");
  const [passwordStatus, setPasswordStatus] = useState<"idle" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const [oldPassword, setOldPassword] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    setSavingProfile(true);
    setProfileStatus("idle");
    setPasswordStatus("idle");
    setMessage("");

    try {
      await updateCurrentUser({
        username: username.trim() || null,
        full_name: fullName.trim() || null,
        email: email.trim() || null,
      });
      setProfileStatus("success");
      toast.success("Profile saved");
      router.refresh();
    } catch (error) {
      setProfileStatus("error");
      setMessage(describeError(error, "Couldn't save your profile."));
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword(event: React.FormEvent) {
    event.preventDefault();
    setSavingPassword(true);
    setPasswordStatus("idle");
    setProfileStatus("idle");
    setMessage("");

    if (password.length < 8) {
      setPasswordStatus("error");
      setMessage("New password must be at least 8 characters.");
      setSavingPassword(false);
      return;
    }

    if (password !== passwordConfirm) {
      setPasswordStatus("error");
      setMessage("New password and confirmation do not match.");
      setSavingPassword(false);
      return;
    }

    try {
      await changeCurrentUserPassword({
        oldPassword,
        password,
        passwordConfirm,
      });
      setPasswordStatus("success");
      toast.success("Password changed");
      setOldPassword("");
      setPassword("");
      setPasswordConfirm("");
    } catch (error) {
      setPasswordStatus("error");
      setMessage(describeError(error, "Couldn't change your password."));
    } finally {
      setSavingPassword(false);
    }
  }

  const roleLabel = profile.role ? profile.role.charAt(0).toUpperCase() + profile.role.slice(1) : "Member";

  return (
    <div className="space-y-10">
      <section>
        <SectionHeading title="Profile" description={`Signed in as ${roleLabel.toLowerCase()}.`} />
        <form onSubmit={saveProfile} className="panel p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="profile-name">Full name</label>
              <input
                id="profile-name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                autoComplete="name"
                className="field"
              />
            </div>
            <div>
              <label className="label" htmlFor="profile-username">Username</label>
              <input
                id="profile-username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                className="field"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="profile-email">Email</label>
              <input
                id="profile-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                className="field"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            <StatusText status={profileStatus} message={message} />
            <button type="submit" disabled={savingProfile} className="btn btn-primary">
              {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
              Save profile
            </button>
          </div>
        </form>
      </section>

      <section>
        <SectionHeading title="Password" />
        <form onSubmit={savePassword} className="panel p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2 sm:max-w-[calc(50%-0.5rem)]">
              <label className="label" htmlFor="current-password">Current password</label>
              <input
                id="current-password"
                type="password"
                value={oldPassword}
                onChange={(event) => setOldPassword(event.target.value)}
                autoComplete="current-password"
                className="field"
              />
            </div>
            <div>
              <label className="label" htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                className="field"
              />
              <p className="hint">At least 8 characters.</p>
            </div>
            <div>
              <label className="label" htmlFor="confirm-password">Confirm new password</label>
              <input
                id="confirm-password"
                type="password"
                value={passwordConfirm}
                onChange={(event) => setPasswordConfirm(event.target.value)}
                autoComplete="new-password"
                className="field"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            <StatusText status={passwordStatus} message={message} />
            <button
              type="submit"
              disabled={savingPassword || !oldPassword || !password || !passwordConfirm}
              className="btn btn-secondary"
            >
              {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
              Change password
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

/** Only failures stay on the page; successes show as a toast. */
function StatusText({
  status,
  message,
}: {
  status: "idle" | "success" | "error";
  message: string;
}) {
  if (status !== "error" || !message) return null;

  return <Notice tone="error" className="mr-auto">{message}</Notice>;
}
