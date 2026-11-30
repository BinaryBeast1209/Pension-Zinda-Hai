"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Headset, Mic2, PhoneCall, PhoneOutgoing, Search, ShieldCheck, Waves, X } from "lucide-react";
import type { IvrStep, Paged, Pensioner, VerificationSession } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { useDebounced, useQuery } from "@/lib/hooks";
import { ago, cn } from "@/lib/utils";
import { Avatar, Badge, Button, Card, EmptyState, Input, PageHeader, StatusDot, TableSkeleton, tableCls } from "@/components/ui";
import { DecisionBadge, LanguageBadge, PensionerStatusBadge } from "@/components/status";
import { CallConsole } from "@/components/call-console";
import { AmbientWave } from "@/components/waveform";
import { useToast } from "@/components/toast";

function CallsInner() {
  const params = useSearchParams();
  const preselect = params.get("pensioner");
  const toast = useToast();

  const [selected, setSelected] = useState<Pensioner | null>(null);
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 250);
  const [results, setResults] = useState<Pensioner[]>([]);
  const [searching, setSearching] = useState(false);
  const [call, setCall] = useState<IvrStep | null>(null);
  const [starting, setStarting] = useState(false);
  const [callKey, setCallKey] = useState(0);

  const sessions = useQuery<Paged<VerificationSession>>(() => api.gov.sessions({ size: 12 }), [callKey], { interval: 8000 });

  useEffect(() => {
    if (!preselect) return;
    api.gov
      .pensioner(preselect)
      .then((p) => setSelected(p))
      .catch(() => undefined);
  }, [preselect]);

  useEffect(() => {
    if (dq.trim().length < 2) {
      setResults([]);
      return;
    }
    let off = false;
    setSearching(true);
    api.gov
      .pensioners({ q: dq.trim(), size: 6 })
      .then((r) => !off && setResults(r.items))
      .catch(() => !off && setResults([]))
      .finally(() => !off && setSearching(false));
    return () => {
      off = true;
    };
  }, [dq]);

  const startCall = async () => {
    if (!selected) return;
    setStarting(true);
    try {
      const step = await api.gov.startAssistedCall(selected.id);
      setCall(step);
      setCallKey((k) => k + 1);
    } catch (e) {
      toast({ tone: "error", title: "Could not start call", description: errorMessage(e) });
    } finally {
      setStarting(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Live call console"
        description="Run an assisted verification call — the same IVR flow pensioners hear on their phone. Use it for walk-ins, home visits, or to test a fresh enrolment."
        actions={
          <Badge tone="cyan" dot pulse>
            IVR online
          </Badge>
        }
      />

      {call && selected ? (
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Avatar name={selected.full_name} size={36} />
              <div>
                <p className="text-sm font-medium text-slate-900">{selected.full_name}</p>
                <p className="font-mono text-[11px] text-slate-500">{selected.ppo_number}</p>
              </div>
            </div>
            <Button
              variant="ghost"
              icon={<X className="h-4 w-4" />}
              onClick={() => {
                setCall(null);
                void sessions.reload();
              }}
            >
              Close console
            </Button>
          </div>
          <CallConsole key={call.session_id} initial={call} pensionerName={selected.full_name} onEnd={() => void sessions.reload()} />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <Card title="Start an assisted verification" icon={<PhoneOutgoing className="h-4 w-4" />}>
            {selected ? (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-2xl border border-indigo-400/25 bg-gradient-to-br from-indigo-500/10 to-transparent p-5">
                <div className="flex items-center gap-4">
                  <Avatar name={selected.full_name} size={52} />
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-semibold text-slate-900">{selected.full_name}</p>
                    <p className="font-mono text-xs text-slate-600">
                      {selected.ppo_number} · {selected.phone}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <PensionerStatusBadge status={selected.status} />
                      <LanguageBadge language={selected.language} />
                    </div>
                  </div>
                  <button onClick={() => setSelected(null)} className="text-slate-500 hover:text-slate-900" aria-label="Clear">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                {!selected.voiceprint_active ? (
                  <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-amber-400/25 bg-amber-500/10 p-3.5 text-sm text-amber-800">
                    <span>No active voiceprint — enrol before verifying.</span>
                    <Link href={`/pensioners/${selected.id}/enroll`}>
                      <Button size="sm" variant="secondary" icon={<Mic2 className="h-3.5 w-3.5" />}>
                        Enroll
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                    <p className="flex items-center gap-2 text-xs text-slate-600">
                      <ShieldCheck className="h-4 w-4 text-cyan-700" /> The pensioner speaks into this device’s microphone.
                    </p>
                    <Button variant="primary" size="lg" loading={starting} onClick={startCall} icon={<PhoneCall className="h-4 w-4" />}>
                      Start call
                    </Button>
                  </div>
                )}
              </motion.div>
            ) : (
              <div>
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, PPO or phone" leading={<Search className="h-4 w-4" />} autoFocus />
                <ul className="mt-3 space-y-1.5">
                  {results.map((p) => (
                    <li key={p.id}>
                      <button
                        onClick={() => setSelected(p)}
                        className="flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 text-left transition hover:border-slate-200 hover:bg-slate-50"
                      >
                        <Avatar name={p.full_name} size={34} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-900">{p.full_name}</p>
                          <p className="truncate font-mono text-[11px] text-slate-500">
                            {p.ppo_number} · {p.district}
                          </p>
                        </div>
                        {p.voiceprint_active ? <Badge tone="violet">Voiceprint</Badge> : <Badge tone="slate">Not enrolled</Badge>}
                      </button>
                    </li>
                  ))}
                </ul>
                {dq.trim().length >= 2 && !searching && results.length === 0 && <p className="mt-3 px-1 text-sm text-slate-500">No matches.</p>}
                {dq.trim().length < 2 && (
                  <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-6">
                    <AmbientWave className="h-16 justify-center opacity-70" bars={56} />
                    <p className="mt-4 text-center text-sm text-slate-600">Search for an enrolled pensioner to begin.</p>
                  </div>
                )}
              </div>
            )}
          </Card>

          <Card title="How the call works" icon={<Waves className="h-4 w-4" />}>
            <ol className="space-y-4">
              {[
                ["Greeting & confirmation", "Pensioner hears their name in their language and confirms identity."],
                ["Free speech sample", "A few seconds of natural speech for voice matching — no script to memorise."],
                ["Liveness challenge", "Four random digits to repeat. Defeats recordings and most cloned audio."],
                ["Fusion decision", "Voice, anti-spoofing, liveness and passive signals combine. Borderline goes to a human, never auto-rejection."],
                ["Certificate", "On success, a signed life certificate is issued and the bank is notified instantly."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-indigo-400/30 bg-indigo-500/10 text-xs font-semibold text-indigo-800">{i + 1}</span>
                  <div>
                    <p className="text-sm font-medium text-slate-900">{t}</p>
                    <p className="text-[13px] text-slate-600">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      )}

      <Card className="mt-6" title="Recent sessions" subtitle="All channels · refreshes automatically" icon={<Headset className="h-4 w-4" />} bodyClassName="p-0">
        {sessions.loading && !sessions.data ? (
          <TableSkeleton rows={5} cols={6} />
        ) : sessions.data && sessions.data.items.length === 0 ? (
          <EmptyState title="No sessions yet" description="Verification calls will appear here in real time." />
        ) : (
          <div className={tableCls.wrap}>
            <table className={tableCls.table}>
              <thead>
                <tr>
                  <th className={tableCls.th}>Pensioner</th>
                  <th className={tableCls.th}>Channel</th>
                  <th className={tableCls.th}>Status</th>
                  <th className={tableCls.th}>Outcome</th>
                  <th className={tableCls.th}>Score</th>
                  <th className={tableCls.th}>Duration</th>
                  <th className={tableCls.th}>Started</th>
                </tr>
              </thead>
              <tbody>
                {sessions.data?.items.map((s) => (
                  <tr key={s.id} className={tableCls.tr}>
                    <td className={tableCls.td}>
                      <Link href={`/pensioners/${s.pensioner_id}`} className="font-medium text-slate-900 hover:text-indigo-800">
                        {s.pensioner_name}
                      </Link>
                    </td>
                    <td className={cn(tableCls.td, "capitalize")}>
                      {s.channel.replace("_", " ")} <span className="text-slate-400">· {s.direction}</span>
                    </td>
                    <td className={tableCls.td}>
                      <span className="flex items-center gap-2 text-[13px] capitalize">
                        <StatusDot tone={s.status === "in_progress" ? "cyan" : s.status === "completed" ? "emerald" : "rose"} pulse={s.status === "in_progress"} />
                        {s.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className={tableCls.td}>
                      <DecisionBadge decision={s.decision} />
                    </td>
                    <td className={`${tableCls.td} num`}>{s.scores.combined !== null ? (s.scores.combined * 100).toFixed(0) : "—"}</td>
                    <td className={`${tableCls.td} num`}>{s.duration_s ? `${Math.round(s.duration_s)}s` : "—"}</td>
                    <td className={`${tableCls.td} text-xs text-slate-500`}>{ago(s.started_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export default function CallsPage() {
  return (
    <Suspense fallback={null}>
      <CallsInner />
    </Suspense>
  );
}
