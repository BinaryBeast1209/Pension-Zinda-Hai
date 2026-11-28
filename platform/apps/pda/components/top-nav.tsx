"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Building2, ChevronDown, LogOut, Menu, Search, ShieldCheck, X } from "lucide-react";
import { Wordmark } from "@/components/logo";
import { CommandPalette } from "@/components/command-palette";
import { useSession } from "@/lib/session";
import { initials } from "@/lib/format";
import { cn } from "@/lib/cn";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/pensioners", label: "Pensioners" },
  { href: "/verify", label: "Verify" },
  { href: "/disbursement", label: "Disbursement" },
];

export function TopNav() {
  const pathname = usePathname();
  const { user, signOut } = useSession();
  const [palette, setPalette] = useState(false);
  const [menu, setMenu] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    const onScroll = () => setScrolled(window.scrollY > 4);
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("mousedown", onClick);
    };
  }, []);

  useEffect(() => setMobile(false), [pathname]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-50 border-b bg-white/80 backdrop-blur-xl transition-all",
          scrolled ? "border-line shadow-[0_1px_0_rgba(15,23,42,0.02),0_8px_24px_-16px_rgba(15,23,42,0.18)]" : "border-transparent",
        )}
      >
        <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-6 px-4 sm:px-6">
          <Link href="/dashboard" className="shrink-0">
            <Wordmark />
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={cn(
                  "relative rounded-lg px-3 py-2 text-[13.5px] font-semibold transition-colors",
                  isActive(n.href) ? "text-ink" : "text-ink-muted hover:text-ink",
                )}
              >
                {isActive(n.href) && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-lg bg-slate-100"
                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  />
                )}
                <span className="relative">{n.label}</span>
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => setPalette(true)}
              className="group hidden h-9 items-center gap-2 rounded-[10px] border border-line bg-white pl-3 pr-1.5 text-[13px] text-ink-faint shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-slate-300 hover:text-ink-muted sm:flex"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="w-40 text-left lg:w-52">Look up certificate…</span>
              <kbd className="rounded-md border border-line bg-slate-50 px-1.5 py-0.5 font-mono text-[10.5px] text-ink-muted">
                ⌘K
              </kbd>
            </button>

            <span className="hidden items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50/70 py-1 pl-1.5 pr-3 text-[12.5px] font-semibold text-brand-800 lg:flex">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-brand-700 ring-1 ring-brand-100">
                <Building2 className="h-3 w-3" />
              </span>
              <span className="max-w-[220px] truncate">{user.org}</span>
            </span>

            <div ref={menuRef} className="relative">
              <button
                onClick={() => setMenu((m) => !m)}
                className="flex items-center gap-1.5 rounded-full p-0.5 pr-1.5 transition hover:bg-slate-100"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-slate-800 to-slate-950 text-[12px] font-bold text-white ring-2 ring-white">
                  {initials(user.name)}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-ink-faint" />
              </button>
              <AnimatePresence>
                {menu && (
                  <motion.div
                    initial={{ opacity: 0, y: -4, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 top-11 w-72 overflow-hidden rounded-xl border border-line bg-white shadow-pop"
                  >
                    <div className="border-b border-line-soft p-4">
                      <p className="text-sm font-bold text-ink">{user.name}</p>
                      <p className="text-[12.5px] text-ink-muted">{user.email}</p>
                      <div className="mt-3 flex items-center gap-1.5 text-[12px] font-semibold text-brand-700">
                        <ShieldCheck className="h-3.5 w-3.5" /> Disbursing officer
                      </div>
                      <p className="mt-1 text-[12px] text-ink-muted">{user.org}</p>
                    </div>
                    <button
                      onClick={signOut}
                      className="flex w-full items-center gap-2 px-4 py-3 text-sm font-semibold text-ink-soft transition hover:bg-slate-50 hover:text-rose-600"
                    >
                      <LogOut className="h-4 w-4" /> Sign out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              className="rounded-lg p-2 text-ink-muted hover:bg-slate-100 md:hidden"
              onClick={() => setMobile((m) => !m)}
              aria-label="Menu"
            >
              {mobile ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobile && (
            <motion.nav
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-line-soft bg-white md:hidden"
            >
              <div className="flex flex-col p-3">
                {NAV.map((n) => (
                  <Link
                    key={n.href}
                    href={n.href}
                    className={cn(
                      "rounded-lg px-3 py-2.5 text-sm font-semibold",
                      isActive(n.href) ? "bg-slate-100 text-ink" : "text-ink-muted",
                    )}
                  >
                    {n.label}
                  </Link>
                ))}
                <button
                  onClick={() => setPalette(true)}
                  className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-brand-700"
                >
                  <Search className="h-4 w-4" /> Quick lookup
                </button>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </>
  );
}
