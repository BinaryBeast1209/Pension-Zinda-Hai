"use client";

import { motion } from "framer-motion";
import { BadgeCheck, CalendarCheck2, CalendarClock, Fingerprint, Landmark, ShieldAlert, ShieldCheck, ShieldX, UserRound } from "lucide-react";
import type { PublicCertificateCheck } from "@pzh/api-client";
import { formatDate, daysUntil } from "@/lib/format";
import { cn } from "@/lib/cn";

export type ResultTone = "valid" | "warning" | "invalid";

export function toneOf(r: PublicCertificateCheck): ResultTone {
  if (r.signature_valid === false) return "invalid";
  if (r.status === "revoked") return "invalid";
  if (r.status === "expired") return "warning";
  if (r.valid) return "valid";
  return "invalid";
}

const TONE = {
  valid: {
    title: "Authentic & valid",
    sub: "This life certificate was issued by Pension Zinda Hai and is valid for disbursement.",
    ring: "#10B981",
    ring2: "#0D9488",
    bg: "from-emerald-50 via-white to-teal-50/60",
    border: "border-emerald-200/80",
    text: "text-emerald-800",
    icon: ShieldCheck,
    halo: "bg-emerald-300/40",
  },
  warning: {
    title: "Authentic, but expired",
    sub: "The signature checks out, but this certificate is no longer valid. A fresh verification is needed.",
    ring: "#F59E0B",
    ring2: "#F97316",
    bg: "from-amber-50 via-white to-orange-50/50",
    border: "border-amber-200/80",
    text: "text-amber-800",
    icon: ShieldAlert,
    halo: "bg-amber-300/40",
  },
  invalid: {
    title: "Not valid for disbursement",
    sub: "Do not release payment on the basis of this certificate.",
    ring: "#F43F5E",
    ring2: "#E11D48",
    bg: "from-rose-50 via-white to-rose-50/40",
    border: "border-rose-200/80",
    text: "text-rose-700",
    icon: ShieldX,
    halo: "bg-rose-300/40",
  },
} as const;

export function Seal({ tone, size = 132 }: { tone: ResultTone; size?: number }) {
  const t = TONE[tone];
  const Icon = t.icon;
  const id = `seal-${tone}`;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <motion.div
        className={cn("absolute inset-0 rounded-full blur-2xl", t.halo)}
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1.05 }}
        transition={{ duration: 0.6 }}
      />
      <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full animate-spin-slow">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={t.ring} />
            <stop offset="1" stopColor={t.ring2} />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="56" fill="none" stroke={`url(#${id})`} strokeWidth="1.5" strokeDasharray="2 5" opacity="0.7" />
      </svg>
      <motion.svg
        viewBox="0 0 120 120"
        className="absolute inset-0 h-full w-full"
        initial={{ rotate: -90 }}
        animate={{ rotate: -90 }}
      >
        <motion.circle
          cx="60"
          cy="60"
          r="48"
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="302"
          initial={{ strokeDashoffset: 302 }}
          animate={{ strokeDashoffset: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </motion.svg>
      <motion.div
        className="absolute inset-[22%] flex items-center justify-center rounded-full bg-white shadow-lift"
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 18, delay: 0.35 }}
      >
        <Icon className={cn("h-[46%] w-[46%]", t.text)} strokeWidth={2.2} />
      </motion.div>
    </div>
  );
}

export function VerifyResult({ result }: { result: PublicCertificateCheck }) {
  const tone = toneOf(result);
  const t = TONE[tone];
  const left = daysUntil(result.valid_until);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ type: "spring", stiffness: 260, damping: 26 }}
      className={cn("relative overflow-hidden rounded-[22px] border bg-gradient-to-br shadow-lift", t.bg, t.border)}
    >
      <div className="grid-faint pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="relative flex flex-col items-center gap-6 p-7 sm:flex-row sm:items-center sm:p-8">
        <Seal tone={tone} />
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <motion.p
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.45 }}
            className={cn("text-[26px] font-extrabold tracking-[-0.03em]", t.text)}
          >
            {t.title}
          </motion.p>
          <p className="mt-1 text-[14px] leading-relaxed text-ink-soft">{result.reason || t.sub}</p>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start"
          >
            {result.signature_valid === true && (
              <Chip tone="emerald" icon={<Fingerprint className="h-3.5 w-3.5" />}>
                Ed25519 signature verified
              </Chip>
            )}
            {result.signature_valid === false && (
              <Chip tone="rose" icon={<Fingerprint className="h-3.5 w-3.5" />}>
                Signature mismatch — possible tampering
              </Chip>
            )}
            {result.signature_valid === undefined && (
              <Chip tone="slate" icon={<Fingerprint className="h-3.5 w-3.5" />}>
                Registry lookup (no signature supplied)
              </Chip>
            )}
            {result.issuer && (
              <Chip tone="slate" icon={<Landmark className="h-3.5 w-3.5" />}>
                {result.issuer}
              </Chip>
            )}
            {tone === "valid" && left !== null && left <= 30 && (
              <Chip tone="amber" icon={<CalendarClock className="h-3.5 w-3.5" />}>
                Expires in {left} day{left === 1 ? "" : "s"}
              </Chip>
            )}
          </motion.div>
        </div>
      </div>

      <div className="relative grid grid-cols-2 gap-px border-t border-white/80 bg-line-soft/70 sm:grid-cols-4">
        <Field icon={<BadgeCheck className="h-3.5 w-3.5" />} label="Certificate" value={result.certificate_number} mono />
        <Field icon={<UserRound className="h-3.5 w-3.5" />} label="Pensioner" value={result.name_masked ?? "—"} />
        <Field icon={<CalendarCheck2 className="h-3.5 w-3.5" />} label="Issued" value={formatDate(result.issued_at)} />
        <Field icon={<CalendarClock className="h-3.5 w-3.5" />} label="Valid until" value={formatDate(result.valid_until)} />
      </div>
      {(result.ppo_masked || result.status) && (
        <div className="relative flex flex-wrap items-center justify-between gap-2 border-t border-line-soft bg-white/70 px-6 py-3 text-[12.5px] text-ink-muted">
          <span>
            PPO <span className="tnum font-mono text-ink-soft">{result.ppo_masked ?? "—"}</span>
          </span>
          <span>
            Registry status{" "}
            <span className={cn("font-semibold capitalize", result.status === "valid" ? "text-emerald-700" : result.status ? "text-rose-600" : "text-ink-soft")}>
              {result.status ?? "not found"}
            </span>
          </span>
        </div>
      )}
    </motion.div>
  );
}

function Field({ icon, label, value, mono }: { icon: React.ReactNode; label: string; value: string; mono?: boolean }) {
  return (
    <div className="bg-white/85 px-5 py-4">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-ink-faint">
        {icon}
        {label}
      </p>
      <p className={cn("mt-1 truncate text-[14px] font-semibold text-ink", mono && "tnum font-mono text-[13px]")}>{value}</p>
    </div>
  );
}

function Chip({ tone, icon, children }: { tone: "emerald" | "rose" | "slate" | "amber"; icon: React.ReactNode; children: React.ReactNode }) {
  const cls = {
    emerald: "bg-emerald-600 text-white ring-emerald-700/20 shadow-[0_4px_12px_-4px_rgba(5,150,105,0.6)]",
    rose: "bg-rose-600 text-white ring-rose-700/20",
    amber: "bg-amber-100 text-amber-900 ring-amber-200",
    slate: "bg-white text-ink-soft ring-line",
  }[tone];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold ring-1 ring-inset", cls)}>
      {icon}
      {children}
    </span>
  );
}
