"use client";

import { motion } from "framer-motion";
import { AudioLines, Cpu, Database, HardDrive, MessageSquare, PhoneCall, RefreshCw, ShieldCheck, Sparkles, Volume2 } from "lucide-react";
import { useState } from "react";
import type { IntegrationStatus, SystemStatus } from "@pzh/api-client";
import { api } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { Button, ErrorState, PageHeader, Skeleton } from "@/components/ui";

const ICON: Record<string, typeof Cpu> = {
  wispr: AudioLines,
  telephony: PhoneCall,
  tts: Volume2,
  sms: MessageSquare,
  speaker: Cpu,
  antispoof: ShieldCheck,
  storage: HardDrive,
  identity: Database,
};

const TONE: Record<IntegrationStatus["status"], { chip: string; dot: string; label: string }> = {
  live: { chip: "border-emerald-400/30 bg-emerald-500/10 text-emerald-800", dot: "bg-emerald-400", label: "Live" },
  mock: { chip: "border-amber-400/30 bg-amber-500/10 text-amber-800", dot: "bg-amber-400", label: "Demo / mock" },
  error: { chip: "border-rose-400/30 bg-rose-500/10 text-rose-800", dot: "bg-rose-400", label: "Error" },
};

export default function SystemPage() {
  const [refresh, setRefresh] = useState(0);
  const { data, error, loading, reload } = useQuery<SystemStatus>(() => api.gov.system(refresh > 0), [refresh], { interval: 30000 });
  const wispr = data?.integrations.find((i) => i.key === "wispr");
  const rest = data?.integrations.filter((i) => i.key !== "wispr") ?? [];

  return (
    <div>
      <PageHeader
        eyebrow="Platform"
        title="System & integrations"
        description="Live status of every external service. Mocks are swapped for real providers with environment variables — no code changes."
        actions={
          <Button variant="secondary" icon={<RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />} onClick={() => setRefresh((n) => n + 1)}>
            Re-test now
          </Button>
        }
      />
      {error && <ErrorState message={error} onRetry={reload} />}

      {/* Wispr Flow hero */}
      {loading && !data ? (
        <Skeleton className="h-44 w-full rounded-2xl" />
      ) : wispr ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative mb-6 overflow-hidden rounded-2xl border border-indigo-400/25 bg-gradient-to-br from-indigo-600/25 via-fuchsia-600/15 to-cyan-500/10 p-7"
        >
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-fuchsia-500/25 blur-3xl" />
          <div className="relative flex flex-wrap items-center gap-6">
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 shadow-lg shadow-fuchsia-500/30">
              <Sparkles className="h-8 w-8 text-slate-900" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="label text-indigo-800">Voice layer</p>
              <h2 className="font-display text-2xl font-semibold text-slate-900">Wispr Flow speech-to-text</h2>
              <p className="mt-1 text-sm text-slate-700">{wispr.detail}</p>
            </div>
            <span className={cn("inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold", TONE[wispr.status].chip)}>
              <span className={cn("h-2 w-2 rounded-full", TONE[wispr.status].dot, wispr.status === "live" && "animate-pulse")} />
              {TONE[wispr.status].label}
            </span>
          </div>
          <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { t: "Liveness on every call", d: "The pensioner's spoken challenge digits are transcribed by Wispr Flow — on real phone calls and in the web app." },
              { t: "Transcripts for reviewers", d: "What the pensioner said is shown to officers in the review queue, tagged with the engine." },
              { t: "Voice-first officers", d: "Register pensioners by speaking, and dictate case notes, reasons and addresses." },
            ].map((x) => (
              <div key={x.t} className="rounded-xl border border-slate-200 bg-black/20 p-4">
                <p className="text-sm font-semibold text-slate-900">{x.t}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{x.d}</p>
              </div>
            ))}
          </div>
        </motion.div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {loading && !data
          ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)
          : rest.map((it, i) => {
              const Icon = ICON[it.key] ?? Cpu;
              const tone = TONE[it.status];
              return (
                <motion.div
                  key={it.key}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="glass p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-800">
                        <Icon className="h-5 w-5" />
                      </span>
                      <p className="font-medium text-slate-900">{it.name}</p>
                    </div>
                    <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold", tone.chip)}>
                      <span className={cn("h-1.5 w-1.5 rounded-full", tone.dot)} />
                      {tone.label}
                    </span>
                  </div>
                  <p className="mt-3 break-words text-xs leading-relaxed text-slate-600">{it.detail}</p>
                </motion.div>
              );
            })}
      </div>
      {data && (
        <p className="mt-6 text-xs text-slate-500">
          Version {data.version} · environment {data.environment}
        </p>
      )}
    </div>
  );
}
