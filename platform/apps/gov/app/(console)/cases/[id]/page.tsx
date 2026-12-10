"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  Fingerprint,
  Gavel,
  Hand,
  HeartHandshake,
  Home,
  Lock,
  PhoneCall,
  Scale,
  User,
  Users2,
  XCircle,
  Headphones,
  ShieldCheck,
  RotateCcw,
} from "lucide-react";
import type { CaseDetail, CaseResolution } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useQuery } from "@/lib/hooks";
import { cn, fmtDateTime, hasRole } from "@/lib/utils";
import { Avatar, Badge, Button, Card, ErrorState, Skeleton, Textarea } from "@/components/ui";
import { DictateButton } from "@/components/dictate";
import { CaseStatusBadge, DecisionBadge, FactorScoreList, LanguageBadge, PriorityBadge, ReasonChips } from "@/components/status";
import { SlaBadge } from "@/components/sla";
import { useToast } from "@/components/toast";

const RESOLUTIONS: { value: CaseResolution; label: string; desc: string; icon: typeof CheckCircle2; tone: string }[] = [
  { value: "approved", label: "Approve", desc: "Voice is the pensioner’s. Issue certificate.", icon: CheckCircle2, tone: "emerald" },
  { value: "callback", label: "Request callback", desc: "Unclear — schedule another call.", icon: PhoneCall, tone: "cyan" },
  { value: "field_visit", label: "Field visit", desc: "Send an officer to verify in person.", icon: Home, tone: "violet" },
  { value: "rejected", label: "Reject", desc: "Not the pensioner. Escalate for fraud check.", icon: XCircle, tone: "rose" },
];

const TONE_CLS: Record<string, string> = {
  emerald: "border-emerald-400/50 bg-emerald-500/15 text-emerald-800",
  cyan: "border-cyan-400/50 bg-cyan-500/15 text-cyan-800",
  violet: "border-violet-400/50 bg-violet-500/15 text-violet-800",
  rose: "border-rose-400/50 bg-rose-500/15 text-rose-800",
};

export default function CaseWorkspace() {
  const { id } = useParams<{ id: string }>();
  const { officer } = useAuth();
  const toast = useToast();
  const { data: c, error, loading, reload, setData } = useQuery<CaseDetail>(() => api.gov.caseDetail(id), [id]);
  const [choice, setChoice] = useState<CaseResolution | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  if (error && !c) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !c)
    return (
      <div className="grid gap-6 xl:grid-cols-[320px_1fr_360px]">
        <Skeleton className="h-[560px]" />
        <Skeleton className="h-[560px]" />
        <Skeleton className="h-[560px]" />
      </div>
    );
  if (!c) return null;

  const maker = c.decisions.find((d) => d.stage === "maker");
  const assignedToMe = c.assigned_to?.id === officer?.id;
  const isMakerStage = c.status === "open" || c.status === "in_review";
  const canMake = isMakerStage && (assignedToMe || !c.assigned_to);
  const canCheck = c.status === "awaiting_checker" && !!maker && maker.officer_id !== officer?.id && hasRole(officer?.role, "L2_OFFICER");

  const refresh = async () => {
    try {
      const fresh = await api.gov.caseDetail(id);
      setData(fresh);
    } catch {
      /* ignore */
    }
  };

  const claim = async () => {
    setBusy(true);
    try {
      await api.gov.claimCase(c.id);
      await refresh();
      toast({ tone: "success", title: "Case claimed" });
    } catch (e) {
      toast({ tone: "error", title: "Could not claim", description: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  const decide = async () => {
    if (!choice || notes.trim().length < 10) return;
    setBusy(true);
    try {
      if (!c.assigned_to) await api.gov.claimCase(c.id);
      await api.gov.decideCase(c.id, choice, notes.trim());
      toast({ tone: "success", title: "Decision recorded", description: "Sent to a second officer for confirmation." });
      setChoice(null);
      setNotes("");
      await refresh();
    } catch (e) {
      toast({ tone: "error", title: "Could not record decision", description: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  const check = async (confirm: boolean) => {
    if (notes.trim().length < 5) return;
    setBusy(true);
    try {
      await api.gov.checkCase(c.id, confirm, notes.trim());
      toast({ tone: confirm ? "success" : "warning", title: confirm ? "Decision confirmed" : "Decision overturned", description: confirm ? "Case resolved." : "Returned for a fresh review." });
      setNotes("");
      await refresh();
    } catch (e) {
      toast({ tone: "error", title: "Checker action failed", description: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  const turns = c.session.turns ?? [];

  return (
    <div>
      <Link href="/cases" className="mb-5 inline-flex items-center gap-1.5 text-[13px] text-slate-600 transition hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Review queue
      </Link>

      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <p className="label mb-2 text-indigo-700">Case workspace</p>
          <h1 className="font-display text-[26px] font-semibold tracking-tight text-slate-900">Is this {c.pensioner.full_name}?</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PriorityBadge priority={c.priority} />
          <CaseStatusBadge status={c.status} />
          <SlaBadge due={c.sla_due_at} resolved={c.status === "resolved"} />
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[320px_1fr_360px]">
        {/* Left: pensioner + factors */}
        <div className="space-y-6">
          <Card>
            <div className="flex items-center gap-4">
              <Avatar name={c.pensioner.full_name} size={52} />
              <div className="min-w-0">
                <Link href={`/pensioners/${c.pensioner.id}`} className="block truncate font-semibold text-slate-900 hover:text-indigo-800">
                  {c.pensioner.full_name}
                </Link>
                <p className="font-mono text-xs text-slate-500">{c.pensioner.ppo_number}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-600">
              <Badge>{c.pensioner.age} yrs</Badge>
              <Badge>{c.pensioner.gender === "F" ? "Female" : c.pensioner.gender === "M" ? "Male" : "Other"}</Badge>
              <Badge>{c.pensioner.district}</Badge>
              <LanguageBadge language={c.pensioner.language} />
            </div>
          </Card>

          <Card title="Factor scores" subtitle="White tick = threshold" icon={<Fingerprint className="h-4 w-4" />}>
            <FactorScoreList scores={c.scores} reasons={c.reason_codes} />
          </Card>

          <Card title="Why it’s here" icon={<Scale className="h-4 w-4" />}>
            <ReasonChips codes={c.reason_codes} />
          </Card>
        </div>

        {/* Centre: audio + transcript */}
        <div className="space-y-6">
          <Card title="Listen side by side" subtitle="Compare the enrolment reference with this call" icon={<Headphones className="h-4 w-4" />}>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-violet-400/20 bg-violet-500/[0.06] p-4">
                <p className="label mb-3 text-violet-800">Enrolment reference</p>
                {c.enrollment_audio_url ? <audio controls preload="none" src={api.fileUrl(c.enrollment_audio_url)} /> : <p className="text-sm text-slate-500">Not available</p>}
              </div>
              <div className="rounded-2xl border border-cyan-400/20 bg-cyan-500/[0.06] p-4">
                <p className="label mb-3 text-cyan-800">This call · first answer</p>
                {turns.find((t) => t.role === "pensioner" && t.audio_url) ? (
                  <audio controls preload="none" src={api.fileUrl(turns.find((t) => t.role === "pensioner" && t.audio_url)!.audio_url!)} />
                ) : (
                  <p className="text-sm text-slate-500">No audio captured</p>
                )}
              </div>
            </div>
          </Card>

          <Card
            title="Call transcript"
            subtitle={`${c.session.channel.replace("_", " ")} · ${fmtDateTime(c.session.started_at)}${c.session.duration_s ? ` · ${Math.round(c.session.duration_s)}s` : ""}`}
            icon={<PhoneCall className="h-4 w-4" />}
            action={<DecisionBadge decision={c.session.decision} />}
          >
            {turns.length === 0 ? (
              <p className="text-sm text-slate-500">No turns recorded.</p>
            ) : (
              <ol className="space-y-4">
                {turns.map((t) => (
                  <motion.li key={t.idx} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className={cn("flex gap-3", t.role === "pensioner" && "flex-row-reverse")}>
                    <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", t.role === "system" ? "bg-indigo-500/20 text-indigo-800" : "bg-cyan-500/20 text-cyan-800")}>
                      {t.role === "system" ? <Bot className="h-4 w-4" /> : <User className="h-4 w-4" />}
                    </span>
                    <div className={cn("max-w-[85%] rounded-2xl border px-4 py-3", t.role === "system" ? "border-slate-200 bg-slate-50" : "border-cyan-400/20 bg-cyan-500/[0.06]")}>
                      <div className="mb-1 flex items-center gap-2 text-[11px] text-slate-500">
                        <span className="uppercase tracking-wider">{t.kind.replace("_", " ")}</span>
                        {t.duration_s ? <span>· {t.duration_s.toFixed(1)}s</span> : null}
                        {t.role === "pensioner" && t.scores?.stt && t.scores.stt !== "none" && (
                          <span
                            className={cn(
                              "ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold normal-case",
                              t.scores.stt === "wispr-flow" ? "bg-gradient-to-r from-indigo-500/30 to-fuchsia-500/30 text-indigo-800" : "bg-slate-100 text-slate-600"
                            )}
                            title="Speech-to-text engine that produced this transcript"
                          >
                            {t.scores.stt === "wispr-flow" ? "✦ Transcribed by Wispr Flow" : `via ${String(t.scores.stt)}`}
                          </span>
                        )}
                      </div>
                      <p className="text-[13.5px] leading-relaxed text-slate-900">{t.text}</p>
                      {t.audio_url && <audio controls preload="none" src={api.fileUrl(t.audio_url)} className="mt-2.5" />}
                      {t.scores && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {Object.entries(t.scores).filter(([k]) => k !== "stt").map(([k, v]) => (
                            <span key={k} className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] text-slate-700">
                              {k.replace(/_/g, " ")}{" "}
                              {typeof v === "number" ? (v <= 1 ? `${(v * 100).toFixed(0)}%` : v.toFixed(1)) : (v ?? "—")}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.li>
                ))}
              </ol>
            )}
          </Card>

          {c.history.length > 0 && (
            <Card title="Previous attempts" icon={<RotateCcw className="h-4 w-4" />} bodyClassName="p-0">
              <ul className="divide-y divide-slate-200">
                {c.history.map((h) => (
                  <li key={h.id} className="flex items-center gap-4 px-5 py-3 text-sm">
                    <DecisionBadge decision={h.decision} />
                    <span className="text-slate-700">{fmtDateTime(h.started_at)}</span>
                    <span className="num ml-auto text-slate-500">score {h.scores.combined !== null ? (h.scores.combined * 100).toFixed(0) : "—"}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        {/* Right: decision */}
        <div className="space-y-6">
          <div className="glass-strong relative overflow-hidden p-5 xl:sticky xl:top-24">
            <div className="absolute inset-x-0 top-0 h-px bg-brand-gradient" />
            <div className="mb-4 flex items-center gap-2">
              <Gavel className="h-4 w-4 text-indigo-700" />
              <h3 className="text-[15px] font-semibold text-slate-900">Decision</h3>
            </div>

            {/* Maker */}
            {isMakerStage && !canMake && (
              <div className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                <p>
                  Assigned to <b className="text-slate-900">{c.assigned_to?.name}</b>. Only they can record the first decision.
                </p>
              </div>
            )}

            {canMake && !c.assigned_to && (
              <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-indigo-400/25 bg-indigo-500/10 p-3.5 text-sm text-indigo-800">
                <span>Unassigned — claim to work on it.</span>
                <Button size="sm" variant="primary" icon={<Hand className="h-3.5 w-3.5" />} loading={busy} onClick={claim}>
                  Claim
                </Button>
              </div>
            )}

            {canMake && (
              <div className="space-y-3">
                <p className="label">Step 1 · Maker</p>
                {RESOLUTIONS.map((r) => (
                  <button
                    key={r.value}
                    onClick={() => setChoice(r.value)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition",
                      choice === r.value ? TONE_CLS[r.tone] : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
                    )}
                  >
                    <r.icon className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="text-sm font-medium">{r.label}</p>
                      <p className="text-xs opacity-70">{r.desc}</p>
                    </div>
                  </button>
                ))}
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Reasoning (required, min 10 characters) — what did you hear?"
                  className="min-h-[90px]"
                />
                <DictateButton
                  onText={(t) => setNotes((n) => (n.trim() ? `${n.trim()} ${t}` : t))}
                  dictionary={[c.pensioner.full_name, c.pensioner.district, c.pensioner.ppo_number]}
                />
                <Button variant="primary" className="w-full" disabled={!choice || notes.trim().length < 10} loading={busy} onClick={decide}>
                  Submit for checker
                </Button>
                <p className="flex items-start gap-2 text-[11.5px] text-slate-500">
                  <Users2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> A different L2+ officer must confirm before it takes effect.
                </p>
              </div>
            )}

            {/* Checker */}
            {c.status === "awaiting_checker" && maker && (
              <div className="space-y-4">
                <div className="rounded-xl border border-violet-400/25 bg-violet-500/10 p-4">
                  <p className="label mb-1 text-violet-800">Maker decision</p>
                  <p className="text-sm font-semibold capitalize text-slate-900">{String(maker.decision).replace("_", " ")}</p>
                  <p className="mt-1 text-[13px] text-slate-700">“{maker.notes}”</p>
                  <p className="mt-2 text-[11.5px] text-slate-500">
                    {maker.officer_name} · {fmtDateTime(maker.at)}
                  </p>
                </div>
                {canCheck ? (
                  <>
                    <p className="label">Step 2 · Checker</p>
                    <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Checker notes (required)" className="min-h-[80px]" />
                    <DictateButton
                      onText={(t) => setNotes((n) => (n.trim() ? `${n.trim()} ${t}` : t))}
                      dictionary={[c.pensioner.full_name, c.pensioner.district]}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="success" loading={busy} disabled={notes.trim().length < 5} onClick={() => check(true)} icon={<CheckCircle2 className="h-4 w-4" />}>
                        Confirm
                      </Button>
                      <Button variant="danger" loading={busy} disabled={notes.trim().length < 5} onClick={() => check(false)} icon={<RotateCcw className="h-4 w-4" />}>
                        Overturn
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                    <p>
                      {maker.officer_id === officer?.id
                        ? "You made this decision. A different L2 officer or manager must confirm it."
                        : "Only an L2 officer or L3 manager can act as checker."}
                    </p>
                  </div>
                )}
              </div>
            )}

            {c.status === "resolved" && (
              <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-4">
                <p className="label mb-1 text-emerald-800">Resolved</p>
                <p className="text-lg font-semibold capitalize text-slate-900">{(c.resolution ?? "—").replace("_", " ")}</p>
              </div>
            )}

            <div className="mt-5 flex gap-3 rounded-xl border border-emerald-400/15 bg-emerald-500/[0.05] p-3.5 text-[12.5px] text-emerald-800">
              <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <p>Rejection never stops a pension automatically — it triggers a callback or a field visit first.</p>
            </div>
          </div>

          <Card title="Decision log" icon={<ShieldCheck className="h-4 w-4" />}>
            {c.decisions.length === 0 ? (
              <p className="text-sm text-slate-500">No decisions yet.</p>
            ) : (
              <ol className="space-y-4">
                {c.decisions.map((d, i) => (
                  <li key={i} className="flex gap-3">
                    <Avatar name={d.officer_name} size={30} />
                    <div className="min-w-0">
                      <p className="text-[13px] text-slate-900">
                        <b>{d.officer_name}</b> <span className="text-slate-500">· {d.stage}</span>
                      </p>
                      <p className="text-xs capitalize text-indigo-800">{String(d.decision).replace("_", " ")}</p>
                      <p className="mt-1 text-[12.5px] text-slate-600">{d.notes}</p>
                      <p className="mt-1 text-[11px] text-slate-400">{fmtDateTime(d.at)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
