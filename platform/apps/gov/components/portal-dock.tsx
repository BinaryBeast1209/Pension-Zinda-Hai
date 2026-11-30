"use client";

/**
 * PortalDock — one floating control shared by all three portals.
 * - Live API status (polls /healthz, and listens to the api-client's connection events)
 * - One-click hand-off between Citizen · Government · Bank
 * - A guided demo tour (the 6-step journey judges should see)
 * - An "offline" banner with retry when the API can't be reached
 * Self-contained: plain Tailwind palette classes only, so it renders identically in every app.
 */
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  ChevronDown,
  Compass,
  ExternalLink,
  Landmark,
  RefreshCw,
  Sparkles,
  UserRound,
  WifiOff,
  X,
} from "lucide-react";
import { PORTALS } from "@pzh/api-client";

type PortalKey = "citizen" | "gov" | "bank";

const PORTAL_META: Record<PortalKey, { label: string; sub: string; href: string; icon: typeof UserRound; dot: string }> = {
  citizen: { label: "Citizen", sub: "Pensioner app", href: PORTALS.citizen, icon: UserRound, dot: "bg-orange-400" },
  gov: { label: "Government", sub: "Command centre", href: PORTALS.gov, icon: Landmark, dot: "bg-indigo-400" },
  bank: { label: "Bank", sub: "Disbursing agency", href: PORTALS.bank, icon: Building2, dot: "bg-emerald-400" },
};

const TOUR: { n: number; portal: PortalKey; title: string; body: string; path: string; hint?: string }[] = [
  { n: 1, portal: "gov", title: "See the state at a glance", body: "Live dashboard of every verification in the cycle.", path: "/dashboard", hint: "officer@pzh.gov.in · Demo@1234" },
  { n: 2, portal: "gov", title: "Enrol a voice", body: "Lakshmi Ammal → Record consent → Enroll voice (3 short prompts).", path: "/pensioners" },
  { n: 3, portal: "citizen", title: "Verify by voice", body: "Log in as the pensioner and take the verification call.", path: "/login?next=%2Fcall", hint: "Demo mobile +91 98765 43210 · code sent by SMS" },
  { n: 4, portal: "gov", title: "Or ring a real phone", body: "Pensioner page → “Call pensioner’s phone” (Twilio).", path: "/pensioners" },
  { n: 5, portal: "bank", title: "Bank checks the certificate", body: "Paste the certificate link or scan its QR — signature verified.", path: "/verify", hint: "bank@sbi.pzh.in · Demo@1234" },
  { n: 6, portal: "gov", title: "Humans decide the hard cases", body: "Review queue: maker approves, a second officer confirms.", path: "/cases" },
];

const STORE = "pzh_dock_open";

export function PortalDock({ current, theme = "light" }: { current: PortalKey; theme?: "light" | "dark" }) {
  const [online, setOnline] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [tour, setTour] = useState(false);
  const [checking, setChecking] = useState(false);

  const check = useCallback(async () => {
    setChecking(true);
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 4000);
      const r = await fetch(`${PORTALS.api.replace(/\/$/, "")}/healthz`, { signal: ctl.signal, cache: "no-store" });
      clearTimeout(t);
      setOnline(r.ok);
    } catch {
      setOnline(false);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    check();
    const id = setInterval(check, 10000);
    const onConn = (e: Event) => setOnline(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener("pzh:connection", onConn);
    try {
      setOpen(window.localStorage.getItem(STORE) === "1");
    } catch {
      /* ignore */
    }
    return () => {
      clearInterval(id);
      window.removeEventListener("pzh:connection", onConn);
    };
  }, [check]);

  const toggle = () => {
    setOpen((o) => {
      try {
        window.localStorage.setItem(STORE, o ? "0" : "1");
      } catch {
        /* ignore */
      }
      return !o;
    });
  };

  const dark = theme === "dark";
  const shell = dark
    ? "bg-slate-950/80 text-slate-100 ring-1 ring-white/10 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8)]"
    : "bg-white/85 text-stone-900 ring-1 ring-stone-900/10 shadow-[0_20px_60px_-20px_rgba(28,25,23,0.35)]";
  const muted = dark ? "text-slate-400" : "text-stone-500";
  const hover = dark ? "hover:bg-white/10" : "hover:bg-stone-900/5";
  const statusDot = online === null ? "bg-slate-400" : online ? "bg-emerald-500" : "bg-rose-500";

  return (
    <>
      {/* Offline banner */}
      <AnimatePresence>
        {online === false && (
          <motion.div
            initial={{ y: -60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -60, opacity: 0 }}
            className="fixed inset-x-0 top-0 z-[70] flex justify-center p-3"
            role="status"
          >
            <div className="flex items-center gap-3 rounded-full bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-rose-900/30">
              <WifiOff className="h-4 w-4" aria-hidden />
              <span>The server isn&apos;t reachable — your data is safe. Retrying automatically…</span>
              <button onClick={check} className="flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs transition hover:bg-white/30">
                <RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} aria-hidden /> Retry
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dock */}
      <div className="pointer-events-none fixed bottom-4 left-1/2 z-[60] -translate-x-1/2 print:hidden">
        <motion.div layout className={`pointer-events-auto flex items-center gap-1 rounded-full p-1.5 backdrop-blur-xl ${shell}`}>
          <button
            onClick={toggle}
            className={`flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold transition ${hover}`}
            aria-expanded={open}
            aria-label="Switch portal"
          >
            <span className="relative flex h-2.5 w-2.5">
              {online && <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${statusDot}`} />}
              <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${statusDot}`} />
            </span>
            <span className="hidden sm:inline">{online === false ? "API offline" : online ? "Live" : "Connecting"}</span>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>

          <AnimatePresence initial={false}>
            {open && (
              <motion.div
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: "auto", opacity: 1 }}
                exit={{ width: 0, opacity: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 32 }}
                className="flex items-center gap-1 overflow-hidden"
              >
                {(Object.keys(PORTAL_META) as PortalKey[]).map((k) => {
                  const m = PORTAL_META[k];
                  const Icon = m.icon;
                  const active = k === current;
                  return (
                    <a
                      key={k}
                      href={active ? "#" : m.href}
                      onClick={(e) => active && e.preventDefault()}
                      className={`group flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold transition ${
                        active ? (dark ? "bg-white text-slate-900" : "bg-stone-900 text-white") : hover
                      }`}
                      aria-current={active ? "page" : undefined}
                      title={m.sub}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
                      <Icon className="h-3.5 w-3.5" aria-hidden />
                      {m.label}
                    </a>
                  );
                })}
                <span className={`mx-1 h-5 w-px ${dark ? "bg-white/15" : "bg-stone-900/10"}`} />
                <button
                  onClick={() => setTour(true)}
                  className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-orange-500 via-pink-500 to-indigo-500 px-3 py-2 text-xs font-semibold text-white shadow-md transition hover:brightness-110"
                >
                  <Compass className="h-3.5 w-3.5" aria-hidden /> Demo tour
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Tour sheet */}
      <AnimatePresence>
        {tour && (
          <motion.div
            className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm sm:items-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setTour(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Demo tour"
              initial={{ y: 40, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl overflow-hidden rounded-3xl bg-white text-stone-900 shadow-2xl"
            >
              <div className="relative overflow-hidden bg-gradient-to-br from-stone-950 via-indigo-950 to-orange-900 px-7 py-6 text-white">
                <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-orange-500/40 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-20 left-10 h-48 w-48 rounded-full bg-indigo-500/40 blur-3xl" />
                <div className="relative flex items-start justify-between">
                  <div>
                    <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-orange-200">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden /> 5-minute demo
                    </p>
                    <h2 className="mt-2 text-2xl font-bold">One pensioner, three portals, zero queues</h2>
                    <p className="mt-1 text-sm text-white/70">Follow the life of a certificate — from a voice to a bank&apos;s payment run.</p>
                  </div>
                  <button onClick={() => setTour(false)} className="rounded-full p-2 text-white/70 transition hover:bg-white/10 hover:text-white" aria-label="Close">
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <ol className="max-h-[60vh] divide-y divide-stone-100 overflow-y-auto">
                {TOUR.map((s) => {
                  const m = PORTAL_META[s.portal];
                  return (
                    <li key={s.n}>
                      <a
                        href={`${m.href}${s.path}`}
                        className="group flex items-start gap-4 px-7 py-4 transition hover:bg-stone-50"
                      >
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-stone-900 text-sm font-bold text-white">{s.n}</span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{s.title}</span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
                              <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} /> {m.label}
                            </span>
                          </span>
                          <span className="mt-0.5 block text-sm text-stone-600">{s.body}</span>
                          {s.hint && <span className="mt-1 block font-mono text-xs text-stone-400">{s.hint}</span>}
                        </span>
                        <ExternalLink className="mt-1 h-4 w-4 shrink-0 text-stone-300 transition group-hover:text-stone-900" aria-hidden />
                      </a>
                    </li>
                  );
                })}
              </ol>
              <p className={`border-t border-stone-100 px-7 py-3 text-xs ${muted}`}>
                API docs:{" "}
                <a className="font-semibold text-stone-900 underline underline-offset-2" href={`${PORTALS.api}/docs`} target="_blank" rel="noreferrer">
                  {PORTALS.api}/docs
                </a>
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
