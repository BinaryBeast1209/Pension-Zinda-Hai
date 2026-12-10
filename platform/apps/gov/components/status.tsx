"use client";

import { motion } from "framer-motion";
import type { CaseStatus, Certificate, Decision, FactorScores, Language, PensionerStatus, ReviewCase } from "@pzh/api-client";
import { REASON_LABELS } from "@pzh/api-client";
import { Badge, type Tone } from "./ui";
import { cn, LANGUAGE_LABEL, LANGUAGE_NATIVE } from "@/lib/utils";

const PENSIONER_STATUS: Record<PensionerStatus, { tone: Tone; label: string }> = {
  registered: { tone: "slate", label: "Registered" },
  enrolled: { tone: "indigo", label: "Enrolled" },
  verified: { tone: "emerald", label: "Verified" },
  review: { tone: "amber", label: "In review" },
  attention: { tone: "rose", label: "Needs attention" },
  suspended: { tone: "violet", label: "Suspended" },
  deceased: { tone: "neutral", label: "Deceased" },
};

export function PensionerStatusBadge({ status }: { status: PensionerStatus }) {
  const s = PENSIONER_STATUS[status] ?? { tone: "neutral" as Tone, label: status };
  return (
    <Badge tone={s.tone} dot pulse={status === "review"}>
      {s.label}
    </Badge>
  );
}

const DECISION: Record<Decision, { tone: Tone; label: string }> = {
  verified: { tone: "emerald", label: "Verified" },
  review: { tone: "amber", label: "Human review" },
  retry: { tone: "cyan", label: "Retry" },
  failed: { tone: "rose", label: "Not verified" },
};

export function DecisionBadge({ decision }: { decision?: Decision | null }) {
  if (!decision) return <Badge tone="slate">In progress</Badge>;
  const d = DECISION[decision];
  return (
    <Badge tone={d.tone} dot>
      {d.label}
    </Badge>
  );
}

const CASE_STATUS: Record<CaseStatus, { tone: Tone; label: string }> = {
  open: { tone: "amber", label: "Open" },
  in_review: { tone: "indigo", label: "In review" },
  awaiting_checker: { tone: "violet", label: "Awaiting checker" },
  resolved: { tone: "emerald", label: "Resolved" },
};

export function CaseStatusBadge({ status }: { status: CaseStatus }) {
  const c = CASE_STATUS[status];
  return (
    <Badge tone={c.tone} dot pulse={status === "open"}>
      {c.label}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: ReviewCase["priority"] }) {
  const tone: Tone = priority === "high" ? "rose" : priority === "normal" ? "indigo" : "slate";
  return <Badge tone={tone}>{priority[0].toUpperCase() + priority.slice(1)}</Badge>;
}

export function CertificateStatusBadge({ status }: { status: Certificate["status"] }) {
  const tone: Tone = status === "valid" ? "emerald" : status === "revoked" ? "rose" : "slate";
  return (
    <Badge tone={tone} dot>
      {status[0].toUpperCase() + status.slice(1)}
    </Badge>
  );
}

export function LanguageBadge({ language }: { language: Language }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11.5px] text-slate-700">
      <span className="font-medium text-slate-900">{LANGUAGE_NATIVE[language]}</span>
      <span className="text-slate-500">{LANGUAGE_LABEL[language]}</span>
    </span>
  );
}

export function ReasonChips({ codes, className }: { codes: string[]; className?: string }) {
  if (!codes?.length) return <span className="text-xs text-slate-500">—</span>;
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {codes.map((c) => (
        <Badge key={c} tone={c === "DEATH_REGISTRY_HIT" || c === "SPOOF_SUSPECTED" || c === "SPEAKER_CHANGED" ? "rose" : "amber"} className="font-normal">
          {REASON_LABELS[c] ?? c}
        </Badge>
      ))}
    </div>
  );
}

/* ---------------- Factor scores ---------------- */

export const FACTOR_META: { key: keyof FactorScores; label: string; threshold: number; hint: string }[] = [
  { key: "voice", label: "Voice match", threshold: 0.8, hint: "Calibrated speaker-verification score" },
  { key: "antispoof", label: "Anti-spoof / deepfake", threshold: 0.5, hint: "Likelihood the voice is a live human, not a replay or AI clone. Watch-only \u2014 a low score flags for an officer, never an automatic fail." },
  { key: "liveness", label: "Challenge digits", threshold: 0.75, hint: "Random digits repeated correctly" },
  { key: "knowledge", label: "Knowledge answer", threshold: 0.6, hint: "Last 4 digits of the registered bank account — an independent second check" },
  { key: "passive", label: "Passive life signals", threshold: 0.5, hint: "Bank activity, Aadhaar auth, hospital visits" },
  { key: "combined", label: "Combined", threshold: 0.8, hint: "Weighted summary — every factor must clear its own bar" },
];

function scoreTone(v: number, t: number) {
  if (v >= t) return "from-emerald-400 to-cyan-300";
  if (v >= t - 0.15) return "from-amber-400 to-amber-300";
  return "from-rose-500 to-rose-400";
}

export function ScoreBar({ label, value, threshold, hint, compact, alert }: { label: string; value: number | null; threshold: number; hint?: string; compact?: boolean; alert?: string | null }) {
  const v = value === null || value === undefined ? null : Math.max(0, Math.min(1, value));
  const flagged = Boolean(alert);
  return (
    <div className={cn("group", compact ? "space-y-1" : "space-y-1.5")}>
      <div className="flex items-baseline justify-between gap-2">
        <span className={cn(compact ? "text-xs" : "text-[13px] font-medium", flagged ? "text-rose-700" : "text-slate-700")} title={hint}>
          {label}
          {flagged && <span className="ml-1 align-middle text-rose-500" aria-hidden>⚠</span>}
        </span>
        {flagged ? (
          <span className="num flex items-baseline gap-1.5">
            <span className={cn("text-slate-400 line-through", compact ? "text-xs" : "text-sm")}>{v === null ? "n/a" : (v * 100).toFixed(0)}</span>
            <span className="rounded bg-rose-100 px-1 py-px text-[10px] font-semibold text-rose-700">not trusted</span>
          </span>
        ) : (
          <span className={cn("num", compact ? "text-xs" : "text-sm", v === null ? "text-slate-400" : v >= threshold ? "text-emerald-700" : v >= threshold - 0.15 ? "text-amber-700" : "text-rose-700")}>
            {v === null ? "n/a" : (v * 100).toFixed(0)}
          </span>
        )}
      </div>
      <div className={cn("relative w-full overflow-visible rounded-full bg-slate-100", compact ? "h-1.5" : "h-2")}>
        {v !== null && (
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${v * 100}%` }}
            transition={{ duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }}
            className={cn("h-full rounded-full bg-gradient-to-r", flagged ? "from-rose-400 to-rose-300" : scoreTone(v, threshold))}
          />
        )}
        <div className="absolute -top-1 bottom-[-4px] w-px bg-slate-200" style={{ left: `${threshold * 100}%` }} title={`Threshold ${(threshold * 100).toFixed(0)}`} />
      </div>
      {flagged ? (
        <p className={cn("text-rose-600", compact ? "text-[11px]" : "text-[11.5px]")}>{alert}</p>
      ) : (
        !compact && hint && <p className="text-[11.5px] text-slate-500 opacity-0 transition group-hover:opacity-100">{hint}</p>
      )}
    </div>
  );
}

function SpeakerConsistencyRow({ handoff, compact }: { handoff: boolean; compact?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2", handoff ? "border-rose-200 bg-rose-50/70" : "border-slate-200 bg-slate-50/60")}>
      <span className="flex items-center gap-2">
        <span className={cn("grid h-5 w-5 place-items-center rounded-full text-[11px] font-bold text-white", handoff ? "bg-rose-500" : "bg-emerald-500")} aria-hidden>
          {handoff ? "!" : "✓"}
        </span>
        <span className={cn(compact ? "text-xs" : "text-[13px] font-medium", handoff ? "text-rose-800" : "text-slate-700")}>Speaker consistency</span>
      </span>
      <span className={cn("font-medium", compact ? "text-[11px]" : "text-xs", handoff ? "text-rose-700" : "text-emerald-700")}>
        {handoff ? "Different voices — possible hand-off" : "One voice throughout"}
      </span>
    </div>
  );
}

export function FactorScoreList({ scores, compact, reasons }: { scores: FactorScores; compact?: boolean; reasons?: string[] }) {
  const handoff = reasons?.includes("SPEAKER_CHANGED") ?? false;
  const spoof = reasons?.includes("SPOOF_SUSPECTED") ?? false;
  return (
    <div className={compact ? "space-y-2.5" : "space-y-4"}>
      {FACTOR_META.map((f) => (
        <ScoreBar
          key={f.key}
          label={f.label}
          value={scores?.[f.key] ?? null}
          threshold={f.threshold}
          hint={f.hint}
          compact={compact}
          alert={
            f.key === "voice" && handoff
              ? "A different voice was detected during the call — this is the enrolled segment only, so it can’t confirm the caller."
              : f.key === "antispoof" && spoof
                ? "This voice may be a replay or AI clone — flagged for an officer to review."
                : null
          }
        />
      ))}
      {reasons !== undefined && <SpeakerConsistencyRow handoff={handoff} compact={compact} />}
    </div>
  );
}

export function ScoreRing({ value, size = 140, label = "Quality" }: { value: number; size?: number; label?: string }) {
  const v = Math.max(0, Math.min(1, value || 0));
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(15, 23, 42, 0.07)" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ring)"
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ duration: 1.4, ease: [0.2, 0.7, 0.2, 1] }}
        />
        <defs>
          <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1F4E9A" />
            <stop offset="100%" stopColor="#E07B24" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="num text-3xl font-semibold text-slate-900">{Math.round(v * 100)}</div>
          <div className="label mt-0.5">{label}</div>
        </div>
      </div>
    </div>
  );
}
