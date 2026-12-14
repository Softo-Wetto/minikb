"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * GET-style filter form that navigates client-side. Selects apply as soon as
 * they change, text fields after a short pause, and empty values are left out
 * of the URL.
 */
export default function FilterForm({
  action,
  className,
  children,
}: {
  action: string;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  function navigate(form: HTMLFormElement) {
    if (timer.current) window.clearTimeout(timer.current);
    const params = new URLSearchParams();

    for (const [key, value] of new FormData(form)) {
      if (typeof value === "string" && value.trim()) params.set(key, value.trim());
    }

    const query = params.toString();
    startTransition(() => {
      router.replace(query ? `${action}?${query}` : action, { scroll: false });
    });
  }

  return (
    <form
      role="search"
      aria-busy={pending || undefined}
      className={cn(className, pending && "[&_svg.filter-search-icon]:animate-pulse")}
      onSubmit={(event) => {
        event.preventDefault();
        navigate(event.currentTarget);
      }}
      onChange={(event) => {
        const form = event.currentTarget;
        const target = event.target as HTMLElement;

        if (target instanceof HTMLSelectElement) {
          navigate(form);
          return;
        }

        if (target instanceof HTMLInputElement && (target.type === "search" || target.type === "text")) {
          if (timer.current) window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => navigate(form), 350);
        }
      }}
    >
      {children}
    </form>
  );
}
