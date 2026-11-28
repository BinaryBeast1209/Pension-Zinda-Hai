"use client";

import { forwardRef } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "subtle";
type Size = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variants: Record<Variant, string> = {
  primary:
    "text-white bg-gradient-to-b from-brand-600 to-brand-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_1px_2px_rgba(4,120,87,0.35),0_4px_12px_-4px_rgba(4,120,87,0.45)] hover:from-brand-500 hover:to-brand-700 active:translate-y-px",
  secondary:
    "bg-white text-ink border border-line shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:border-slate-300 hover:bg-slate-50 active:translate-y-px",
  ghost: "text-ink-soft hover:bg-slate-100 hover:text-ink",
  subtle: "bg-brand-50 text-brand-800 hover:bg-brand-100",
  danger:
    "text-white bg-gradient-to-b from-rose-500 to-rose-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_1px_2px_rgba(225,29,72,0.35)] hover:from-rose-500 hover:to-rose-700 active:translate-y-px",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-[10px]",
  lg: "h-12 px-5 text-[15px] gap-2 rounded-xl",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, leftIcon, rightIcon, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex select-none items-center justify-center whitespace-nowrap font-semibold tracking-[-0.01em] transition-all duration-150 disabled:pointer-events-none disabled:opacity-55",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </button>
  );
});
