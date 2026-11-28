"use client";

import {
  forwardRef,
  useEffect,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, X } from "lucide-react";
import { cn, initials } from "@/lib/utils";

/* ---------------- Button ---------------- */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "outline" | "success";
type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-gradient text-white shadow-glow hover:brightness-110 active:brightness-95 disabled:opacity-50 bg-[length:200%_200%] animate-gradient-x",
  secondary: "bg-white/[0.06] text-slate-100 border border-white/10 hover:bg-white/[0.1] hover:border-white/20",
  ghost: "text-slate-300 hover:bg-white/[0.06] hover:text-white",
  outline: "border border-white/15 text-slate-200 hover:border-indigo-400/60 hover:text-white hover:bg-indigo-500/10",
  danger: "bg-rose-500/90 text-white hover:bg-rose-500 shadow-[0_8px_30px_-10px_rgba(244,63,94,0.7)]",
  success: "bg-emerald-500/90 text-white hover:bg-emerald-500 shadow-[0_8px_30px_-10px_rgba(16,185,129,0.7)]",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-xl",
  lg: "h-12 px-6 text-[15px] gap-2.5 rounded-xl",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, icon, className, children, disabled, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60 disabled:cursor-not-allowed disabled:opacity-50",
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
});

/* ---------------- Card ---------------- */

export function Card({
  title,
  subtitle,
  action,
  children,
  className,
  bodyClassName,
  icon,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
  bodyClassName?: string;
  icon?: ReactNode;
}) {
  return (
    <section className={cn("glass relative overflow-hidden", className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {icon && (
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-indigo-300">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              {title && <h3 className="truncate text-[15px] font-semibold text-white">{title}</h3>}
              {subtitle && <p className="mt-0.5 text-[13px] text-slate-400">{subtitle}</p>}
            </div>
          </div>
          {action}
        </header>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

/* ---------------- Badge ---------------- */

export type Tone = "neutral" | "indigo" | "cyan" | "emerald" | "amber" | "rose" | "violet" | "slate";

const TONES: Record<Tone, string> = {
  neutral: "bg-white/[0.06] text-slate-300 border-white/10",
  slate: "bg-slate-500/10 text-slate-400 border-slate-500/20",
  indigo: "bg-indigo-500/10 text-indigo-300 border-indigo-400/25",
  cyan: "bg-cyan-500/10 text-cyan-300 border-cyan-400/25",
  emerald: "bg-emerald-500/10 text-emerald-300 border-emerald-400/25",
  amber: "bg-amber-500/10 text-amber-300 border-amber-400/25",
  rose: "bg-rose-500/10 text-rose-300 border-rose-400/25",
  violet: "bg-violet-500/10 text-violet-300 border-violet-400/25",
};

const DOT: Record<Tone, string> = {
  neutral: "bg-slate-400",
  slate: "bg-slate-500",
  indigo: "bg-indigo-400",
  cyan: "bg-cyan-400",
  emerald: "bg-emerald-400",
  amber: "bg-amber-400",
  rose: "bg-rose-400",
  violet: "bg-violet-400",
};

export function Badge({
  tone = "neutral",
  children,
  dot,
  pulse,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  dot?: boolean;
  pulse?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11.5px] font-medium",
        TONES[tone],
        className
      )}
    >
      {dot && <StatusDot tone={tone} pulse={pulse} />}
      {children}
    </span>
  );
}

export function StatusDot({ tone = "emerald", pulse, className }: { tone?: Tone; pulse?: boolean; className?: string }) {
  return (
    <span className={cn("relative inline-flex h-2 w-2", className)}>
      {pulse && <span className={cn("absolute inset-0 rounded-full animate-pulse-ring", DOT[tone])} />}
      <span className={cn("relative inline-flex h-2 w-2 rounded-full shadow-[0_0_10px_currentColor]", DOT[tone])} />
    </span>
  );
}

/* ---------------- Form fields ---------------- */

const fieldBase =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-indigo-400/60 focus:bg-white/[0.05] focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean; leading?: ReactNode }>(
  function Input({ className, invalid, leading, ...rest }, ref) {
    if (leading) {
      return (
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">{leading}</span>
          <input ref={ref} className={cn(fieldBase, "h-10 pl-9", invalid && "border-rose-400/60", className)} {...rest} />
        </div>
      );
    }
    return <input ref={ref} className={cn(fieldBase, "h-10", invalid && "border-rose-400/60", className)} {...rest} />;
  }
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(function Select(
  { className, invalid, children, ...rest },
  ref
) {
  return (
    <select
      ref={ref}
      className={cn(fieldBase, "h-10 appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9", invalid && "border-rose-400/60", className)}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2'><path d='m6 9 6 6 6-6'/></svg>\")",
      }}
      {...rest}
    >
      {children}
    </select>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  function Textarea({ className, invalid, ...rest }, ref) {
    return <textarea ref={ref} className={cn(fieldBase, "min-h-[96px] py-2.5", invalid && "border-rose-400/60", className)} {...rest} />;
  }
);

export function Field({
  label,
  hint,
  error,
  children,
  className,
  required,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  className?: string;
  required?: boolean;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 flex items-center gap-1 text-[13px] font-medium text-slate-300">
        {label}
        {required && <span className="text-indigo-300">*</span>}
      </span>
      {children}
      {error ? (
        <span className="mt-1.5 block text-xs text-rose-300">{error}</span>
      ) : hint ? (
        <span className="mt-1.5 block text-xs text-slate-500">{hint}</span>
      ) : null}
    </label>
  );
}

/* ---------------- Modal ---------------- */

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-ink-950/70 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            className={cn(
              "glass-strong relative w-full overflow-hidden",
              size === "sm" && "max-w-md",
              size === "md" && "max-w-xl",
              size === "lg" && "max-w-3xl"
            )}
          >
            <div className="absolute inset-x-0 top-0 h-px bg-brand-gradient opacity-60" />
            <div className="flex items-start justify-between gap-4 px-6 pt-5">
              <div>
                <h2 className="text-lg font-semibold text-white">{title}</h2>
                {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
              </div>
              <button onClick={onClose} className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto px-6 py-5">{children}</div>
            {footer && <div className="flex justify-end gap-2 border-t border-white/[0.06] bg-white/[0.02] px-6 py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- Tabs ---------------- */

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  layoutId = "tabs",
  className,
}: {
  tabs: { value: T; label: ReactNode; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  layoutId?: string;
  className?: string;
}) {
  return (
    <div className={cn("inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1", className)}>
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            onClick={() => onChange(t.value)}
            className={cn(
              "relative flex h-8 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition",
              active ? "text-white" : "text-slate-400 hover:text-slate-200"
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-lg border border-white/10 bg-white/[0.08]"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative">{t.label}</span>
            {t.count !== undefined && (
              <span className={cn("relative rounded-md px-1.5 text-[11px] tabular-nums", active ? "bg-indigo-500/30 text-indigo-100" : "bg-white/[0.06] text-slate-400")}>
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Misc ---------------- */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton h-4 w-full", className)} />;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-5 w-5 animate-spin text-indigo-300", className)} />;
}

export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="relative mb-5">
        <div className="absolute inset-0 rounded-full bg-indigo-500/20 blur-2xl" />
        <svg width="112" height="80" viewBox="0 0 112 80" fill="none" className="relative">
          <rect x="8" y="14" width="96" height="58" rx="12" stroke="url(#eg)" strokeOpacity="0.6" strokeDasharray="4 5" />
          <path d="M22 50c6-14 10-14 14 0s8 14 12 0 8-22 12 0 8 14 12 0 8-10 14 0" stroke="url(#eg)" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="92" cy="20" r="10" fill="#0D142B" stroke="url(#eg)" />
          {icon ? null : <path d="M88 20h8M92 16v8" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" />}
          <defs>
            <linearGradient id="eg" x1="0" y1="0" x2="112" y2="80">
              <stop stopColor="#6366F1" />
              <stop offset="1" stopColor="#22D3EE" />
            </linearGradient>
          </defs>
        </svg>
        {icon && <div className="absolute right-[10px] top-[10px] grid h-5 w-5 place-items-center text-cyan-300">{icon}</div>}
      </div>
      <p className="text-[15px] font-semibold text-white">{title}</p>
      {description && <p className="mt-1.5 max-w-sm text-sm text-slate-400">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-rose-400/20 bg-rose-500/[0.06] px-6 py-10 text-center">
      <p className="text-sm font-medium text-rose-200">Couldn’t load this data</p>
      <p className="max-w-md text-[13px] text-rose-200/70">{message}</p>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end"
    >
      <div>
        {eyebrow && <p className="label mb-2 text-indigo-300/80">{eyebrow}</p>}
        <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight text-white">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-slate-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </motion.div>
  );
}

const AVATAR_GRADIENTS = [
  "from-indigo-500 to-cyan-400",
  "from-violet-500 to-fuchsia-400",
  "from-emerald-500 to-cyan-400",
  "from-amber-500 to-rose-400",
  "from-sky-500 to-indigo-400",
];

export function Avatar({ name, size = 36, className }: { name: string; size?: number; className?: string }) {
  const idx = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_GRADIENTS.length;
  return (
    <div
      className={cn("grid shrink-0 place-items-center rounded-full bg-gradient-to-br font-semibold text-white ring-1 ring-white/20", AVATAR_GRADIENTS[idx], className)}
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.36) }}
    >
      {initials(name) || "?"}
    </div>
  );
}

export function ProgressBar({ value, className, tone = "brand" }: { value: number; className?: string; tone?: "brand" | "emerald" | "amber" | "rose" }) {
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]", className)}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${v * 100}%` }}
        transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
        className={cn(
          "h-full rounded-full",
          tone === "brand" && "bg-brand-gradient",
          tone === "emerald" && "bg-emerald-400",
          tone === "amber" && "bg-amber-400",
          tone === "rose" && "bg-rose-400"
        )}
      />
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-white/15 bg-white/[0.06] px-1 font-mono text-[10.5px] text-slate-400">
      {children}
    </kbd>
  );
}

export function Pagination({ page, size, total, onPage }: { page: number; size: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / Math.max(1, size)));
  const from = total === 0 ? 0 : (page - 1) * size + 1;
  const to = Math.min(total, page * size);
  return (
    <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-5 py-3 text-[13px] text-slate-400">
      <span>
        Showing <span className="text-slate-200">{from}</span>–<span className="text-slate-200">{to}</span> of{" "}
        <span className="text-slate-200">{total.toLocaleString("en-IN")}</span>
      </span>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <span className="tabular-nums">
          {page} / {pages}
        </span>
        <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}

/** Table primitives styled for dense, legible data. */
export const tableCls = {
  wrap: "overflow-x-auto",
  table: "w-full min-w-[720px] border-collapse text-left text-sm",
  th: "sticky top-0 z-[1] border-b border-white/[0.07] bg-ink-850/90 px-5 py-3 text-[11px] font-medium uppercase tracking-[0.12em] text-slate-500 backdrop-blur",
  tr: "group border-b border-white/[0.05] transition hover:bg-white/[0.025]",
  td: "px-5 py-3.5 align-middle text-slate-300",
};

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-3 p-5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-4">
          {Array.from({ length: cols }).map((__, j) => (
            <Skeleton key={j} className={cn("h-5", j === 0 ? "w-1/4" : "flex-1")} />
          ))}
        </div>
      ))}
    </div>
  );
}
