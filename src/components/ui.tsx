import Link from "@/components/app-link";
import type { ComponentType, CSSProperties, ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, ChevronLeft, Info } from "lucide-react";
import { cn } from "@/lib/utils";

type IconType = ComponentType<{ className?: string }>;

export function PageHeader({
  title,
  description,
  actions,
  back,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-6", className)}>
      {back && (
        <Link
          href={back.href}
          className="mb-3 inline-flex items-center gap-1 text-sm text-fg-2 transition-colors hover:text-fg"
        >
          <ChevronLeft className="h-4 w-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] font-semibold leading-tight tracking-[-0.015em] text-fg">
            {title}
          </h1>
          {description && (
            <p className="mt-1.5 max-w-2xl text-[0.9375rem] leading-relaxed text-fg-2">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  );
}

export function SectionHeading({
  title,
  count,
  description,
  action,
  className,
}: {
  title: ReactNode;
  count?: number;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-3 flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="flex items-baseline gap-2 text-base font-semibold text-fg">
          {title}
          {typeof count === "number" && (
            <span className="text-sm font-normal text-fg-3">{count}</span>
          )}
        </h2>
        {description && <p className="mt-0.5 text-sm text-fg-3">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: IconType;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-10 text-center", className)}>
      {Icon && (
        <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-fg-3">
          <Icon className="h-5 w-5" />
        </span>
      )}
      <p className="text-[0.9375rem] font-medium text-fg">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-fg-3">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Inline figures separated by hairlines: one strip instead of a row of cards. */
export function StatStrip({
  items,
  className,
}: {
  items: Array<{ label: string; value: ReactNode; href?: string; detail?: ReactNode }>;
  className?: string;
}) {
  return (
    <dl
      className={cn(
        "panel grid grid-cols-2 overflow-hidden sm:grid-cols-[repeat(var(--stat-cols),minmax(0,1fr))]",
        className,
      )}
      style={{ "--stat-cols": items.length } as CSSProperties}
    >
      {items.map((item, index) => {
        const content = (
          <>
            <dt className="text-sm text-fg-2">{item.label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-fg">
              {item.value}
            </dd>
            {item.detail && <dd className="mt-0.5 truncate text-[0.8125rem] text-fg-3">{item.detail}</dd>}
          </>
        );
        const cellClass = cn(
          "min-w-0 px-5 py-4",
          index % 2 === 1 && "border-l border-line",
          index >= 2 && "border-t border-line sm:border-t-0",
          index > 0 && "sm:border-l sm:border-line",
          // An odd one out on the two-column phone grid takes the whole row.
          index === items.length - 1 && index % 2 === 0 && "col-span-2 sm:col-span-1",
        );

        return item.href ? (
          <Link
            key={item.label}
            href={item.href}
            className={cn(cellClass, "block transition-colors hover:bg-surface-2")}
          >
            {content}
          </Link>
        ) : (
          <div key={item.label} className={cellClass}>
            {content}
          </div>
        );
      })}
    </dl>
  );
}

export function DetailList({
  items,
  className,
}: {
  items: Array<{ label: string; value: ReactNode }>;
  className?: string;
}) {
  return (
    <dl className={cn("space-y-2.5 text-sm", className)}>
      {items.map((item) => (
        <div key={item.label} className="flex items-baseline justify-between gap-4">
          <dt className="shrink-0 text-fg-3">{item.label}</dt>
          <dd className="min-w-0 truncate text-right text-fg">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const noticeIcons = {
  neutral: Info,
  error: AlertCircle,
  warning: AlertTriangle,
  success: CheckCircle2,
};

/** Inline message with an icon: errors, warnings and confirmations in context. */
export function Notice({
  tone = "neutral",
  title,
  children,
  className,
}: {
  tone?: "neutral" | "error" | "warning" | "success";
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const Icon = noticeIcons[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "animate-fade-up flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm leading-relaxed",
        tone === "error" && "border-red-500/30 bg-red-500/10 text-red-100",
        tone === "warning" && "border-amber-500/30 bg-amber-500/10 text-amber-100",
        tone === "success" && "border-emerald-500/25 bg-emerald-500/10 text-emerald-100",
        tone === "neutral" && "border-line bg-surface text-fg-2",
        className,
      )}
    >
      <Icon
        className={cn(
          "mt-0.5 h-4 w-4 shrink-0",
          tone === "error" && "text-red-400",
          tone === "warning" && "text-amber-400",
          tone === "success" && "text-emerald-400",
          tone === "neutral" && "text-fg-3",
        )}
      />
      <div className="min-w-0">
        {title && <p className="font-medium">{title}</p>}
        {children}
      </div>
    </div>
  );
}
