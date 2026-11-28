"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { CalendarRange, HeartPulse, Megaphone, PhoneOutgoing, Plus, Rocket, Sparkles, Target, BadgeCheck } from "lucide-react";
import type { Campaign, Language } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { cn, fmtDate, fmtNum, LANGUAGE_LABEL } from "@/lib/utils";
import { Badge, Button, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Select, Skeleton } from "@/components/ui";
import { useToast } from "@/components/toast";

const DISTRICTS = ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Tirunelveli", "Vellore", "Erode", "Thanjavur"];

function todayPlus(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function CampaignsPage() {
  const toast = useToast();
  const { data, error, loading, reload } = useQuery<Campaign[]>(() => api.gov.campaigns(), [], { interval: 10000 });
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [start, setStart] = useState(todayPlus(1));
  const [end, setEnd] = useState(todayPlus(30));
  const [district, setDistrict] = useState("");
  const [language, setLanguage] = useState<Language | "">("");
  const [saving, setSaving] = useState(false);
  const [launching, setLaunching] = useState<string | null>(null);

  const create = async () => {
    if (name.trim().length < 3 || !start || !end || end < start) return;
    setSaving(true);
    try {
      await api.gov.createCampaign({ name: name.trim(), window_start: start, window_end: end, district: district || undefined, language: language || undefined });
      toast({ tone: "success", title: "Campaign created", description: "Review the targeting, then launch." });
      setOpen(false);
      setName("");
      void reload();
    } catch (e) {
      toast({ tone: "error", title: "Could not create campaign", description: errorMessage(e) });
    } finally {
      setSaving(false);
    }
  };

  const launch = async (c: Campaign) => {
    setLaunching(c.id);
    try {
      const r = await api.gov.launchCampaign(c.id);
      toast({ tone: "success", title: "Campaign launched", description: `${fmtNum(r.targeted)} targeted · ${fmtNum(r.skipped_passive)} skipped via passive signals` });
      void reload();
    } catch (e) {
      toast({ tone: "error", title: "Launch failed", description: errorMessage(e) });
    } finally {
      setLaunching(null);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Outreach"
        title="Verification campaigns"
        description="Schedule outbound verification calls across a window. Calls are spread evenly between 9 am and 6 pm, retried on no-answer, and never placed on Sundays."
        actions={
          <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>
            New campaign
          </Button>
        }
      />

      <div className="mb-6 flex items-start gap-4 rounded-2xl border border-cyan-400/20 bg-gradient-to-r from-cyan-500/[0.08] via-indigo-500/[0.05] to-transparent p-5">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cyan-500/15 text-cyan-300">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-semibold text-white">Smart scheduling</p>
          <p className="mt-1 text-[13px] text-slate-400">
            Pensioners with a recent passive life signal — a biometric bank withdrawal, an Aadhaar authentication, a hospital visit — are skipped automatically. Fewer
            calls, less disturbance for the elderly, lower cost.
          </p>
        </div>
      </div>

      {error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading && !data ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-64 rounded-2xl" />
          ))}
        </div>
      ) : data && data.length === 0 ? (
        <div className="glass">
          <EmptyState
            title="No campaigns yet"
            description="Create your first campaign to start verifying pensioners by phone."
            icon={<Megaphone className="h-3.5 w-3.5" />}
            action={
              <Button variant="primary" size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>
                New campaign
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {data?.map((c, i) => {
            const callable = Math.max(0, c.targeted - c.skipped_passive);
            const calledPct = callable ? c.called / callable : 0;
            const verifiedPct = c.targeted ? (c.verified + c.skipped_passive) / c.targeted : 0;
            return (
              <motion.div key={c.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass relative overflow-hidden p-6">
                <div
                  className={cn(
                    "pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full blur-3xl",
                    c.status === "running" ? "bg-emerald-500/20" : c.status === "draft" ? "bg-indigo-500/20" : "bg-slate-500/10"
                  )}
                />
                <div className="relative flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-semibold text-white">{c.name}</h3>
                      <Badge tone={c.status === "running" ? "emerald" : c.status === "draft" ? "indigo" : "slate"} dot pulse={c.status === "running"}>
                        {c.status[0].toUpperCase() + c.status.slice(1)}
                      </Badge>
                    </div>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <CalendarRange className="h-3.5 w-3.5" />
                        {fmtDate(c.window_start)} – {fmtDate(c.window_end)}
                      </span>
                      <span>Cycle {c.cycle}</span>
                      {c.district && <span>{c.district}</span>}
                      {c.language && <span>{LANGUAGE_LABEL[c.language]}</span>}
                    </p>
                  </div>
                  {c.status === "draft" && (
                    <Button variant="primary" size="sm" loading={launching === c.id} icon={<Rocket className="h-3.5 w-3.5" />} onClick={() => launch(c)}>
                      Launch
                    </Button>
                  )}
                </div>

                <div className="relative mt-6 grid grid-cols-4 gap-3">
                  {[
                    { icon: Target, label: "Targeted", v: c.targeted, cls: "text-white" },
                    { icon: HeartPulse, label: "Skipped", v: c.skipped_passive, cls: "text-cyan-300" },
                    { icon: PhoneOutgoing, label: "Called", v: c.called, cls: "text-indigo-200" },
                    { icon: BadgeCheck, label: "Verified", v: c.verified, cls: "text-emerald-300" },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                      <s.icon className="h-3.5 w-3.5 text-slate-500" />
                      <p className={cn("num mt-2 text-xl font-semibold", s.cls)}>{fmtNum(s.v)}</p>
                      <p className="text-[11px] text-slate-500">{s.label}</p>
                    </div>
                  ))}
                </div>

                <div className="relative mt-5 space-y-3">
                  <div>
                    <div className="mb-1.5 flex justify-between text-xs">
                      <span className="text-slate-400">Calls placed</span>
                      <span className="num text-slate-300">{Math.round(calledPct * 100)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/[0.06]">
                      <motion.div className="h-full rounded-full bg-brand-gradient" initial={{ width: 0 }} animate={{ width: `${calledPct * 100}%` }} transition={{ duration: 0.9 }} />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1.5 flex justify-between text-xs">
                      <span className="text-slate-400">Life confirmed (incl. passive)</span>
                      <span className="num text-slate-300">{Math.round(verifiedPct * 100)}%</span>
                    </div>
                    <div className="flex h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <motion.div className="h-full bg-cyan-400" initial={{ width: 0 }} animate={{ width: `${c.targeted ? (c.skipped_passive / c.targeted) * 100 : 0}%` }} transition={{ duration: 0.9 }} />
                      <motion.div className="h-full bg-emerald-400" initial={{ width: 0 }} animate={{ width: `${c.targeted ? (c.verified / c.targeted) * 100 : 0}%` }} transition={{ duration: 0.9, delay: 0.2 }} />
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New verification campaign"
        subtitle="Targets enrolled pensioners without a valid certificate for the current cycle."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" loading={saving} disabled={name.trim().length < 3 || end < start} onClick={create}>
              Create campaign
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Campaign name" className="sm:col-span-2" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Chennai — December cycle" />
          </Field>
          <Field label="Window start" required>
            <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Window end" required error={end < start ? "End must be after start" : null}>
            <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
          <Field label="District" hint="Leave blank for all districts">
            <Select value={district} onChange={(e) => setDistrict(e.target.value)}>
              <option value="">All districts</option>
              {DISTRICTS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
          </Field>
          <Field label="Language" hint="Leave blank for all languages">
            <Select value={language} onChange={(e) => setLanguage(e.target.value as Language | "")}>
              <option value="">All languages</option>
              {(["ta", "hi", "te", "en"] as Language[]).map((l) => (
                <option key={l} value={l}>
                  {LANGUAGE_LABEL[l]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Modal>
    </div>
  );
}
