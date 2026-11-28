"use client";

import Link from "next/link";
import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "dark" | "danger";
type Size = "md" | "lg" | "xl";

const variants: Record<Variant, string> = {
  primary:
    "bg-saffron text-white shadow-glow hover:brightness-[1.05] active:brightness-95 disabled:opacity-60 disabled:shadow-none",
  secondary:
    "bg-white text-ink border-2 border-marigold-200 hover:border-marigold-400 hover:bg-marigold-50 shadow-soft disabled:opacity-60",
  ghost: "bg-transparent text-ink hover:bg-marigold-100/60 disabled:opacity-50",
  dark: "bg-ink text-white hover:bg-ink-soft shadow-soft disabled:opacity-60",
  danger: "bg-red-600 text-white hover:bg-red-700 shadow-soft disabled:opacity-60",
};

const sizes: Record<Size, string> = {
  md: "min-h-[52px] px-5 text-base rounded-2xl gap-2",
  lg: "min-h-[60px] px-7 text-lg rounded-2xl gap-3",
  xl: "min-h-[72px] px-9 text-xl rounded-3xl gap-3",
};

const base =
  "inline-flex items-center justify-center font-semibold tracking-tight transition-all duration-200 select-none disabled:cursor-not-allowed";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "lg", loading, icon, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(base, variants[variant], sizes[size], className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Loader2 className="h-6 w-6 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
});

export function LinkButton({
  href,
  variant = "primary",
  size = "lg",
  icon,
  className,
  children,
  external,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
  external?: boolean;
}) {
  const cls = cn(base, variants[variant], sizes[size], className);
  if (external)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {icon}
        {children}
      </a>
    );
  return (
    <Link href={href} className={cls}>
      {icon}
      {children}
    </Link>
  );
}

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("relative rounded-3xl border border-white/80 bg-white/80 shadow-card backdrop-blur-sm", className)}
      {...rest}
    />
  );
}

export function Container({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("relative z-10 mx-auto w-full max-w-6xl px-5 sm:px-8", className)} {...rest} />;
}

type Tone = "green" | "amber" | "blue" | "red" | "stone";
const tones: Record<Tone, string> = {
  green: "bg-leaf-100 text-leaf-700 ring-leaf-500/20",
  amber: "bg-marigold-100 text-marigold-800 ring-marigold-500/20",
  blue: "bg-calm-100 text-calm-700 ring-calm-500/20",
  red: "bg-red-100 text-red-700 ring-red-500/20",
  stone: "bg-stone-100 text-stone-700 ring-stone-500/20",
};

export function Badge({ tone = "stone", className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-2xl", className)} aria-hidden />;
}

export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <div role="status" className={cn("flex items-center justify-center gap-3 text-ink-mute", className)}>
      <Loader2 className="h-7 w-7 animate-spin text-marigold-600" aria-hidden />
      {label && <span className="text-lg">{label}</span>}
    </div>
  );
}

export function SectionHeading({ eyebrow, title, subtitle, center }: { eyebrow?: string; title: string; subtitle?: string; center?: boolean }) {
  return (
    <div className={cn("max-w-3xl", center && "mx-auto text-center")}>
      {eyebrow && (
        <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-marigold-700">{eyebrow}</p>
      )}
      <h2 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-ink sm:text-5xl">{title}</h2>
      {subtitle && <p className="mt-4 text-xl text-ink-soft">{subtitle}</p>}
    </div>
  );
}
