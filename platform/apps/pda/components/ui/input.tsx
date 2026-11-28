"use client";

import { forwardRef } from "react";
import { cn } from "@/lib/cn";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  icon?: React.ReactNode;
  trailing?: React.ReactNode;
  inputSize?: "md" | "lg" | "xl";
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { icon, trailing, className, inputSize = "md", ...rest },
  ref,
) {
  const h = inputSize === "xl" ? "h-16 text-lg" : inputSize === "lg" ? "h-12 text-[15px]" : "h-10 text-sm";
  return (
    <div
      className={cn(
        "group relative flex items-center rounded-[10px] border border-line bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all focus-within:border-brand-500 focus-within:shadow-ring",
        inputSize === "xl" && "rounded-2xl",
        className,
      )}
    >
      {icon && <span className="pointer-events-none pl-3 text-ink-faint group-focus-within:text-brand-600">{icon}</span>}
      <input
        ref={ref}
        className={cn(
          "w-full bg-transparent px-3 text-ink placeholder:text-ink-faint focus:outline-none focus-visible:shadow-none",
          h,
        )}
        {...rest}
      />
      {trailing && <span className="pr-2">{trailing}</span>}
    </div>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...rest }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(
          "min-h-[96px] w-full resize-y rounded-[10px] border border-line bg-white px-3 py-2.5 text-sm text-ink shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all placeholder:text-ink-faint focus:border-brand-500 focus:shadow-ring focus:outline-none focus-visible:shadow-ring",
          className,
        )}
        {...rest}
      />
    );
  },
);

export function Label({ children, htmlFor, hint }: { children: React.ReactNode; htmlFor?: string; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between text-[13px] font-semibold text-ink-soft">
      <span>{children}</span>
      {hint && <span className="text-[12px] font-medium text-ink-faint">{hint}</span>}
    </label>
  );
}
