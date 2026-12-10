"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { AlertTriangle, Radar, ShieldAlert } from "lucide-react";
import type { FraudRiskResult } from "@pzh/api-client";
import { api } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { cn, fmtDateTime } from "@/lib/utils";
import { Card, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { DecisionBadge } from "@/components/status";

const FLAG_LABEL: Record<string, string> = {
  DEATH_REGISTRY_HIT: "Death registry hit",
  SPOOF_SUSPECTED: "Spoof suspected",
  SPEAKER_CHANGED: "Voice changed mid-call",
  DEEPFAKE_SUSPECTED: "Deepfake suspected",
  VOICE_LOW: "Low voice match",
  VOICE_BORDERLINE: "Borderline voice",
  CHANNEL_CHANGE: "New device / number",
  KBA_MISMATCH: "Knowledge mismatch",
};

function tone(r: number): { bar: string; text: string; label: string } {
  if (r >= 0.8) return { bar: "bg-rose-500", text: "text-rose-700", label: "High" };
  if (r >= 0.6) return { bar: "bg-amber-500", text: "text-amber-700", label: "Elevated" };
  return { bar: "bg-slate-400", text: "text-slate-600", label: "Watch" };
}

export default function FraudPage() {
  const { data, error, loading, reload } = useQuery<FraudRiskResult>(() => api.gov.fraudRisk(), []);

  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  const topFlags = data ? Object.entries(data.summary.by_flag).sort((a, b) => b[1] - a[1]).slice(0, 4) : [];

  return (
    <div>
      <div className="mb-5">
        <div className="flex items-center gap-2">
          <Radar className="h-5 w-5 text-indigo-700" />
          <h1 className="font-display text-2xl font-semibold text-slate-900">Fraud risk radar</h1>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Completed verifications that carry one or more fraud indicators, ranked by risk. This is a read-only lens over
          signals the system already produces — it never changes a decision, it points officers to where to look.
        </p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile icon={AlertTriangle} label="Flagged verifications" value={data ? String(data.summary.flagged) : "—"} tone="amber" />
        <Tile icon={ShieldAlert} label="High risk" value={data ? String(data.summary.high) : "—"} tone="rose" />
        {topFlags.slice(0, 2).map(([k, v]) => (
          <Tile key={k} icon={ShieldAlert} label={FLAG_LABEL[k] ?? k} value={String(v)} tone="slate" />
        ))}
        {topFlags.length < 2 && Array.from({ length: 2 - topFlags.length }).map((_, i) => <div key={i} />)}
      </div>

      <Card bodyClassName="p-0">
        {loading && !data ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
          </div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState title="No risk flags" description="No completed verification is currently carrying a fraud indicator. That's a good thing." />
        ) : (
          <ul className="divide-y divide-slate-200">
            {data.items.map((it, i) => {
              const t = tone(it.risk);
              return (
                <motion.li
                  key={it.session_id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i * 0.02, 0.3) }}
                  className="flex flex-wrap items-center gap-4 px-5 py-4"
                >
                  <div className="w-16 shrink-0">
                    <div className={cn("text-lg font-semibold num", t.text)}>{Math.round(it.risk * 100)}</div>
                    <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100">
                      <div className={cn("h-full rounded-full", t.bar)} style={{ width: `${Math.round(it.risk * 100)}%` }} />
                    </div>
                    <div className="mt-0.5 text-[10px] uppercase tracking-wide text-slate-400">{t.label}</div>
                  </div>

                  <div className="min-w-[160px] flex-1">
                    {it.pensioner_id ? (
                      <Link href={`/pensioners/${it.pensioner_id}`} className="text-sm font-medium text-slate-900 hover:text-indigo-700">
                        {it.pensioner_name}
                      </Link>
                    ) : (
                      <span className="text-sm font-medium text-slate-900">{it.pensioner_name}</span>
                    )}
                    <div className="mt-0.5 text-xs text-slate-500">
                      {it.district ? `${it.district} · ` : ""}
                      {it.started_at ? fmtDateTime(it.started_at) : ""}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {it.flags.map((f) => (
                        <span key={f} className="rounded-full border border-rose-400/25 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                          {FLAG_LABEL[f] ?? f}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-5 text-xs">
                    <Metric label="Voice" value={it.voice} />
                    <Metric label="Deepfake risk" value={it.deepfake_risk} danger />
                    <DecisionBadge decision={it.decision} />
                  </div>
                </motion.li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Tile({ icon: Icon, label, value, tone }: { icon: typeof ShieldAlert; label: string; value: string; tone: "amber" | "rose" | "slate" }) {
  const color = tone === "rose" ? "text-rose-700" : tone === "amber" ? "text-amber-700" : "text-slate-600";
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
      <div className="flex items-center gap-2">
        <Icon className={cn("h-3.5 w-3.5", color)} />
        <p className="label text-[10px] truncate">{label}</p>
      </div>
      <p className={cn("mt-1 num text-xl font-semibold", color)}>{value}</p>
    </div>
  );
}

function Metric({ label, value, danger }: { label: string; value: number | null; danger?: boolean }) {
  return (
    <div className="text-right">
      <div className="text-[10px] uppercase tracking-wide text-slate-400">{label}</div>
      <div className={cn("num text-sm font-medium", danger && value !== null && value >= 0.5 ? "text-rose-700" : "text-slate-800")}>
        {value === null ? "—" : value.toFixed(2)}
      </div>
    </div>
  );
}
