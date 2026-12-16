"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { placeEditorPopover } from "@/lib/editor-toolbar";
import { cn } from "@/lib/utils";

/**
 * Button + menu panel. Closes on outside click, Escape and route changes, and
 * supports arrow-key movement between `.menu-item` elements.
 *
 * The panel is drawn on <body> and placed by hand, opening upwards when there's
 * no room below. Inside the page, a list or column that hides its overflow
 * would cut the menu off.
 */
export default function Dropdown({
  label,
  buttonContent,
  buttonClassName,
  menuClassName,
  align = "start",
  children,
}: {
  label: string;
  buttonContent: ReactNode;
  buttonClassName?: string;
  menuClassName?: string;
  align?: "start" | "end";
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const pathname = usePathname();
  const [position, setPosition] = useState<ReturnType<typeof placeEditorPopover> | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const focusFirstItem = useRef(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuId = useId();
  // A menu opened on one route never stays open on the next.
  const isOpen = open && openedAt === pathname;

  const place = useCallback(() => {
    const button = buttonRef.current?.getBoundingClientRect();
    const menu = menuRef.current;
    if (!button || !menu) return;

    setPosition(placeEditorPopover(
      {
        left: align === "end" ? button.right - menu.offsetWidth : button.left,
        top: button.top,
        bottom: button.bottom,
      },
      { width: menu.offsetWidth, height: menu.scrollHeight + 2 },
      { width: window.innerWidth, height: window.innerHeight },
    ));
  }, [align]);

  useLayoutEffect(() => {
    if (isOpen) place();
  }, [isOpen, place]);

  // Only once it's placed: an invisible menu can't take focus.
  useLayoutEffect(() => {
    if (!isOpen || !position || !focusFirstItem.current) return;
    focusFirstItem.current = false;
    menuRef.current?.querySelector<HTMLElement>(".menu-item")?.focus({ preventScroll: true });
  }, [isOpen, position]);

  useEffect(() => {
    if (!isOpen) return;

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [isOpen, place]);

  function close() {
    setOpen(false);
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => {
          setPosition(null);
          setOpenedAt(pathname);
          setOpen((value) => !value || openedAt !== pathname);
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown") return;
          event.preventDefault();
          focusFirstItem.current = true;
          setPosition(null);
          setOpenedAt(pathname);
          setOpen(true);
        }}
        className={buttonClassName}
      >
        {buttonContent}
      </button>

      {isOpen && createPortal(
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={(event) => {
            if (event.key === "Tab") {
              close();
              buttonRef.current?.focus();
              return;
            }
            if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
            const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(".menu-item"));
            if (!items.length) return;
            event.preventDefault();
            const index = items.indexOf(document.activeElement as HTMLElement);
            const next = (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
            items[next]?.focus();
          }}
          style={{
            top: position?.top ?? 0,
            left: position?.left ?? 0,
            maxHeight: position?.maxHeight,
            visibility: position ? "visible" : "hidden",
          }}
          className={cn("menu fixed z-[100] overflow-y-auto", position && "animate-pop-in", menuClassName)}
        >
          {children(close)}
        </div>,
        document.body,
      )}
    </>
  );
}
