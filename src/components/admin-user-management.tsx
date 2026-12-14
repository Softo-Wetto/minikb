"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Search, UserPlus } from "lucide-react";
import Modal from "@/components/modal";
import { createRecord, getCurrentAuth, updateRecord } from "@/lib/pocketbase/client";
import type { AppRole, RawPocketBaseRecord, UserProfile } from "@/types/database";

type AdminUser = Pick<UserProfile, "id" | "username" | "full_name" | "email" | "role" | "created_at">;

const roleOptions: AppRole[] = ["admin", "editor", "viewer"];

const roleLabels: Record<AppRole, string> = {
  admin: "Admin",
  editor: "Editor",
  viewer: "Viewer",
};

function formatDate(value?: string | null) {
  if (!value) return "Unknown";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";

  return date.toLocaleDateString("en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function AdminUserManagement({ users }: { users: AdminUser[] }) {
  const [items, setItems] = useState(users);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<AppRole | "all">("all");
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [creatingUser, setCreatingUser] = useState(false);
  const [message, setMessage] = useState("");
  const [adding, setAdding] = useState(false);
  const [modalError, setModalError] = useState("");
  const [newUser, setNewUser] = useState({
    email: "",
    username: "",
    full_name: "",
    password: "",
    role: "viewer" as AppRole,
  });

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();

    return items.filter((user) => {
      const matchesRole = roleFilter === "all" || user.role === roleFilter;
      const haystack = [user.full_name, user.username, user.email, user.role]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesRole && (!q || haystack.includes(q));
    });
  }, [items, query, roleFilter]);

  async function updateRole(user: AdminUser, role: AppRole) {
    if (role === user.role) return;

    setSavingUserId(user.id);
    setMessage("");

    try {
      const auth = getCurrentAuth();
      await updateRecord<RawPocketBaseRecord & UserProfile>("users", user.id, { role });
      await createRecord("activity_logs", {
        action: "user.role_updated",
        target_collection: "users",
        record_id: user.id,
        record_label: user.email || user.full_name || "User",
        detail: `Role changed from ${user.role} to ${role}`,
        ...(auth?.user.id ? { actor: auth.user.id } : {}),
        created_at: new Date().toISOString(),
      });
      setItems((current) =>
        current.map((item) => (item.id === user.id ? { ...item, role } : item))
      );
      setMessage(`${user.full_name || user.email || "User"} is now ${roleLabels[role].toLowerCase()}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update user role.");
    } finally {
      setSavingUserId(null);
    }
  }

  async function createUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    setMessage("");
    setModalError("");

    const email = newUser.email.trim();
    const username =
      newUser.username.trim() ||
      email.split("@")[0]?.replace(/[^a-zA-Z0-9_-]/g, "_") ||
      "user";
    const fullName = newUser.full_name.trim();
    const password = newUser.password;

    if (!email || !password) {
      setModalError("Email and password are required.");
      return;
    }

    if (password.length < 8) {
      setModalError("Password must be at least 8 characters.");
      return;
    }

    setCreatingUser(true);

    try {
      const auth = getCurrentAuth();
      const created = await createRecord<RawPocketBaseRecord & UserProfile>("users", {
        email,
        username,
        full_name: fullName,
        role: newUser.role,
        password,
        passwordConfirm: password,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      await createRecord("activity_logs", {
        action: "user.created",
        target_collection: "users",
        record_id: created.id,
        record_label: created.email || created.full_name || created.username || "User",
        detail: `Created user with ${newUser.role} role`,
        ...(auth?.user.id ? { actor: auth.user.id } : {}),
        created_at: new Date().toISOString(),
      });

      setItems((current) => [
        {
          id: created.id,
          username: created.username,
          full_name: created.full_name,
          email: created.email,
          role: created.role,
          created_at: created.created_at,
        },
        ...current,
      ]);
      setNewUser({
        email: "",
        username: "",
        full_name: "",
        password: "",
        role: "viewer",
      });
      setMessage(`Added ${email} as ${roleLabels[newUser.role].toLowerCase()}.`);
      setAdding(false);
    } catch (error) {
      setModalError(error instanceof Error ? error.message : "Unable to create user.");
    } finally {
      setCreatingUser(false);
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="field-icon min-w-[12rem] flex-[1_1_14rem]">
          <Search className="filter-search-icon" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search users"
            aria-label="Search users"
            className="field"
          />
        </label>

        <select
          value={roleFilter}
          aria-label="Role"
          onChange={(event) => setRoleFilter(event.target.value as AppRole | "all")}
          className="field w-auto min-w-[8.5rem] flex-1 sm:flex-none"
        >
          <option value="all">All roles</option>
          {roleOptions.map((role) => (
            <option key={role} value={role}>
              {roleLabels[role]}
            </option>
          ))}
        </select>

        <button type="button" onClick={() => setAdding(true)} className="btn btn-primary">
          <UserPlus />
          Add user
        </button>
      </div>

      {message && (
        <p role="status" className="mb-4 flex items-center gap-2 text-sm text-fg-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-300" />
          {message}
        </p>
      )}

      <div className="panel overflow-hidden">
        {filteredUsers.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-fg-3">No users match.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col" className="hidden w-36 md:table-cell">Joined</th>
                  <th scope="col" className="w-40">Role</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => {
                  const name = user.full_name || user.username || user.email || "No name";

                  return (
                    <tr key={user.id}>
                      <td className="max-w-0 w-full">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-3 text-sm font-medium text-fg-2">
                            {name.slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-fg">{name}</p>
                            {user.email && name !== user.email && (
                              <p className="truncate text-sm text-fg-3">{user.email}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="hidden whitespace-nowrap text-sm text-fg-3 md:table-cell">
                        {formatDate(user.created_at)}
                      </td>
                      <td>
                        <select
                          value={user.role}
                          aria-label={`Role for ${name}`}
                          disabled={savingUserId === user.id}
                          onChange={(event) => updateRole(user, event.target.value as AppRole)}
                          className="field field-sm w-32"
                        >
                          {roleOptions.map((role) => (
                            <option key={role} value={role}>
                              {roleLabels[role]}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        as="form"
        onSubmit={createUser}
        size="sm"
        title="Add user"
        description="They can sign in straight away with this email and password."
        footer={
          <>
            <button type="button" onClick={() => setAdding(false)} className="btn btn-ghost">
              Cancel
            </button>
            <button type="submit" disabled={creatingUser} className="btn btn-primary">
              {creatingUser ? "Adding…" : "Add user"}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="label" htmlFor="new-user-email">Email</label>
            <input
              id="new-user-email"
              type="email"
              required
              autoFocus
              value={newUser.email}
              onChange={(event) => setNewUser((current) => ({ ...current, email: event.target.value }))}
              placeholder="name@example.com"
              className="field"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="new-user-name">Full name</label>
              <input
                id="new-user-name"
                value={newUser.full_name}
                onChange={(event) => setNewUser((current) => ({ ...current, full_name: event.target.value }))}
                className="field"
              />
            </div>
            <div>
              <label className="label" htmlFor="new-user-username">Username</label>
              <input
                id="new-user-username"
                value={newUser.username}
                onChange={(event) => setNewUser((current) => ({ ...current, username: event.target.value }))}
                placeholder="From email if blank"
                className="field"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="new-user-password">Password</label>
              <input
                id="new-user-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newUser.password}
                onChange={(event) => setNewUser((current) => ({ ...current, password: event.target.value }))}
                className="field"
              />
              <p className="hint">At least 8 characters.</p>
            </div>
            <div>
              <label className="label" htmlFor="new-user-role">Role</label>
              <select
                id="new-user-role"
                value={newUser.role}
                onChange={(event) => setNewUser((current) => ({ ...current, role: event.target.value as AppRole }))}
                className="field"
              >
                {roleOptions.map((role) => (
                  <option key={role} value={role}>
                    {roleLabels[role]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {modalError && (
            <p role="alert" className="text-sm text-red-300">{modalError}</p>
          )}
        </div>
      </Modal>
    </div>
  );
}
