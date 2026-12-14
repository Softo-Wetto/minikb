"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Button + menu panel. Closes on outside click, Escape and route changes, and
 * supports arrow-key movement between `.menu-item` elements.
 */
export default function Dropdown({
  label,
  buttonContent,
  buttonClassName,
  menuClassName,
  align = "start",
  side = "bottom",
  children,
}: {
  label: string;
  buttonContent: ReactNode;
  buttonClassName?: string;
  menuClassName?: string;
  align?: "start" | "end";
  side?: "bottom" | "top";
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const pathname = usePathname();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuId = useId();
  // A menu opened on one route never stays open on the next.
  const isOpen = open && openedAt === pathname;

  useEffect(() => {
    if (!isOpen) return;

    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  function close() {
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => {
          setOpenedAt(pathname);
          setOpen((value) => !value || openedAt !== pathname);
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown") return;
          event.preventDefault();
          setOpenedAt(pathname);
          setOpen(true);
          window.requestAnimationFrame(() => {
            containerRef.current?.querySelector<HTMLElement>(".menu-item")?.focus();
          });
        }}
        className={buttonClassName}
      >
        {buttonContent}
      </button>

      {isOpen && (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={(event) => {
            if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
            const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(".menu-item"));
            if (!items.length) return;
            event.preventDefault();
            const index = items.indexOf(document.activeElement as HTMLElement);
            const next = (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
            items[next]?.focus();
          }}
          className={cn(
            "menu animate-pop-in absolute z-50",
            align === "end" ? "right-0" : "left-0",
            side === "top" ? "bottom-full mb-2" : "top-full mt-2",
            menuClassName,
          )}
        >
          {children(close)}
        </div>
      )}
    </div>
  );
}
