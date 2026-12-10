"use client";

import { DictateButton } from "@/components/dictate";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BadgeCheck,
  Banknote,
  CalendarClock,
  FileText,
  HeartPulse,
  MapPin,
  Mic2,
  Phone,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Activity,
  ExternalLink,
} from "lucide-react";
import type { PensionerDetail } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useQuery } from "@/lib/hooks";
import { ago, cn, fmtDate, fmtDateTime, fmtINR, hasRole, LANGUAGE_LABEL } from "@/lib/utils";
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, Field, Input, Modal, Skeleton, Tabs, Textarea } from "@/components/ui";
import { CertificateStatusBadge, DecisionBadge, FactorScoreList, LanguageBadge, PensionerStatusBadge, ReasonChips } from "@/components/status";
import { ConsentModal } from "@/components/consent";
import { VoiceGraph } from "@/components/voice-graph";
import { useToast } from "@/components/toast";

type Tab = "overview" | "voiceprints" | "graph" | "history" | "certificates" | "signals";

export default function PensionerPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const toast = useToast();
  const [phoneBusy, setPhoneBusy] = useState(false);
  const ringPhone = async () => {
    setPhoneBusy(true);
    try {
      const r = await api.gov.phoneCall(id);
      if (r.mode === "real" && r.call_sid) toast({ tone: "success", title: "Phone is ringing", description: r.message });
      else toast({ tone: "warning", title: "No real call placed", description: r.message });
    } catch (e) {
      toast({ tone: "error", title: "Could not place call", description: errorMessage(e) });
    } finally {
      setPhoneBusy(false);
    }
  };
  const { officer } = useAuth();
  const { data: p, error, loading, reload, setData } = useQuery<PensionerDetail>(() => api.gov.pensioner(id), [id]);
  const [tab, setTab] = useState<Tab>("overview");
  const [consentOpen, setConsentOpen] = useState(false);
  const [deathOpen, setDeathOpen] = useState(false);
  const [deathSource, setDeathSource] = useState("Civil Registration System");
  const [deathNotes, setDeathNotes] = useState("");
  const [deathConfirm, setDeathConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  if (error && !p) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !p)
    return (
      <div className="space-y-6">
        <div className="glass flex items-center gap-5 p-6">
          <Skeleton className="h-20 w-20 rounded-full" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-6 w-64" />
            <Skeleton className="h-4 w-96" />
          </div>
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  if (!p) return null;

  const canL2 = hasRole(officer?.role, "L2_OFFICER");
  const deceased = p.status === "deceased" || p.status === "suspended";

  const reportDeath = async () => {
    setBusy(true);
    try {
      const updated = await api.gov.reportDeath(p.id, { source: deathSource, notes: deathNotes.trim() || undefined });
      setData({ ...p, ...updated });
      toast({ tone: "warning", title: "Death reported", description: "Pension is suspended and the disbursing agency has been notified." });
      setDeathOpen(false);
      void reload();
    } catch (e) {
      toast({ tone: "error", title: "Could not report death", description: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  const tabs: { value: Tab; label: string; count?: number }[] = [
    { value: "overview", label: "Overview" },
    { value: "voiceprints", label: "Voiceprints", count: p.voiceprints.length },
    { value: "graph", label: "Voice graph" },
    { value: "history", label: "Verification history", count: p.sessions.length },
    { value: "certificates", label: "Certificates", count: p.certificates.length },
    { value: "signals", label: "Passive signals", count: p.passive_signals.length },
  ];

  return (
    <div>
      <Link href="/pensioners" className="mb-5 inline-flex items-center gap-1.5 text-[13px] text-slate-600 transition hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Registry
      </Link>

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="glass relative overflow-hidden p-6">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center">
          <div className="flex items-center gap-5">
            <div className="relative">
              <Avatar name={p.full_name} size={76} />
              {p.voiceprint_active && (
                <span className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full border-2 border-slate-200 bg-violet-500 text-white" title="Voiceprint active">
                  <Mic2 className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-display text-2xl font-semibold text-slate-900">{p.full_name}</h1>
                <PensionerStatusBadge status={p.status} />
              </div>
              {p.full_name_native && <p className="mt-0.5 text-lg text-slate-700">{p.full_name_native}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-slate-600">
                <span className="font-mono">{p.ppo_number}</span>
                <span>
                  {p.age} yrs · {p.gender === "F" ? "Female" : p.gender === "M" ? "Male" : "Other"}
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {p.district}, {p.state}
                </span>
                <LanguageBadge language={p.language} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 lg:ml-auto">
            {!p.consent_recorded && !deceased && (
              <Button variant="outline" icon={<ShieldCheck className="h-4 w-4" />} onClick={() => setConsentOpen(true)}>
                Record consent
              </Button>
            )}
            {!deceased && (
              <Link href={`/pensioners/${p.id}/enroll`}>
                <Button variant={p.voiceprint_active ? "secondary" : "primary"} icon={<Mic2 className="h-4 w-4" />}>
                  {p.voiceprint_active ? "Re-enroll voice" : "Enroll voice"}
                </Button>
              </Link>
            )}
            {p.voiceprint_active && !deceased && (
              <Button variant={p.voiceprint_active ? "primary" : "secondary"} icon={<PhoneCall className="h-4 w-4" />} onClick={() => router.push(`/calls?pensioner=${p.id}`)}>
                Assisted verification
              </Button>
            )}
            {p.voiceprint_active && !deceased && (
              <Button variant="secondary" icon={<Phone className="h-4 w-4" />} loading={phoneBusy} onClick={ringPhone}>
                Call pensioner&apos;s phone
              </Button>
            )}
            {canL2 && !deceased && (
              <Button variant="ghost" className="text-rose-700 hover:bg-rose-500/10 hover:text-rose-800" icon={<Skull className="h-4 w-4" />} onClick={() => setDeathOpen(true)}>
                Report death
              </Button>
            )}
          </div>
        </div>

        <div className="relative mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <MiniStat icon={BadgeCheck} label="Certificate" value={p.certificate_valid_until ? `Valid to ${fmtDate(p.certificate_valid_until)}` : "None this cycle"} tone={p.certificate_valid_until ? "emerald" : "slate"} />
          <MiniStat icon={CalendarClock} label="Last verified" value={p.last_verified_at ? ago(p.last_verified_at) : "Never"} />
          <MiniStat icon={Banknote} label="Monthly pension" value={fmtINR(p.monthly_amount)} />
          <MiniStat icon={ShieldCheck} label="Consent" value={p.consent_recorded ? "Recorded" : "Not recorded"} tone={p.consent_recorded ? "emerald" : "amber"} />
        </div>
      </motion.div>

      <div className="mt-6">
        <Tabs layoutId="p-tabs" tabs={tabs} value={tab} onChange={setTab} />
      </div>

      <div className="mt-5">
        {tab === "overview" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <Card title="Contact" icon={<Phone className="h-4 w-4" />}>
              <Detail label="Mobile" value={p.phone} mono />
              <Detail label="Alternate" value={p.alt_phone || "—"} mono />
              <Detail label="Call language" value={LANGUAGE_LABEL[p.language]} />
              <Detail label="Address" value={p.address} />
            </Card>
            <Card title="Pension & bank" icon={<Banknote className="h-4 w-4" />}>
              <Detail label="Pension type" value={p.pension_type.replace("_", " ")} />
              <Detail label="Monthly" value={fmtINR(p.monthly_amount)} />
              <Detail label="Bank" value={`${p.bank_name} · ${p.bank_branch}`} />
              <Detail label="Account" value={`•••• ${p.bank_account_last4}`} mono />
              <Detail label="Aadhaar" value={p.aadhaar_last4 ? `•••• •••• ${p.aadhaar_last4}` : "Not provided"} mono />
            </Card>
            <Card title="Latest verification" icon={<Activity className="h-4 w-4" />}>
              {p.sessions[0] ? (
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <DecisionBadge decision={p.sessions[0].decision} />
                    <span className="text-xs text-slate-500">{fmtDateTime(p.sessions[0].started_at)}</span>
                  </div>
                  <FactorScoreList scores={p.sessions[0].scores} reasons={p.sessions[0].reason_codes} compact />
                  <ReasonChips codes={p.sessions[0].reason_codes} className="mt-4" />
                </div>
              ) : (
                <p className="text-sm text-slate-500">No verification calls yet.</p>
              )}
            </Card>
          </div>
        )}

        {tab === "voiceprints" && (
          <Card bodyClassName="p-0">
            {p.voiceprints.length === 0 ? (
              <EmptyState
                title="No voiceprint yet"
                description="Enroll the pensioner’s voice to enable phone-based verification."
                action={
                  <Link href={`/pensioners/${p.id}/enroll`}>
                    <Button variant="primary" size="sm" icon={<Mic2 className="h-4 w-4" />}>
                      Enroll voice
                    </Button>
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-slate-200">
                {p.voiceprints.map((v) => (
                  <li key={v.id} className="flex flex-wrap items-center gap-5 px-5 py-4">
                    <div className={cn("grid h-11 w-11 place-items-center rounded-xl border", v.active ? "border-violet-400/30 bg-violet-500/15 text-violet-800" : "border-slate-200 text-slate-500")}>
                      <Mic2 className="h-5 w-5" />
                    </div>
                    <div className="min-w-[180px] flex-1">
                      <p className="text-sm font-medium text-slate-900">
                        {v.kind === "enrollment" ? "Enrollment voiceprint" : "Adapted voiceprint"}{" "}
                        {v.active ? <Badge tone="emerald" dot className="ml-2">Active</Badge> : <Badge tone="slate" className="ml-2">Retired</Badge>}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {v.engine} · {v.samples} samples · {v.channel} channel · {fmtDateTime(v.created_at)}
                      </p>
                    </div>
                    <div className="w-48">
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="text-slate-600">Quality</span>
                        <span className="num text-slate-900">{Math.round(v.quality_score * 100)}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${v.quality_score * 100}%` }} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {tab === "graph" && (
          <Card title="Voice match graph" subtitle="Each call is linked to the enrolled voiceprint by its voice-match score. Drag nodes to explore; tap one for the factor breakdown." icon={<Activity className="h-4 w-4" />}>
            <VoiceGraph name={p.full_name} voiceprints={p.voiceprints} sessions={p.sessions} />
          </Card>
        )}

        {tab === "history" && (
          <Card bodyClassName="p-0">
            {p.sessions.length === 0 ? (
              <EmptyState title="No verification history" description="Calls will appear here once a campaign reaches this pensioner." />
            ) : (
              <ol className="relative px-6 py-6">
                <span className="absolute bottom-6 left-[39px] top-6 w-px bg-gradient-to-b from-indigo-400/40 via-slate-200 to-transparent" />
                {p.sessions.map((s, i) => (
                  <motion.li key={s.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="relative mb-6 flex gap-5 last:mb-0">
                    <span
                      className={cn(
                        "relative z-[1] mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-slate-200",
                        s.decision === "verified" ? "bg-emerald-500" : s.decision === "review" ? "bg-amber-500" : s.decision ? "bg-rose-500" : "bg-cyan-500"
                      )}
                    >
                      <PhoneCall className="h-3.5 w-3.5 text-slate-900" />
                    </span>
                    <div className="glass flex-1 p-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <DecisionBadge decision={s.decision} />
                        <span className="text-[13px] text-slate-900">
                          {s.channel.replace("_", " ")} · attempt {s.attempt}
                        </span>
                        <span className="text-xs text-slate-500">
                          {fmtDateTime(s.started_at)} {s.duration_s ? `· ${Math.round(s.duration_s)}s` : ""}
                        </span>
                      </div>
                      <div className="mt-4 grid gap-5 md:grid-cols-[1fr_1fr]">
                        <FactorScoreList scores={s.scores} reasons={s.reason_codes} compact />
                        <div>
                          <p className="label mb-2">Reason codes</p>
                          <ReasonChips codes={s.reason_codes} />
                        </div>
                      </div>
                    </div>
                  </motion.li>
                ))}
              </ol>
            )}
          </Card>
        )}

        {tab === "certificates" && (
          <Card bodyClassName="p-0">
            {p.certificates.length === 0 ? (
              <EmptyState title="No certificates issued" description="A signed life certificate is issued automatically after a successful verification." />
            ) : (
              <ul className="divide-y divide-slate-200">
                {p.certificates.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-5 px-5 py-4">
                    <div className="grid h-11 w-11 place-items-center rounded-xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-800">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-[200px] flex-1">
                      <p className="font-mono text-sm text-slate-900">{c.certificate_number}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Cycle {c.cycle} · {c.method.replace("_", " ")} · issued {fmtDate(c.issued_at)} · valid to {fmtDate(c.valid_until)}
                      </p>
                    </div>
                    <CertificateStatusBadge status={c.status} />
                    <a href={api.fileUrl(c.pdf_url)} target="_blank" rel="noreferrer">
                      <Button size="sm" icon={<ExternalLink className="h-3.5 w-3.5" />}>
                        PDF
                      </Button>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {tab === "signals" && (
          <Card
            title="Passive life signals"
            subtitle="Activity seen in other systems. Recent signals let smart scheduling skip a call entirely."
            icon={<HeartPulse className="h-4 w-4" />}
            bodyClassName="p-0"
          >
            {p.passive_signals.length === 0 ? (
              <EmptyState title="No passive signals" description="Connect bank, Aadhaar-authentication and health-record adapters to see signals here." />
            ) : (
              <ul className="divide-y divide-slate-200">
                {p.passive_signals.map((s, i) => (
                  <li key={i} className="flex items-center gap-4 px-5 py-3.5">
                    <span className="grid h-9 w-9 place-items-center rounded-lg border border-cyan-400/20 bg-cyan-500/10 text-cyan-700">
                      <HeartPulse className="h-4 w-4" />
                    </span>
                    <div className="flex-1">
                      <p className="text-sm text-slate-900">{s.source}</p>
                      <p className="text-xs text-slate-500">{s.detail}</p>
                    </div>
                    <span className="text-xs text-slate-500">{ago(s.observed_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>

      <ConsentModal open={consentOpen} onClose={() => setConsentOpen(false)} pensioner={p} onDone={(np) => setData({ ...p, ...np })} />

      <Modal
        open={deathOpen}
        onClose={() => setDeathOpen(false)}
        title="Report death"
        subtitle="Suspends pension and revokes any valid certificate. This is reviewed and cannot be undone from the console."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeathOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy} disabled={deathConfirm.trim().toUpperCase() !== p.ppo_number.toUpperCase()} onClick={reportDeath}>
              Confirm and suspend
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex gap-3 rounded-xl border border-rose-400/25 bg-rose-500/10 p-4 text-sm text-rose-800">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
            <p>
              You are reporting <b>{p.full_name}</b> ({p.ppo_number}) as deceased. Family pension, if applicable, must be initiated separately.
            </p>
          </div>
          <Field label="Source of information">
            <Input value={deathSource} onChange={(e) => setDeathSource(e.target.value)} />
          </Field>
          <Field label="Notes">
            <Textarea value={deathNotes} onChange={(e) => setDeathNotes(e.target.value)} placeholder="Death certificate number, informant, date of death" />
            <DictateButton className="mt-2" onText={(t) => setDeathNotes((n) => (n.trim() ? `${n.trim()} ${t}` : t))} dictionary={[p.full_name, p.ppo_number, p.district]} />
          </Field>
          <Field label={`Type the PPO number (${p.ppo_number}) to confirm`}>
            <Input value={deathConfirm} onChange={(e) => setDeathConfirm(e.target.value)} className="font-mono" />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

function MiniStat({ icon: Icon, label, value, tone = "neutral" }: { icon: typeof Phone; label: string; value: string; tone?: "neutral" | "emerald" | "amber" | "slate" }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
      <div className="flex items-center gap-2">
        <Icon className={cn("h-3.5 w-3.5", tone === "emerald" ? "text-emerald-700" : tone === "amber" ? "text-amber-700" : "text-slate-500")} />
        <p className="label text-[10px]">{label}</p>
      </div>
      <p className={cn("mt-1.5 truncate text-sm font-medium", tone === "emerald" ? "text-emerald-800" : tone === "amber" ? "text-amber-800" : "text-slate-900")}>{value}</p>
    </div>
  );
}

function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-4 border-b border-slate-200 py-2.5 text-[13px] last:border-0">
      <span className="text-slate-500">{label}</span>
      <span className={cn("text-right capitalize text-slate-800", mono && "font-mono normal-case")}>{value}</span>
    </div>
  );
}
