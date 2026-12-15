"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import Modal from "@/components/modal";
import { cn } from "@/lib/utils";

/*
 * App-wide feedback: toasts for "saved" / "failed" messages, and in-app
 * confirm and text-prompt dialogs in place of the browser's own pop-ups.
 * Both are module-level stores rendered by <FeedbackHost />, which the app
 * shell mounts once, so any client component can call them directly.
 */

type ToastTone = "success" | "error" | "info";

type ToastItem = {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
  leaving: boolean;
};

type ToastOptions = { description?: string; duration?: number };

const TOAST_LIMIT = 4;
const TOAST_EXIT_MS = 180;
const DEFAULT_DURATION: Record<ToastTone, number> = { success: 3500, info: 4500, error: 7000 };

let toastItems: ToastItem[] = [];
let nextToastId = 1;
const toastTimers = new Map<number, number>();
const toastListeners = new Set<() => void>();
const noToasts: ToastItem[] = [];

function emitToasts() {
  for (const listener of toastListeners) listener();
}

function subscribeToToasts(listener: () => void) {
  toastListeners.add(listener);
  return () => toastListeners.delete(listener);
}

function scheduleToast(id: number, duration: number) {
  window.clearTimeout(toastTimers.get(id));
  toastTimers.set(id, window.setTimeout(() => dismissToast(id), duration));
}

function dismissToast(id: number) {
  window.clearTimeout(toastTimers.get(id));
  toastTimers.delete(id);
  if (!toastItems.some((item) => item.id === id && !item.leaving)) return;

  toastItems = toastItems.map((item) => (item.id === id ? { ...item, leaving: true } : item));
  emitToasts();
  window.setTimeout(() => {
    toastItems = toastItems.filter((item) => item.id !== id);
    emitToasts();
  }, TOAST_EXIT_MS);
}

function showToast(tone: ToastTone, title: string, options: ToastOptions = {}) {
  if (typeof window === "undefined") return 0;
  const duration = options.duration ?? DEFAULT_DURATION[tone];

  // The same message twice in a row just restarts the visible one.
  const repeat = toastItems.find(
    (item) => !item.leaving && item.tone === tone && item.title === title && item.description === options.description,
  );
  if (repeat) {
    scheduleToast(repeat.id, duration);
    return repeat.id;
  }

  const id = nextToastId++;
  toastItems = [...toastItems, { id, tone, title, description: options.description, leaving: false }];
  const overflow = toastItems.filter((item) => !item.leaving).length - TOAST_LIMIT;
  if (overflow > 0) {
    for (const item of toastItems.filter((entry) => !entry.leaving).slice(0, overflow)) dismissToast(item.id);
  }
  emitToasts();
  scheduleToast(id, duration);
  return id;
}

export const toast = {
  success: (title: string, options?: ToastOptions) => showToast("success", title, options),
  error: (title: string, options?: ToastOptions) => showToast("error", title, options),
  info: (title: string, options?: ToastOptions) => showToast("info", title, options),
  dismiss: dismissToast,
};

type ConfirmOptions = {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
};

type PromptOptions = {
  title: string;
  description?: ReactNode;
  label: string;
  initialValue?: string;
  placeholder?: string;
  confirmLabel?: string;
};

type DialogRequest =
  | ({ id: number; kind: "confirm"; resolve: (value: boolean) => void } & ConfirmOptions)
  | ({ id: number; kind: "prompt"; resolve: (value: string | null) => void } & PromptOptions);

let dialogQueue: DialogRequest[] = [];
let nextDialogId = 1;
let mountedHosts = 0;
const dialogListeners = new Set<() => void>();
const noDialogs: DialogRequest[] = [];

function emitDialogs() {
  for (const listener of dialogListeners) listener();
}

function subscribeToDialogs(listener: () => void) {
  dialogListeners.add(listener);
  return () => dialogListeners.delete(listener);
}

function plainText(value: ReactNode) {
  return typeof value === "string" ? value : "";
}

/** Asks a yes/no question in an in-app dialog. Resolves false when dismissed. */
export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  if (mountedHosts === 0) {
    return Promise.resolve(window.confirm([options.title, plainText(options.description)].filter(Boolean).join("\n\n")));
  }

  return new Promise((resolve) => {
    dialogQueue = [...dialogQueue, { ...options, id: nextDialogId++, kind: "confirm", resolve }];
    emitDialogs();
  });
}

/** Asks for one line of text in an in-app dialog. Resolves null when dismissed. */
export function promptDialog(options: PromptOptions): Promise<string | null> {
  if (mountedHosts === 0) {
    return Promise.resolve(window.prompt(options.label, options.initialValue ?? ""));
  }

  return new Promise((resolve) => {
    dialogQueue = [...dialogQueue, { ...options, id: nextDialogId++, kind: "prompt", resolve }];
    emitDialogs();
  });
}

function settleDialog(id: number, value: boolean | string | null) {
  const request = dialogQueue.find((item) => item.id === id);
  if (!request) return;

  dialogQueue = dialogQueue.filter((item) => item.id !== id);
  emitDialogs();
  if (request.kind === "confirm") request.resolve(value === true);
  else request.resolve(typeof value === "string" ? value : null);
}

const toneStyles: Record<ToastTone, { icon: typeof Info; className: string }> = {
  success: { icon: CheckCircle2, className: "text-emerald-400" },
  error: { icon: XCircle, className: "text-red-400" },
  info: { icon: Info, className: "text-sky-400" },
};

function Toasts() {
  const items = useSyncExternalStore(subscribeToToasts, () => toastItems, () => noToasts);

  function pause() {
    for (const id of toastTimers.keys()) window.clearTimeout(toastTimers.get(id));
  }

  function resume() {
    for (const item of toastItems) if (!item.leaving) scheduleToast(item.id, 2500);
  }

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[120] flex flex-col items-center gap-2 p-4 sm:inset-x-auto sm:right-0 sm:items-end sm:p-5"
      onMouseEnter={pause}
      onMouseLeave={resume}
    >
      {items.map((item) => {
        const { icon: Icon, className } = toneStyles[item.tone];
        return (
          <div
            key={item.id}
            role={item.tone === "error" ? "alert" : "status"}
            className={cn("toast", `toast-${item.tone}`, item.leaving ? "animate-toast-out" : "animate-toast-in")}
          >
            <Icon className={cn("mt-px h-5 w-5 shrink-0", className)} />
            <div className="min-w-0 flex-1">
              <p className="text-[0.9375rem] font-medium leading-snug text-fg">{item.title}</p>
              {item.description && <p className="mt-0.5 text-sm leading-snug text-fg-2">{item.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              aria-label="Dismiss"
              className="-my-1 -mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-fg-3 transition-colors hover:bg-surface-3 hover:text-fg"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

function PromptField({ request }: { request: Extract<DialogRequest, { kind: "prompt" }> }) {
  const [value, setValue] = useState(request.initialValue ?? "");

  return (
    <Modal
      open
      as="form"
      size="sm"
      title={request.title}
      description={request.description}
      onClose={() => settleDialog(request.id, null)}
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        settleDialog(request.id, value);
      }}
      footer={
        <>
          <button type="button" onClick={() => settleDialog(request.id, null)} className="btn btn-ghost">
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {request.confirmLabel ?? "Save"}
          </button>
        </>
      }
    >
      <label htmlFor={`prompt-${request.id}`} className="label">
        {request.label}
      </label>
      <input
        id={`prompt-${request.id}`}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={request.placeholder}
        className="field"
      />
    </Modal>
  );
}

function Dialogs() {
  const queue = useSyncExternalStore(subscribeToDialogs, () => dialogQueue, () => noDialogs);
  const request = queue[0];
  if (!request) return null;

  if (request.kind === "prompt") return <PromptField key={request.id} request={request} />;

  const danger = request.tone === "danger";
  return (
    <Modal
      key={request.id}
      open
      size="sm"
      title={
        <span className="flex items-center gap-2.5">
          {danger && <AlertTriangle className="h-5 w-5 shrink-0 text-red-400" />}
          {request.title}
        </span>
      }
      description={request.description}
      onClose={() => settleDialog(request.id, false)}
      footer={
        <>
          <button
            type="button"
            onClick={() => settleDialog(request.id, false)}
            className="btn btn-ghost"
            data-autofocus={danger ? "" : undefined}
          >
            {request.cancelLabel ?? "Cancel"}
          </button>
          <button
            type="button"
            onClick={() => settleDialog(request.id, true)}
            className={danger ? "btn btn-danger-solid" : "btn btn-primary"}
            data-autofocus={danger ? undefined : ""}
          >
            {request.confirmLabel ?? "Confirm"}
          </button>
        </>
      }
    />
  );
}

/** Renders toasts and queued dialogs. Mount once, in the app shell. */
export default function FeedbackHost() {
  useEffect(() => {
    mountedHosts += 1;
    return () => {
      mountedHosts -= 1;
    };
  }, []);

  return (
    <>
      <Toasts />
      <Dialogs />
    </>
  );
}
