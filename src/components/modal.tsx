"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Centered dialog with a dimmed backdrop. Closes on Escape and backdrop click,
 * and returns focus to whatever had it before opening. Rendered into <body>, so
 * a form dialog never ends up nested inside the page's own form.
 */
export default function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  as = "div",
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  as?: "div" | "form";
  onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  const titleId = useId();
  const divRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const previous = document.activeElement as HTMLElement | null;
    const panel = formRef.current ?? divRef.current;
    // data-autofocus picks a button; otherwise the first field gets focus.
    const firstField = panel?.querySelector<HTMLElement>("[data-autofocus], [autofocus], input, textarea, select");
    (firstField ?? panel)?.focus({ preventScroll: true });

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      previous?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  const panelProps = {
    role: "dialog",
    "aria-modal": true,
    "aria-labelledby": titleId,
    tabIndex: -1,
    className: cn(
      "dialog animate-pop-in relative z-[91] my-8 w-full outline-none",
      size === "sm" && "max-w-md",
      size === "md" && "max-w-lg",
      size === "lg" && "max-w-2xl",
    ),
  } as const;

  const body = (
    <>
      <div className="flex items-start justify-between gap-4 px-5 pb-2 pt-5">
        <div className="min-w-0">
          <h2 id={titleId} className="text-lg font-semibold text-fg">
            {title}
          </h2>
          {description && <p className="mt-1 text-sm text-fg-2">{description}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="btn btn-ghost btn-icon btn-sm -mr-1.5 -mt-1 shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      {children != null && <div className="px-5 py-3">{children}</div>}
      {footer && (
        <div className={cn("flex flex-wrap justify-end gap-2 px-5 pb-5", children != null ? "pt-2" : "pt-4")}>{footer}</div>
      )}
    </>
  );

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto p-4 sm:items-center">
      <div className="dialog-backdrop animate-fade-in" aria-hidden onClick={onClose} />
      {as === "form" ? (
        <form ref={formRef} onSubmit={onSubmit} {...panelProps}>
          {body}
        </form>
      ) : (
        <div ref={divRef} {...panelProps}>
          {body}
        </div>
      )}
    </div>,
    document.body,
  );
}
