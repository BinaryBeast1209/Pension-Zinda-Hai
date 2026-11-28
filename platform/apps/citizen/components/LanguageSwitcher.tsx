"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Languages } from "lucide-react";
import type { Language } from "@pzh/api-client";
import { LANGUAGES } from "@/lib/i18n";
import { useLang } from "@/lib/providers";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({
  className,
  onChange,
  align = "right",
}: {
  className?: string;
  onChange?: (l: Language) => void;
  align?: "left" | "right";
}) {
  const { lang, setLang, t } = useLang();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const current = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t("lang.label")}
        className="flex min-h-[52px] items-center gap-2 rounded-2xl border-2 border-marigold-200 bg-white/90 px-4 text-base font-semibold text-ink shadow-soft transition hover:border-marigold-400"
      >
        <Languages className="h-5 w-5 text-marigold-600" aria-hidden />
        <span>{current.native}</span>
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className={cn(
              "absolute z-50 mt-2 w-60 overflow-hidden rounded-3xl border border-marigold-100 bg-white p-2 shadow-soft",
              align === "right" ? "right-0" : "left-0",
            )}
          >
            {LANGUAGES.map((l) => (
              <li key={l.code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={l.code === lang}
                  onClick={() => {
                    setLang(l.code);
                    onChange?.(l.code);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex min-h-[56px] w-full items-center justify-between rounded-2xl px-4 text-left text-lg transition",
                    l.code === lang ? "bg-marigold-50 font-bold text-marigold-800" : "hover:bg-stone-50",
                  )}
                >
                  <span>
                    {l.native}
                    {l.code !== "en" && <span className="ml-2 text-sm text-ink-mute">{l.label}</span>}
                  </span>
                  {l.code === lang && <Check className="h-5 w-5" aria-hidden />}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
