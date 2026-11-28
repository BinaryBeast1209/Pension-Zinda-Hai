"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/cn";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  dot?: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  layoutId = "seg",
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (v: T) => void;
  layoutId?: string;
}) {
  return (
    <div className="scrollbar-thin inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-line bg-slate-100/70 p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative flex h-8 shrink-0 items-center gap-2 rounded-lg px-3 text-[13px] font-semibold transition-colors",
              active ? "text-ink" : "text-ink-muted hover:text-ink",
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-lg bg-white shadow-[0_1px_2px_rgba(15,23,42,0.08),0_0_0_1px_rgba(15,23,42,0.04)]"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative flex items-center gap-2">
              {o.dot && <span className="h-1.5 w-1.5 rounded-full" style={{ background: o.dot }} />}
              {o.label}
              {o.count !== undefined && (
                <span className={cn("tnum font-mono text-[11px]", active ? "text-ink-muted" : "text-ink-faint")}>
                  {o.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
