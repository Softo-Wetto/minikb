"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { confirmDialog } from "@/components/feedback";
import {
  PROGRAMMATIC_NAVIGATION_EVENT,
  type ProgrammaticNavigationDetail,
} from "@/lib/guarded-navigation";

const DEFAULT_MESSAGE = "Your changes haven't been saved. If you leave now they'll be lost.";

export { PROGRAMMATIC_NAVIGATION_EVENT, runGuardedNavigation } from "@/lib/guarded-navigation";

function askToLeave(message: string) {
  return confirmDialog({
    title: "Leave without saving?",
    description: message,
    confirmLabel: "Leave",
    cancelLabel: "Keep editing",
    tone: "danger",
  });
}

export function useUnsavedChangesGuard(
  isDirty: boolean,
  message = DEFAULT_MESSAGE,
) {
  const router = useRouter();
  const bypassNextNavigationRef = useRef(false);
  const askingRef = useRef(false);

  const allowNextNavigation = useCallback(() => {
    bypassNextNavigationRef.current = true;
  }, []);

  /** Asks once at a time; runs `leave` only if the person confirms. */
  const confirmThen = useCallback(
    async (leave: () => void) => {
      if (askingRef.current) return;
      askingRef.current = true;
      try {
        if (await askToLeave(message)) {
          bypassNextNavigationRef.current = true;
          leave();
        }
      } finally {
        askingRef.current = false;
      }
    },
    [message],
  );

  useEffect(() => {
    if (!isDirty) {
      bypassNextNavigationRef.current = false;
    }
  }, [isDirty]);

  // Closing the tab, reloading or typing a new address can only be stopped by
  // the browser's own prompt; pages aren't allowed to replace that one.
  useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (bypassNextNavigationRef.current) return;

      event.preventDefault();
      event.returnValue = message;
      return message;
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty, message]);

  useEffect(() => {
    if (!isDirty) return;

    const handleDocumentClick = (event: MouseEvent) => {
      if (bypassNextNavigationRef.current) return;

      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const link = target?.closest("a[href]") as HTMLAnchorElement | null;

      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;

      const href = link.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }

      const nextUrl = new URL(link.href, window.location.href);
      if (nextUrl.href === window.location.href) return;

      // Hold the click, ask in-app, then follow the link ourselves.
      event.preventDefault();
      event.stopPropagation();
      void confirmThen(() => {
        if (nextUrl.origin === window.location.origin) {
          router.push(`${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
        } else {
          window.location.assign(nextUrl.href);
        }
      });
    };

    document.addEventListener("click", handleDocumentClick, true);
    return () => document.removeEventListener("click", handleDocumentClick, true);
  }, [isDirty, confirmThen, router]);

  useEffect(() => {
    if (!isDirty) return;

    const handleProgrammaticNavigation = (event: Event) => {
      if (bypassNextNavigationRef.current) return;

      event.preventDefault();
      const proceed = (event as CustomEvent<Partial<ProgrammaticNavigationDetail>>).detail?.proceed;
      if (typeof proceed === "function") void confirmThen(proceed);
    };

    window.addEventListener(
      PROGRAMMATIC_NAVIGATION_EVENT,
      handleProgrammaticNavigation,
    );
    return () =>
      window.removeEventListener(
        PROGRAMMATIC_NAVIGATION_EVENT,
        handleProgrammaticNavigation,
      );
  }, [isDirty, confirmThen]);

  // Back/forward: a duplicate history entry for this page absorbs the first
  // Back press, which lets us ask before actually leaving.
  useEffect(() => {
    if (!isDirty) return;

    const currentUrl = window.location.href;
    const guardState = () => ({ ...window.history.state, __minikbUnsavedGuard: true });
    window.history.pushState(guardState(), "", currentUrl);

    const handlePopState = () => {
      if (bypassNextNavigationRef.current) return;

      window.history.pushState(guardState(), "", currentUrl);
      void confirmThen(() => {
        // Step past both this page's entries to the page before it.
        window.history.go(-2);
      });
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [isDirty, confirmThen]);

  return allowNextNavigation;
}
