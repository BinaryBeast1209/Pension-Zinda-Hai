"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BadgeCheck, CornerDownLeft, LayoutGrid, Search, Users, Wallet } from "lucide-react";
import { cn } from "@/lib/cn";
import { isLikelyCertificate } from "@/lib/verify";

interface Item {
  id: string;
  label: string;
  hint: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQ("");
      setActive(0);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const go = (href: string) => () => {
      onClose();
      router.push(href);
    };
    const term = q.trim();
    const list: Item[] = [];
    if (term) {
      const looksCert = isLikelyCertificate(term) || /^https?:\/\//i.test(term);
      const verifyItem: Item = {
        id: "verify",
        label: `Verify certificate “${term}”`,
        hint: "Signature + validity check",
        icon: <BadgeCheck className="h-4 w-4" />,
        run: go(`/verify?c=${encodeURIComponent(term)}`),
      };
      const searchItem: Item = {
        id: "search",
        label: `Search pensioners for “${term}”`,
        hint: "Name, PPO number or account",
        icon: <Users className="h-4 w-4" />,
        run: go(`/pensioners?q=${encodeURIComponent(term)}`),
      };
      if (looksCert) list.push(verifyItem, searchItem);
      else list.push(searchItem, verifyItem);
    }
    const nav: Item[] = [
      { id: "dash", label: "Dashboard", hint: "Overview", icon: <LayoutGrid className="h-4 w-4" />, run: go("/dashboard") },
      { id: "pens", label: "Pensioners", hint: "Life-status register", icon: <Users className="h-4 w-4" />, run: go("/pensioners") },
      { id: "ver", label: "Verify a certificate", hint: "Scan QR or enter number", icon: <BadgeCheck className="h-4 w-4" />, run: go("/verify") },
      { id: "disb", label: "Disbursement runs", hint: "Monthly release", icon: <Wallet className="h-4 w-4" />, run: go("/disbursement") },
    ];
    const filtered = term ? nav.filter((n) => n.label.toLowerCase().includes(term.toLowerCase())) : nav;
    return [...list, ...filtered];
  }, [q, router, onClose]);

  useEffect(() => {
    if (active >= items.length) setActive(0);
  }, [items.length, active]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(items.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      items[active]?.run();
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]">
          <motion.div
            className="absolute inset-0 bg-slate-900/25 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 520, damping: 36 }}
            className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-white shadow-pop"
          >
            <div className="flex items-center gap-3 border-b border-line-soft px-4">
              <Search className="h-4 w-4 text-ink-faint" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Certificate number, PPO, name… or paste a QR link"
                className="h-14 w-full bg-transparent text-[15px] text-ink placeholder:text-ink-faint focus:outline-none focus-visible:shadow-none"
              />
              <kbd className="rounded-md border border-line bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">esc</kbd>
            </div>
            <ul className="max-h-[50vh] overflow-y-auto p-2">
              {items.map((it, i) => (
                <li key={it.id}>
                  <button
                    onMouseEnter={() => setActive(i)}
                    onClick={it.run}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                      i === active ? "bg-brand-50/80" : "hover:bg-slate-50",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-lg ring-1 ring-inset",
                        i === active ? "bg-white text-brand-700 ring-brand-200" : "bg-slate-50 text-ink-muted ring-line",
                      )}
                    >
                      {it.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{it.label}</span>
                      <span className="block text-[12px] text-ink-muted">{it.hint}</span>
                    </span>
                    {i === active ? (
                      <CornerDownLeft className="h-4 w-4 text-brand-600" />
                    ) : (
                      <ArrowRight className="h-4 w-4 text-ink-faint" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-line-soft bg-slate-50/70 px-4 py-2.5 text-[11.5px] text-ink-muted">
              <span>Quick certificate lookup</span>
              <span className="flex items-center gap-3">
                <span><kbd className="font-mono">↑↓</kbd> navigate</span>
                <span><kbd className="font-mono">↵</kbd> open</span>
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
