import { redirect } from "next/navigation";
import { getServerAuth, getServerUser } from "@/lib/pocketbase/server";

export async function requireUser() {
  const user = await getServerUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}

/**
 * Checks who is signed in and loads the page's data at the same time, instead of
 * one after the other. The data uses the visitor's own token and is only handed
 * back once `check` passes, so a signed-out visitor is always sent to sign in.
 */
export async function loadWithUser<User, Data>(
  check: () => Promise<User>,
  load: () => Promise<Data>,
): Promise<[User, Data]> {
  if (!(await getServerAuth())) redirect("/login");

  const data = load();
  // If both fail, the failed check wins; don't report the data error as unhandled.
  data.catch(() => {});
  return [await check(), await data];
}

export async function getCurrentProfile() {
  return getServerUser();
}

export async function requireEditor() {
  const profile = await getCurrentProfile();

  if (!profile || !["admin", "editor"].includes(profile.role)) {
    redirect("/");
  }

  return profile;
}

export async function requireAdmin() {
  const profile = await getCurrentProfile();

  if (!profile || profile.role !== "admin") {
    redirect("/");
  }

  return profile;
}
