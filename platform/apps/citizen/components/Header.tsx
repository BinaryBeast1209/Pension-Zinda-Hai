"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Contrast, LogOut, Menu, Megaphone, Phone, UserRound, X } from "lucide-react";
import { useAuth, useT } from "@/lib/providers";
import { useSite } from "@/lib/useSite";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { LanguageSwitcher } from "./LanguageSwitcher";

type TextSize = "sm" | "md" | "lg" | "xl";
const TEXT_KEY = "pzh_text_size";
const HC_KEY = "pzh_hc";

/** Government-portal style header: tricolour rule, utility bar, brand row, navy navigation, "What's new" ticker. */
export function Header() {
  const t = useT();
  const s = useSite();
  const { token, ready, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const authed = ready && !!token;
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState<TextSize>("md");
  const [hc, setHc] = useState(false);

  // Restore accessibility preferences.
  useEffect(() => {
    try {
      const sz = (localStorage.getItem(TEXT_KEY) as TextSize) || "md";
      const h = localStorage.getItem(HC_KEY) === "1";
      setSize(sz);
      setHc(h);
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => {
    const el = document.documentElement;
    if (size === "md") el.removeAttribute("data-text");
    else el.setAttribute("data-text", size);
    el.classList.toggle("hc", hc);
    try {
      localStorage.setItem(TEXT_KEY, size);
      localStorage.setItem(HC_KEY, hc ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [size, hc]);
  useEffect(() => setOpen(false), [pathname]);

  const bump = (d: 1 | -1 | 0) => {
    const order: TextSize[] = ["sm", "md", "lg", "xl"];
    if (d === 0) return setSize("md");
    const i = Math.min(order.length - 1, Math.max(0, order.indexOf(size) + d));
    setSize(order[i]);
  };

  const links = authed
    ? [
        { href: "/home", label: s.nav.dashboard },
        { href: "/certificates", label: s.nav.certificates },
        { href: "/call", label: s.nav.verifyVoice },
        { href: "/about", label: s.nav.about },
        { href: "/help", label: s.nav.help },
      ]
    : [
        { href: "/", label: s.nav.home },
        { href: "/about", label: s.nav.about },
        { href: "/#how", label: s.nav.how },
        { href: "/#services", label: s.nav.services },
        { href: "/help", label: s.nav.help },
        { href: "/help#contact", label: s.nav.contact },
      ];
  const isActive = (href: string) => (href.includes("#") ? false : href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="relative z-40">
      {/* Tricolour rule */}
      <div className="tricolour h-1 w-full" aria-hidden />

      {/* Utility bar */}
      <div className="bg-navy-900 text-[13px] text-white/85">
        <div className="mx-auto flex h-9 w-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <p className="hidden truncate md:block">{s.util.demo}</p>
          <div className="flex items-center gap-1 sm:gap-3">
            <a href="#main" className="rounded px-2 py-1 hover:bg-white/10 hover:text-white">
              {s.util.skip}
            </a>
            <span className="h-4 w-px bg-white/20" aria-hidden />
            <span className="hidden sm:inline" id="ts-label">
              {s.util.text}
            </span>
            <div className="flex items-center" role="group" aria-labelledby="ts-label">
              {(
                [
                  { d: -1, l: "A-", c: "text-[11px]" },
                  { d: 0, l: "A", c: "text-[13px]" },
                  { d: 1, l: "A+", c: "text-[15px]" },
                ] as const
              ).map((b) => (
                <button
                  key={b.l}
                  type="button"
                  onClick={() => bump(b.d)}
                  className={cn("grid h-7 min-w-7 place-items-center rounded px-1.5 font-bold hover:bg-white/10 hover:text-white", b.c)}
                  aria-label={`${s.util.text} ${b.l}`}
                >
                  {b.l}
                </button>
              ))}
            </div>
            <span className="h-4 w-px bg-white/20" aria-hidden />
            <button
              type="button"
              onClick={() => setHc((v) => !v)}
              aria-pressed={hc}
              className="flex items-center gap-1.5 rounded px-2 py-1 hover:bg-white/10 hover:text-white"
            >
              <Contrast className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden sm:inline">{s.util.contrast}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Brand row */}
      <div className="border-b border-line bg-white">
        <div className="mx-auto flex h-[84px] w-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Logo name={s.header.title} sub={s.header.sub} href={authed ? "/home" : "/"} />
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden text-right lg:block">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-mute">{s.helpBand.phoneLabel}</p>
              <p className="font-display text-lg font-bold text-navy-800">{s.helpBand.phone}</p>
            </div>
            <span className="mx-1 hidden h-10 w-px bg-line lg:block" aria-hidden />
            <LanguageSwitcher />
            {authed ? (
              <button
                type="button"
                onClick={() => {
                  signOut();
                  router.push("/");
                }}
                className="hidden min-h-[48px] items-center gap-2 rounded-lg border border-line px-4 text-base font-semibold text-ink-soft transition hover:border-navy-300 hover:text-navy-800 sm:flex"
              >
                <LogOut className="h-5 w-5" aria-hidden />
                {t("nav.logout")}
              </button>
            ) : (
              ready && (
                <Link
                  href="/login"
                  className="hidden min-h-[48px] items-center gap-2 rounded-lg bg-navy-700 px-5 text-base font-semibold text-white shadow-glow transition hover:bg-navy-800 sm:flex"
                >
                  <UserRound className="h-5 w-5" aria-hidden />
                  {s.nav.login}
                </Link>
              )
            )}
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              className="grid h-12 w-12 place-items-center rounded-lg border border-line text-navy-800 md:hidden"
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={s.nav.menu}
            >
              {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Primary navigation */}
      <nav className="hidden bg-navy-700 text-white shadow-[0_6px_18px_-12px_rgba(10,33,64,0.8)] md:block" aria-label="Main">
        <div className="mx-auto flex w-full max-w-7xl items-stretch justify-between px-5 sm:px-8">
          <ul className="flex items-stretch">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className={cn(
                    "relative flex h-12 items-center px-4 text-[15px] font-semibold text-white/90 transition hover:bg-white/10 hover:text-white",
                    isActive(l.href) && "bg-navy-800 text-white after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t after:bg-accent",
                  )}
                  aria-current={isActive(l.href) ? "page" : undefined}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href={authed ? "/call" : "/login?next=%2Fcall"}
            className="my-1.5 flex items-center gap-2 rounded-md bg-accent px-4 text-[15px] font-bold text-navy-900 transition hover:brightness-105"
          >
            <Phone className="h-4 w-4" aria-hidden />
            {s.nav.verifyVoice}
          </Link>
        </div>
      </nav>

      {/* Mobile navigation */}
      {open && (
        <nav id="mobile-nav" className="border-b border-line bg-white md:hidden" aria-label="Main mobile">
          <ul className="flex flex-col p-3">
            {[...links, { href: authed ? "/call" : "/login?next=%2Fcall", label: s.nav.verifyVoice }].map((l) => (
              <li key={l.href + l.label}>
                <Link href={l.href} className={cn("block rounded-lg px-4 py-3 text-lg font-semibold", isActive(l.href) ? "bg-navy-50 text-navy-800" : "text-ink-soft")}>
                  {l.label}
                </Link>
              </li>
            ))}
            {authed ? (
              <li>
                <button
                  type="button"
                  onClick={() => {
                    signOut();
                    router.push("/");
                  }}
                  className="w-full rounded-lg px-4 py-3 text-left text-lg font-semibold text-ink-soft"
                >
                  {t("nav.logout")}
                </button>
              </li>
            ) : (
              <li>
                <Link href="/login" className="mt-2 block rounded-lg bg-navy-700 px-4 py-3 text-center text-lg font-semibold text-white">
                  {s.nav.login}
                </Link>
              </li>
            )}
          </ul>
        </nav>
      )}

      {/* What's new ticker */}
      <div className="border-b border-line bg-white">
        <div className="mx-auto flex h-10 w-full max-w-7xl items-center gap-3 overflow-hidden px-5 sm:px-8">
          <span className="flex shrink-0 items-center gap-1.5 rounded bg-accent-50 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-accent-700 ring-1 ring-accent-100">
            <Megaphone className="h-3.5 w-3.5" aria-hidden />
            {s.ticker.label}
          </span>
          <div className="group relative flex-1 overflow-hidden" aria-live="off">
            <div className="flex w-max animate-marquee gap-12 whitespace-nowrap text-sm font-medium text-ink-soft group-hover:[animation-play-state:paused]">
              {[...s.ticker.items, ...s.ticker.items].map((x, i) => (
                <span key={i} className="flex items-center gap-3" aria-hidden={i >= s.ticker.items.length}>
                  <span className="h-1.5 w-1.5 rounded-full bg-navy-400" />
                  {x}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
