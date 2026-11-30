"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Headphones,
  Laptop,
  Mic,
  PhoneCall,
  RotateCcw,
  ShieldCheck,
  Square,
  Upload,
  XCircle,
  Sparkles,
  Info,
} from "lucide-react";
import type { AudioQuality, EnrollmentComplete, EnrollmentStart, PensionerDetail } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { useRecorder } from "@/lib/recorder";
import { cn, LANGUAGE_LABEL } from "@/lib/utils";
import { Avatar, Badge, Button, Card, ErrorState, Skeleton } from "@/components/ui";
import { ScoreRing } from "@/components/status";
import { LevelRing, LiveWaveform } from "@/components/waveform";
import { ConsentPanel } from "@/components/consent";
import { useToast } from "@/components/toast";

type Channel = "browser" | "phone";

interface SampleResult {
  prompt_id: string;
  quality: AudioQuality;
}

const CHECKLIST = [
  "Pensioner’s identity physically checked against PPO book and Aadhaar card",
  "Quiet room — fans, TV and traffic noise reduced",
  "Pensioner speaks naturally, at their usual pace and volume",
  "Phone or mic held normally, about a hand’s width from the mouth",
  "At least three samples on different prompts",
  "Pensioner — not a relative — is the only voice recorded",
];

export default function EnrollPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { data: p, error, loading, reload, setData } = useQuery<PensionerDetail>(() => api.gov.pensioner(id), [id]);

  const [channel, setChannel] = useState<Channel>("phone");
  const [session, setSession] = useState<EnrollmentStart | null>(null);
  const [starting, setStarting] = useState(false);
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<Record<string, SampleResult>>({});
  const [uploading, setUploading] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [done, setDone] = useState<EnrollmentComplete | null>(null);
  const [checked, setChecked] = useState<boolean[]>(() => CHECKLIST.map(() => false));

  const rec = useRecorder({ maxSeconds: 30 });

  const prompt = session?.prompts[idx];
  const passed = Object.values(results).filter((r) => r.quality.ok).length;
  const required = session?.required_samples ?? 3;
  const current = prompt ? results[prompt.id] : undefined;

  useEffect(() => {
    rec.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  if (error && !p) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !p) return <Skeleton className="h-[520px]" />;
  if (!p) return null;

  const start = async () => {
    setStarting(true);
    try {
      const s = await api.gov.startEnrollment(p.id, channel);
      setSession(s);
      setIdx(0);
      setResults({});
    } catch (e) {
      toast({ tone: "error", title: "Could not start enrolment", description: errorMessage(e) });
    } finally {
      setStarting(false);
    }
  };

  const upload = async () => {
    if (!session || !prompt || !rec.blob) return;
    setUploading(true);
    try {
      const r = await api.gov.uploadSample(session.enrollment_id, prompt.id, rec.blob);
      setResults((x) => ({ ...x, [prompt.id]: { prompt_id: prompt.id, quality: r.quality } }));
      if (r.quality.ok) {
        toast({ tone: "success", title: `Sample ${passed + 1} accepted`, description: `${r.quality.duration_s.toFixed(1)}s · SNR ${r.quality.snr_db.toFixed(0)} dB` });
      } else {
        toast({ tone: "warning", title: "Sample needs a re-record", description: r.quality.issues.join(" · ") || "Quality below threshold" });
      }
    } catch (e) {
      toast({ tone: "error", title: "Upload failed", description: errorMessage(e) });
    } finally {
      setUploading(false);
    }
  };

  const complete = async () => {
    if (!session) return;
    setCompleting(true);
    try {
      const r = await api.gov.completeEnrollment(session.enrollment_id);
      setDone(r);
      setData({ ...p, ...r.pensioner });
    } catch (e) {
      toast({ tone: "error", title: "Could not create voiceprint", description: errorMessage(e) });
    } finally {
      setCompleting(false);
    }
  };

  /* ---------- Success ---------- */
  if (done) {
    return (
      <div className="mx-auto max-w-3xl pt-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass relative overflow-hidden p-10 text-center">
          <div className="pointer-events-none absolute inset-x-0 -top-32 mx-auto h-64 w-64 rounded-full bg-violet-500/30 blur-3xl" />
          <div className="relative flex justify-center">
            <ScoreRing value={done.voiceprint.quality_score} size={168} label="Voiceprint" />
          </div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
            <Badge tone="emerald" dot className="mt-6">
              Voiceprint active
            </Badge>
            <h2 className="mt-4 font-display text-3xl font-semibold text-slate-900">{p.full_name} is enrolled</h2>
            <p className="mx-auto mt-3 max-w-lg text-sm text-slate-600">
              {done.voiceprint.samples} samples · {done.voiceprint.engine} · {done.voiceprint.channel} channel. The pensioner can now prove life with a short phone
              call in {LANGUAGE_LABEL[p.language]} — no travel, no fingerprints.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href={`/calls?pensioner=${p.id}`}>
                <Button variant="primary" size="lg" icon={<PhoneCall className="h-4 w-4" />}>
                  Run a test verification call
                </Button>
              </Link>
              <Link href={`/pensioners/${p.id}`}>
                <Button size="lg">Back to profile</Button>
              </Link>
            </div>
          </motion.div>
        </motion.div>
      </div>
    );
  }

  return (
    <div>
      <Link href={`/pensioners/${p.id}`} className="mb-5 inline-flex items-center gap-1.5 text-[13px] text-slate-600 transition hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> {p.full_name}
      </Link>

      <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="label mb-2 flex items-center gap-2 text-violet-700">
            <Sparkles className="h-3.5 w-3.5" /> Voice enrolment studio
          </p>
          <h1 className="font-display text-[28px] font-semibold tracking-tight text-slate-900">Capture voiceprint</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">Three short, natural samples on different prompts create a robust voiceprint. Each sample is quality-checked instantly.</p>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-2 pr-4">
          <Avatar name={p.full_name} size={40} />
          <div>
            <p className="text-sm font-medium text-slate-900">{p.full_name}</p>
            <p className="font-mono text-[11px] text-slate-500">
              {p.ppo_number} · {LANGUAGE_LABEL[p.language]}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {/* Step 1 — consent */}
          <StepCard n={1} title="Informed consent" done={p.consent_recorded}>
            {p.consent_recorded ? (
              <p className="flex items-center gap-2 text-sm text-emerald-800">
                <ShieldCheck className="h-4 w-4" /> Consent recorded. Biometric processing permitted.
              </p>
            ) : (
              <ConsentPanel pensioner={p} onDone={(np) => setData({ ...p, ...np })} compact />
            )}
          </StepCard>

          {/* Step 2 — channel */}
          <StepCard n={2} title="Capture channel" done={!!session} disabled={!p.consent_recorded}>
            <div className="grid gap-3 md:grid-cols-2">
              <ChannelOption
                active={channel === "phone"}
                disabled={!!session}
                onClick={() => setChannel("phone")}
                icon={<PhoneCall className="h-5 w-5" />}
                title="Phone channel"
                badge="Recommended"
                text="Audio is band-limited on the server to 8 kHz telephony, matching how verification calls sound. Prevents enrolment/verification channel mismatch."
              />
              <ChannelOption
                active={channel === "browser"}
                disabled={!!session}
                onClick={() => setChannel("browser")}
                icon={<Laptop className="h-5 w-5" />}
                title="Browser microphone"
                text="Wideband capture from this device’s mic. Use only when the pensioner will verify via assisted calls from this office."
              />
            </div>
            {!session && (
              <div className="mt-5 flex justify-end">
                <Button variant="primary" onClick={start} loading={starting} disabled={!p.consent_recorded} icon={<Mic className="h-4 w-4" />}>
                  Start enrolment
                </Button>
              </div>
            )}
          </StepCard>

          {/* Step 3 — record */}
          <StepCard n={3} title="Record samples" done={passed >= required} disabled={!session}>
            {session && prompt ? (
              <div>
                <div className="mb-5 flex flex-wrap items-center gap-2">
                  {session.prompts.map((pr, i) => {
                    const r = results[pr.id];
                    return (
                      <button
                        key={pr.id}
                        onClick={() => !rec.recording && setIdx(i)}
                        className={cn(
                          "flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs transition",
                          i === idx ? "border-indigo-400/50 bg-indigo-500/15 text-slate-900" : "border-slate-200 text-slate-600 hover:border-slate-300",
                          r?.quality.ok && "border-emerald-400/30 text-emerald-800"
                        )}
                      >
                        {r?.quality.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : r ? <XCircle className="h-3.5 w-3.5 text-amber-700" /> : <Circle className="h-3.5 w-3.5" />}
                        Prompt {i + 1}
                      </button>
                    );
                  })}
                  <span className="ml-auto text-xs text-slate-600">
                    <span className="num text-slate-900">{passed}</span> / {required} accepted
                  </span>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div key={prompt.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
                    <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-indigo-500/[0.12] via-violet-500/[0.06] to-cyan-500/[0.08] p-8">
                      <p className="label mb-4">Ask the pensioner to say</p>
                      <p className="font-display text-[28px] font-medium leading-snug text-slate-900 md:text-[32px]">{prompt.text}</p>
                      {prompt.text_en !== prompt.text && <p className="mt-3 text-[15px] text-slate-600">“{prompt.text_en}”</p>}
                      <p className="mt-4 text-xs text-slate-500">Minimum {prompt.min_seconds}s of natural speech · free speech is fine if they add their own words</p>
                    </div>

                    <div className="mt-6 grid items-center gap-6 md:grid-cols-[auto_1fr]">
                      <div className="flex flex-col items-center">
                        <button
                          onClick={() => (rec.recording ? rec.stop() : void rec.start())}
                          className={cn(
                            "relative grid h-28 w-28 place-items-center rounded-full text-slate-900 transition",
                            rec.recording ? "bg-rose-500 shadow-[0_0_60px_-10px_rgba(244,63,94,0.8)]" : "bg-brand-gradient shadow-glow hover:scale-[1.03]"
                          )}
                          aria-label={rec.recording ? "Stop recording" : "Start recording"}
                        >
                          <LevelRing level={rec.level} active={rec.recording} />
                          {rec.recording ? <Square className="relative h-8 w-8 fill-white" /> : <Mic className="relative h-10 w-10" />}
                        </button>
                        <p className="mt-3 text-xs text-slate-600">{rec.recording ? "Tap to stop" : rec.blob ? "Tap to re-record" : "Tap to record"}</p>
                      </div>

                      <div>
                        <LiveWaveform levels={rec.levels} active={rec.recording} />
                        <div className="mt-2 flex items-center justify-between text-xs">
                          <span className="num text-slate-700">{rec.elapsed.toFixed(1)}s</span>
                          {rec.recording && rec.elapsed < prompt.min_seconds ? (
                            <span className="text-amber-700">Keep speaking · {Math.ceil(prompt.min_seconds - rec.elapsed)}s more</span>
                          ) : rec.recording ? (
                            <span className="text-emerald-700">Minimum reached — stop when they finish</span>
                          ) : null}
                        </div>
                        <div className="mt-2 h-1 rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all"
                            style={{ width: `${Math.min(100, (rec.elapsed / prompt.min_seconds) * 100)}%` }}
                          />
                        </div>
                        {rec.error && <p className="mt-3 text-sm text-rose-700">{rec.error}</p>}
                      </div>
                    </div>

                    {rec.url && !rec.recording && (
                      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 md:flex-row md:items-center">
                        <Headphones className="h-5 w-5 shrink-0 text-indigo-700" />
                        <audio controls src={rec.url} className="flex-1" />
                        <div className="flex gap-2">
                          <Button variant="ghost" size="sm" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => rec.reset()}>
                            Discard
                          </Button>
                          <Button variant="primary" size="sm" loading={uploading} icon={<Upload className="h-3.5 w-3.5" />} onClick={upload}>
                            Check & save sample
                          </Button>
                        </div>
                      </motion.div>
                    )}

                    {current && <QualityReport q={current.quality} />}

                    <div className="mt-6 flex items-center justify-between">
                      <Button variant="ghost" size="sm" disabled={idx === 0 || rec.recording} onClick={() => setIdx((i) => i - 1)} icon={<ArrowLeft className="h-3.5 w-3.5" />}>
                        Previous prompt
                      </Button>
                      {passed >= required ? (
                        <Button variant="primary" loading={completing} onClick={complete} icon={<Sparkles className="h-4 w-4" />}>
                          Create voiceprint
                        </Button>
                      ) : (
                        <Button size="sm" disabled={idx >= session.prompts.length - 1 || rec.recording} onClick={() => setIdx((i) => i + 1)}>
                          Next prompt <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Start enrolment to receive prompts in {LANGUAGE_LABEL[p.language]}.</p>
            )}
          </StepCard>
        </div>

        {/* Checklist */}
        <aside className="space-y-6">
          <Card title="Best-practice checklist" subtitle="Tick each before recording" icon={<ShieldCheck className="h-4 w-4" />}>
            <ul className="space-y-2.5">
              {CHECKLIST.map((c, i) => (
                <li key={c}>
                  <button
                    onClick={() => setChecked((xs) => xs.map((x, j) => (j === i ? !x : x)))}
                    className="flex w-full items-start gap-3 rounded-xl p-2 text-left transition hover:bg-slate-50"
                  >
                    <span
                      className={cn(
                        "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition",
                        checked[i] ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-800" : "border-slate-300"
                      )}
                    >
                      {checked[i] && <CheckCircle2 className="h-3.5 w-3.5" />}
                    </span>
                    <span className={cn("text-[13px] leading-snug", checked[i] ? "text-slate-700" : "text-slate-600")}>{c}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-4">
              <div className="mb-1 flex justify-between text-xs text-slate-500">
                <span>Readiness</span>
                <span className="num">
                  {checked.filter(Boolean).length}/{CHECKLIST.length}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100">
                <motion.div className="h-full rounded-full bg-brand-gradient" animate={{ width: `${(checked.filter(Boolean).length / CHECKLIST.length) * 100}%` }} />
              </div>
            </div>
          </Card>

          <Card title="What makes a good sample" icon={<Info className="h-4 w-4" />}>
            <ul className="space-y-3 text-[13px] text-slate-600">
              <li><span className="text-slate-900">Speech ratio ≥ 50%</span> — most of the clip is the pensioner talking.</li>
              <li><span className="text-slate-900">SNR ≥ 15 dB</span> — voice clearly louder than background noise.</li>
              <li><span className="text-slate-900">Clipping &lt; 1%</span> — not too close to the mic or shouting.</li>
              <li><span className="text-slate-900">Different prompts</span> — varied phonetics make matching robust to colds and ageing.</li>
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function StepCard({ n, title, done, disabled, children }: { n: number; title: string; done?: boolean; disabled?: boolean; children: React.ReactNode }) {
  return (
    <section className={cn("glass relative overflow-hidden transition", disabled && "pointer-events-none opacity-40")}>
      <header className="flex items-center gap-3 border-b border-slate-200 px-6 py-4">
        <span
          className={cn(
            "grid h-7 w-7 place-items-center rounded-full text-xs font-semibold",
            done ? "bg-emerald-500 text-white" : "border border-indigo-400/40 bg-indigo-500/15 text-indigo-800"
          )}
        >
          {done ? <CheckCircle2 className="h-4 w-4" /> : n}
        </span>
        <h3 className="text-[15px] font-semibold text-slate-900">{title}</h3>
      </header>
      <div className="p-6">{children}</div>
    </section>
  );
}

function ChannelOption({
  active,
  disabled,
  onClick,
  icon,
  title,
  text,
  badge,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  text: string;
  badge?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex gap-4 rounded-2xl border p-5 text-left transition disabled:cursor-not-allowed",
        active ? "border-indigo-400/50 bg-gradient-to-br from-indigo-500/15 to-transparent shadow-glow" : "border-slate-200 bg-slate-50 hover:border-slate-300"
      )}
    >
      <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl border", active ? "border-indigo-400/40 text-indigo-800" : "border-slate-200 text-slate-500")}>
        {icon}
      </span>
      <div>
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          {title} {badge && <Badge tone="cyan">{badge}</Badge>}
        </p>
        <p className="mt-1 text-[13px] leading-relaxed text-slate-600">{text}</p>
      </div>
    </button>
  );
}

function QualityReport({ q }: { q: AudioQuality }) {
  const checks = [
    { label: "Duration", value: `${q.duration_s.toFixed(1)}s`, ok: q.duration_s >= 3 },
    { label: "Speech ratio", value: `${Math.round(q.speech_ratio * 100)}%`, ok: q.speech_ratio >= 0.5 },
    { label: "SNR", value: `${q.snr_db.toFixed(0)} dB`, ok: q.snr_db >= 15 },
    { label: "Clipping", value: `${(q.clipping * 100).toFixed(1)}%`, ok: q.clipping < 0.01 },
  ];
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("mt-5 rounded-2xl border p-5", q.ok ? "border-emerald-400/25 bg-emerald-500/[0.06]" : "border-amber-400/25 bg-amber-500/[0.06]")}
    >
      <div className="mb-4 flex items-center gap-2">
        {q.ok ? <CheckCircle2 className="h-5 w-5 text-emerald-700" /> : <XCircle className="h-5 w-5 text-amber-700" />}
        <p className="text-sm font-semibold text-slate-900">{q.ok ? "Sample accepted" : "Please re-record this sample"}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {checks.map((c) => (
          <div key={c.label} className="rounded-xl border border-slate-200 bg-[#F3F5F9] p-3">
            <div className="flex items-center justify-between">
              <p className="label text-[10px]">{c.label}</p>
              {c.ok ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" /> : <XCircle className="h-3.5 w-3.5 text-amber-700" />}
            </div>
            <p className="num mt-1.5 text-lg text-slate-900">{c.value}</p>
          </div>
        ))}
      </div>
      {q.issues.length > 0 && (
        <ul className="mt-4 space-y-1 text-[13px] text-amber-800">
          {q.issues.map((i) => (
            <li key={i}>• {i}</li>
          ))}
        </ul>
      )}
    </motion.div>
  );
}
