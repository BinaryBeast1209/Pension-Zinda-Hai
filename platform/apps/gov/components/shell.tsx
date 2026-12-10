"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  BadgeCheck,
  ChevronsLeft,
  ChevronsRight,
  ClipboardCheck,
  FileCheck2,
  LayoutDashboard,
  Radar,
  LogOut,
  Megaphone,
  PhoneCall,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  UserCog,
  CornerDownLeft,
  Server,
} from "lucide-react";
import type { Pensioner, Role } from "@pzh/api-client";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { useDebounced } from "@/lib/hooks";
import { cn, hasRole, ROLE_LABEL } from "@/lib/utils";
import { BrandLockup } from "./emblem";
import { Avatar, Kbd, StatusDot } from "./ui";
import { PensionerStatusBadge } from "./status";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  min: Role;
  section: "Operate" | "Assure" | "Admin";
}

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, min: "L1_OPERATOR", section: "Operate" },
  { href: "/pensioners", label: "Pensioners", icon: Users, min: "L1_OPERATOR", section: "Operate" },
  { href: "/calls", label: "Live calls", icon: PhoneCall, min: "L1_OPERATOR", section: "Operate" },
  { href: "/cases", label: "Review queue", icon: ClipboardCheck, min: "L1_OPERATOR", section: "Operate" },
  { href: "/fraud", label: "Fraud radar", icon: Radar, min: "L1_OPERATOR", section: "Operate" },
  { href: "/certificates", label: "Certificates", icon: FileCheck2, min: "L1_OPERATOR", section: "Assure" },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone, min: "L2_OFFICER", section: "Assure" },
  { href: "/audit", label: "Audit trail", icon: ShieldCheck, min: "L2_OFFICER", section: "Assure" },
  { href: "/officers", label: "Officers", icon: UserCog, min: "L3_MANAGER", section: "Admin" },
  { href: "/system", label: "System & integrations", icon: Server, min: "L1_OPERATOR", section: "Admin" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { officer, logout } = useAuth();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setCollapsed(window.localStorage.getItem("pzh_gov_sidebar") === "1" || window.innerWidth < 1100);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggle = () => {
    setCollapsed((c) => {
      window.localStorage.setItem("pzh_gov_sidebar", c ? "0" : "1");
      return !c;
    });
  };

  const items = NAV.filter((n) => hasRole(officer?.role, n.min));
  const sections = ["Operate", "Assure", "Admin"] as const;
  const crumb = NAV.find((n) => pathname.startsWith(n.href));

  return (
    <div className="relative z-10 flex min-h-screen">
      {/* Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 76 : 256 }}
        transition={{ type: "spring", stiffness: 300, damping: 32 }}
        className="sticky top-0 flex h-screen shrink-0 flex-col border-r border-slate-200 bg-white"
      >
        <div className={cn("flex h-16 items-center border-b border-slate-200", collapsed ? "justify-center px-2" : "px-5")}>
          <Link href="/dashboard">
            <BrandLockup collapsed={collapsed} />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {sections.map((sec) => {
            const secItems = items.filter((i) => i.section === sec);
            if (!secItems.length) return null;
            return (
              <div key={sec} className="mb-5">
                {!collapsed && <p className="label mb-2 px-3 text-[10px] text-slate-400">{sec}</p>}
                <ul className="space-y-0.5">
                  {secItems.map((item) => {
                    const active = pathname === item.href || pathname.startsWith(item.href + "/");
                    const Icon = item.icon;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          title={collapsed ? item.label : undefined}
                          className={cn(
                            "relative flex h-10 items-center gap-3 rounded-lg text-[13.5px] font-medium transition",
                            collapsed ? "justify-center" : "px-3",
                            active ? "font-semibold text-indigo-800" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                          )}
                        >
                          {active && (
                            <motion.span
                              layoutId="nav-active"
                              className="absolute inset-0 rounded-lg border border-indigo-200 bg-indigo-50"
                              transition={{ type: "spring", stiffness: 420, damping: 34 }}
                            />
                          )}
                          {active && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-brand-gradient" />}
                          <Icon className={cn("relative h-[18px] w-[18px] shrink-0", active && "text-indigo-800")} />
                          {!collapsed && <span className="relative truncate">{item.label}</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="mx-3 mb-3 rounded-xl border border-slate-200 bg-gradient-to-br from-indigo-500/10 to-cyan-500/5 p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-800">
              <StatusDot tone="emerald" pulse /> All systems operational
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">Data resident in India · AES-256 at rest · Audit chain sealed</p>
          </div>
        )}

        <button
          onClick={toggle}
          className="flex h-12 items-center justify-center gap-2 border-t border-slate-200 text-xs text-slate-500 transition hover:text-slate-900"
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> Collapse</>}
        </button>
      </motion.aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Official band, as on government MIS portals */}
        <div className="flex h-9 items-center justify-between gap-4 bg-[#0B2E5C] px-6 pt-1 text-[12px] text-white">
          <span className="truncate font-semibold tracking-wide">Pension Department · Life Certificate Monitoring System · National pilot</span>
          <span className="hidden shrink-0 text-white/80 md:inline">
            Demonstration console · not an official Government website ·{" "}
            {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
          </span>
        </div>
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-slate-200 bg-white px-6">
          <div className="hidden min-w-0 items-center gap-2 text-[13px] text-slate-500 lg:flex">
            <span>Pension Department</span>
            <span className="text-slate-300">/</span>
            <span className="truncate font-medium text-slate-800">{crumb?.label ?? "Console"}</span>
          </div>

          <button
            onClick={() => setPaletteOpen(true)}
            className="group ml-auto flex h-10 w-full max-w-md items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-[13px] text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 lg:ml-6"
          >
            <Search className="h-4 w-4" />
            <span className="flex-1 text-left">Search pensioners by name, PPO or phone…</span>
            <span className="flex items-center gap-1">
              <Kbd>⌘</Kbd>
              <Kbd>K</Kbd>
            </span>
          </button>

          <Link
            href="/pensioners/new"
            className="hidden h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-[13px] font-medium text-slate-800 transition hover:border-indigo-400/40 hover:text-slate-900 xl:flex"
          >
            <UserPlus className="h-4 w-4" /> Register
          </Link>

          <div className="relative">
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="flex items-center gap-3 rounded-xl border border-transparent py-1 pl-1 pr-3 transition hover:border-slate-200 hover:bg-slate-50"
            >
              <Avatar name={officer?.name ?? "Officer"} size={34} />
              <div className="hidden text-left leading-tight md:block">
                <p className="text-[13px] font-medium text-slate-900">{officer?.name}</p>
                <p className="text-[11px] text-indigo-700">{officer ? ROLE_LABEL[officer.role] : ""}</p>
              </div>
            </button>
            <AnimatePresence>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.98 }}
                    className="glass-strong absolute right-0 top-12 z-50 w-72 p-2"
                  >
                    <div className="border-b border-slate-200 px-3 py-3">
                      <p className="text-sm font-medium text-slate-900">{officer?.name}</p>
                      <p className="text-xs text-slate-600">{officer?.email}</p>
                      <p className="mt-2 text-xs text-slate-500">{officer?.org}</p>
                      {officer?.district && <p className="text-xs text-slate-500">District: {officer.district}</p>}
                    </div>
                    <button
                      onClick={logout}
                      className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-rose-700 transition hover:bg-rose-500/10"
                    >
                      <LogOut className="h-4 w-4" /> Sign out
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1480px] flex-1 px-6 py-8 xl:px-10">
          {/* Enter-only page fade. A route-keyed AnimatePresence mode="wait" can leave the new page stuck
              at opacity 0 under App Router navigation (blank page until reload). */}
          <motion.div key={pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
              {children}
          </motion.div>
        </main>

        <footer className="border-t border-slate-200 px-6 py-4 text-[11.5px] text-slate-400 xl:px-10">
          Pension Zinda Hai · Pilot deployment · All actions are recorded in a tamper-evident audit trail.
        </footer>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}

/* ---------------- Command palette ---------------- */

function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { officer } = useAuth();
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 220);
  const [results, setResults] = useState<Pensioner[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQ("");
      setResults([]);
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    if (!open || dq.trim().length < 2) {
      setResults([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    api.gov
      .pensioners({ q: dq.trim(), size: 8 })
      .then((r) => !cancelled && setResults(r.items))
      .catch(() => !cancelled && setResults([]))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [dq, open]);

  const actions = NAV.filter((n) => hasRole(officer?.role, n.min)).filter((n) => !q || n.label.toLowerCase().includes(q.toLowerCase()));
  const extra = [{ href: "/pensioners/new", label: "Register new pensioner", icon: UserPlus }];
  const navList = [...extra.filter((e) => !q || e.label.toLowerCase().includes(q.toLowerCase())), ...actions];
  const total = results.length + navList.length;

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(total - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (active < results.length) go(`/pensioners/${results[active].id}`);
      else {
        const n = navList[active - results.length];
        if (n) go(n.href);
      }
    } else if (e.key === "Escape") onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[12vh]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-[#EEF2F7] backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 400, damping: 32 }}
            className="glass-strong relative w-full max-w-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 border-b border-slate-200 px-5">
              <Search className="h-5 w-5 text-indigo-700" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onKeyDown}
                placeholder="Search pensioners, PPO numbers, phone — or jump to a page"
                className="h-14 flex-1 bg-transparent text-[15px] text-slate-900 outline-none placeholder:text-slate-500"
              />
              {loading && <Activity className="h-4 w-4 animate-pulse text-cyan-700" />}
              <Kbd>esc</Kbd>
            </div>
            <div className="max-h-[56vh] overflow-y-auto p-2">
              {results.length > 0 && <p className="label px-3 pb-1 pt-2 text-[10px]">Pensioners</p>}
              {results.map((p, i) => (
                <button
                  key={p.id}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(`/pensioners/${p.id}`)}
                  className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition", active === i ? "bg-slate-100" : "hover:bg-slate-50")}
                >
                  <Avatar name={p.full_name} size={32} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {p.full_name} {p.full_name_native && <span className="ml-1 text-slate-500">{p.full_name_native}</span>}
                    </p>
                    <p className="truncate font-mono text-[11.5px] text-slate-500">
                      {p.ppo_number} · {p.phone} · {p.district}
                    </p>
                  </div>
                  <PensionerStatusBadge status={p.status} />
                  {active === i && <CornerDownLeft className="h-4 w-4 text-slate-500" />}
                </button>
              ))}
              {dq.trim().length >= 2 && !loading && results.length === 0 && (
                <p className="px-3 py-4 text-sm text-slate-500">No pensioners match “{dq}”.</p>
              )}
              {navList.length > 0 && <p className="label px-3 pb-1 pt-3 text-[10px]">Go to</p>}
              {navList.map((n, j) => {
                const idx = results.length + j;
                const Icon = n.icon;
                return (
                  <button
                    key={n.href + n.label}
                    onMouseEnter={() => setActive(idx)}
                    onClick={() => go(n.href)}
                    className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition", active === idx ? "bg-slate-100 text-slate-900" : "text-slate-700 hover:bg-slate-50")}
                  >
                    <Icon className="h-4 w-4 text-indigo-700" />
                    <span className="flex-1">{n.label}</span>
                    {active === idx && <CornerDownLeft className="h-4 w-4 text-slate-500" />}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-4 border-t border-slate-200 px-5 py-2.5 text-[11px] text-slate-500">
              <span className="flex items-center gap-1">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd> navigate
              </span>
              <span className="flex items-center gap-1">
                <Kbd>↵</Kbd> open
              </span>
              <span className="ml-auto flex items-center gap-1.5">
                <BadgeCheck className="h-3.5 w-3.5 text-cyan-700" /> Searches are audit-logged
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
