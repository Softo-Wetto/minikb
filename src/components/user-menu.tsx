"use client";

import Link from "@/components/app-link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronsUpDown, LogOut, UserRound } from "lucide-react";
import { runGuardedNavigation } from "@/lib/guarded-navigation";
import { signOut } from "@/lib/pocketbase/client";
import type { ShellProfile } from "@/components/app-shell";

function initials(value: string) {
  const parts = value.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : value.slice(0, 2)).toUpperCase();
}

const roleNames = { admin: "Admin", editor: "Editor", viewer: "Viewer" } as const;

export default function UserMenu({ profile }: { profile: ShellProfile | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const name = profile?.full_name || profile?.username || profile?.email?.split("@")[0] || "Signed out";

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Element | null;
      if (!target?.closest?.("[data-user-menu]")) setOpenOn(null);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenOn(null);
    }

    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function handleSignOut() {
    runGuardedNavigation(() => {
      signOut();
      router.replace("/login");
      router.refresh();
    });
  }

  return (
    <div data-user-menu className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpenOn(open ? null : pathname)}
        className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface-2"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-400/90 to-orange-700 text-[0.8125rem] font-semibold text-white shadow-sm shadow-black/40 ring-1 ring-inset ring-white/15">
          {initials(name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-fg">{name}</span>
          <span className="block truncate text-[0.8125rem] text-fg-3">
            {profile ? roleNames[profile.role] : "Guest"}
          </span>
        </span>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-fg-3" />
      </button>

      {open && (
        <div role="menu" className="menu animate-pop-in absolute bottom-full left-0 right-0 z-50 mb-2">
          {profile?.email && (
            <p className="truncate px-2.5 pb-2 pt-1.5 text-[0.8125rem] text-fg-3">{profile.email}</p>
          )}
          <Link href="/profile" role="menuitem" className="menu-item" onClick={() => setOpenOn(null)}>
            <UserRound />
            Profile settings
          </Link>
          <button type="button" role="menuitem" className="menu-item" onClick={handleSignOut}>
            <LogOut />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
