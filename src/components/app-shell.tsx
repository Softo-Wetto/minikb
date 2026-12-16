"use client";

import Link from "@/components/app-link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Menu, Search } from "lucide-react";
import AppSidebar from "@/components/app-sidebar";
import CommandPalette from "@/components/command-palette";
import FeedbackHost from "@/components/feedback";
import MiniKbLogo from "@/components/minikb-logo";
import NavigationProgress from "@/components/navigation-progress";
import NewMenu from "@/components/new-menu";
import { useClientContext } from "@/hooks/use-client-context";

export type ShellProfile = {
  id: string;
  username: string | null;
  full_name: string | null;
  email: string | null;
  role: "admin" | "editor" | "viewer";
};

function isTypingTarget(target: EventTarget | null) {
  const element = target as HTMLElement | null;
  return Boolean(
    element &&
      (element.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName)),
  );
}

export default function AppShell({
  children,
  profile,
}: {
  children: React.ReactNode;
  profile: ShellProfile | null;
}) {
  const pathname = usePathname();
  const context = useClientContext();
  const [paletteOpen, setPaletteOpen] = useState(false);
  // The drawer belongs to the route it was opened on, so navigating closes it.
  const [drawerOpenOn, setDrawerOpenOn] = useState<string | null>(null);
  const drawerOpen = drawerOpenOn === pathname;
  const isAuthPage = pathname.startsWith("/login");
  const canEdit = profile?.role === "admin" || profile?.role === "editor";
  const mainRef = useRef<HTMLElement>(null);
  const firstPathRef = useRef(pathname);

  // Fade the new page in on navigation. Opacity plus a short rise, started
  // before paint so the old page never flashes; search-param changes (filters)
  // keep the same path and are left alone.
  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main || firstPathRef.current === pathname) return;
    firstPathRef.current = "";
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const animation = main.animate(
      [
        { opacity: 0, transform: "translateY(6px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 240, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" },
    );
    return () => animation.cancel();
  }, [pathname]);

  useEffect(() => {
    if (isAuthPage) return;

    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((value) => !value);
        return;
      }

      if (event.key === "/" && !event.metaKey && !event.ctrlKey && !isTypingTarget(event.target)) {
        event.preventDefault();
        setPaletteOpen(true);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAuthPage]);

  useEffect(() => {
    if (!drawerOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setDrawerOpenOn(null);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  if (isAuthPage) {
    return (
      <>
        <main className="min-h-dvh">{children}</main>
        <FeedbackHost />
      </>
    );
  }

  function openSearch() {
    setDrawerOpenOn(null);
    setPaletteOpen(true);
  }

  const sidebar = <AppSidebar profile={profile} context={context} onOpenSearch={openSearch} />;

  return (
    <div className="min-h-dvh">
      <Suspense fallback={null}>
        <NavigationProgress />
      </Suspense>

      <aside className="minikb-sidebar fixed inset-y-0 left-0 z-30 hidden border-r border-line bg-surface lg:block">
        {sidebar}
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div className="dialog-backdrop animate-fade-in" onClick={() => setDrawerOpenOn(null)} aria-hidden="true" />
          <aside
            aria-label="Navigation"
            className="minikb-sidebar animate-drawer-in relative z-[81] h-full max-w-[85vw] border-r border-line bg-surface"
          >
            {sidebar}
          </aside>
        </div>
      )}

      <div className="minikb-workspace flex min-h-dvh min-w-0 flex-col overflow-x-clip lg:pl-64">
        <header className="minikb-topbar sticky top-0 z-20 flex shrink-0 items-center gap-1 border-b border-line bg-canvas/95 px-2 lg:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpenOn(pathname)}
            aria-label="Open navigation"
            className="btn btn-ghost btn-icon"
          >
            <Menu />
          </button>
          <Link href="/" className="ml-1 rounded-md" aria-label="MiniKB dashboard">
            <MiniKbLogo />
          </Link>
          <div className="ml-auto flex items-center gap-1">
            <button type="button" onClick={openSearch} aria-label="Search" className="btn btn-ghost btn-icon">
              <Search />
            </button>
            {canEdit && <NewMenu variant="icon" />}
          </div>
        </header>

        <main ref={mainRef} className="minikb-main flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-9">{children}</main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        role={profile?.role ?? "viewer"}
      />
      <FeedbackHost />
    </div>
  );
}
