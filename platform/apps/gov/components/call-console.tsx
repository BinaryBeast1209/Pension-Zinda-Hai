"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BadgeCheck, Bot, CircleAlert, Mic, PhoneOff, RefreshCcw, Square, User, Volume2, Loader2, Hash } from "lucide-react";
import type { IvrStep, VerificationSession } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { speak, speechRecognitionSupported, startRecognition, useRecorder } from "@/lib/recorder";
import { cn } from "@/lib/utils";
import { Badge, Button } from "./ui";
import { LevelRing, LiveWaveform } from "./waveform";
import { DecisionBadge, FactorScoreList, ReasonChips } from "./status";

type Phase = "speaking" | "listening" | "uploading" | "done" | "idle";

interface LogItem {
  role: "system" | "pensioner";
  text: string;
  sub?: string;
}

export function CallConsole({ initial, pensionerName, onEnd }: { initial: IvrStep; pensionerName: string; onEnd?: (s: VerificationSession | null) => void }) {
  const [step, setStep] = useState<IvrStep>(initial);
  const [phase, setPhase] = useState<Phase>("idle");
  const [log, setLog] = useState<LogItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [useHint, setUseHint] = useState(true);
  const [session, setSession] = useState<VerificationSession | null>(null);
  const [startedAt] = useState(() => Date.now());
  const [clock, setClock] = useState(0);

  const rec = useRecorder({ silenceStopMs: 1600, maxSeconds: initial.max_seconds || 20 });
  const recogRef = useRef<{ stop: () => Promise<string> } | null>(null);
  const handledBlob = useRef<Blob | null>(null);
  const stepRef = useRef(step);
  stepRef.current = step;
  const hangup = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setClock(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(t);
  }, [startedAt]);

  const runStep = useCallback(
    async (s: IvrStep) => {
      setError(null);
      setLog((l) => [...l, { role: "system", text: s.prompt_text, sub: s.prompt_text !== s.prompt_text_en ? s.prompt_text_en : undefined }]);
      if (s.kind === "done") {
        setPhase("speaking");
        await speak(s.outcome?.message || s.prompt_text, s.tts_lang);
        setPhase("done");
        try {
          const full = await api.ivr.get(s.session_id);
          setSession(full);
          onEnd?.(full);
        } catch {
          onEnd?.(null);
        }
        return;
      }
      setPhase("speaking");
      await speak(s.prompt_text, s.tts_lang);
      if (hangup.current) return;
      setPhase("listening");
      handledBlob.current = null;
      recogRef.current = useHint && speechRecognitionSupported() ? startRecognition(s.tts_lang) : null;
      await rec.start();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [useHint]
  );

  // Kick off the first step.
  useEffect(() => {
    void runStep(initial);
    return () => {
      hangup.current = true;
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When a recording finishes, send the turn.
  useEffect(() => {
    if (!rec.blob || phase !== "listening" || handledBlob.current === rec.blob) return;
    handledBlob.current = rec.blob;
    const blob = rec.blob;
    const duration = rec.elapsed;
    (async () => {
      setPhase("uploading");
      const hint = recogRef.current ? await recogRef.current.stop() : "";
      recogRef.current = null;
      setLog((l) => [...l, { role: "pensioner", text: hint || "(speech captured)", sub: `${duration.toFixed(1)}s audio` }]);
      try {
        const next = await api.ivr.turn(stepRef.current.session_id, blob, hint || undefined);
        if (hangup.current) return;
        // Replace the browser's rough guess with what the server actually heard (Wispr Flow).
        if (next.last_heard?.text) {
          const heard = next.last_heard;
          setLog((l) => {
            const copy = [...l];
            for (let i = copy.length - 1; i >= 0; i--) {
              if (copy[i].role === "pensioner") {
                copy[i] = {
                  ...copy[i],
                  text: heard.text,
                  sub: `${duration.toFixed(1)}s audio · ${heard.engine === "wispr-flow" ? "✦ transcribed by Wispr Flow" : `via ${heard.engine}`}`,
                };
                break;
              }
            }
            return copy;
          });
        }
        setStep(next);
        void runStep(next);
      } catch (e) {
        setError(errorMessage(e));
        setPhase("idle");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.blob]);

  const repeat = () => {
    if (phase === "listening") rec.stop();
    handledBlob.current = rec.blob; // ignore whatever is in flight
    setLog((l) => l.slice(0, -1));
    void runStep(step);
  };

  const end = () => {
    hangup.current = true;
    rec.stop();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setPhase("done");
    onEnd?.(session);
  };

  const mm = String(Math.floor(clock / 60)).padStart(2, "0");
  const ss = String(clock % 60).padStart(2, "0");

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
      {/* Phone */}
      <div className="glass relative overflow-hidden p-6">
        <div className="pointer-events-none absolute -left-20 -top-20 h-56 w-56 rounded-full bg-indigo-500/25 blur-3xl" />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge tone={phase === "done" ? "slate" : "emerald"} dot pulse={phase !== "done"}>
              {phase === "done" ? "Call ended" : "Connected"}
            </Badge>
            <span className="num text-sm text-slate-700">
              {mm}:{ss}
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-500">{step.session_id.slice(0, 8)}</span>
        </div>

        <div className="relative mt-8 text-center">
          <p className="label">Verifying</p>
          <p className="mt-1 font-display text-2xl font-semibold text-slate-900">{pensionerName}</p>
          <div className="mx-auto mt-4 h-1 max-w-xs overflow-hidden rounded-full bg-slate-100">
            <motion.div className="h-full bg-brand-gradient" animate={{ width: `${Math.round((step.progress ?? 0) * 100)}%` }} />
          </div>
        </div>

        <div className="relative mt-8 flex flex-col items-center">
          <div className="relative grid h-36 w-36 place-items-center">
            <LevelRing level={rec.level} active={phase === "listening"} />
            <div
              className={cn(
                "relative grid h-28 w-28 place-items-center rounded-full border transition",
                phase === "listening" && "border-cyan-300/40 bg-cyan-500/15 text-cyan-800",
                phase === "speaking" && "border-indigo-300/40 bg-indigo-500/20 text-indigo-800",
                phase === "uploading" && "border-violet-300/40 bg-violet-500/15 text-violet-800",
                (phase === "done" || phase === "idle") && "border-slate-200 bg-slate-50 text-slate-600"
              )}
            >
              {phase === "listening" && <Mic className="h-10 w-10" />}
              {phase === "speaking" && <Volume2 className="h-10 w-10 animate-pulse" />}
              {phase === "uploading" && <Loader2 className="h-10 w-10 animate-spin" />}
              {phase === "done" && <BadgeCheck className="h-10 w-10" />}
              {phase === "idle" && <CircleAlert className="h-10 w-10" />}
            </div>
          </div>
          <p className="mt-4 text-sm text-slate-700">
            {phase === "speaking" && "System is speaking…"}
            {phase === "listening" && "Listening — pensioner speaks now"}
            {phase === "uploading" && "Analysing voice, liveness and spoofing…"}
            {phase === "done" && "Verification complete"}
            {phase === "idle" && "Paused"}
          </p>
          {phase === "listening" && <LiveWaveform levels={rec.levels} active className="mt-3 h-16 w-full max-w-sm" bars={40} />}
        </div>

        <AnimatePresence>
          {step.challenge && phase !== "done" && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="relative mt-6 rounded-2xl border border-cyan-400/25 bg-cyan-500/[0.07] p-4 text-center">
              <p className="label flex items-center justify-center gap-1.5 text-cyan-800">
                <Hash className="h-3.5 w-3.5" /> Liveness challenge
              </p>
              <p className="num mt-2 text-4xl font-semibold tracking-[0.35em] text-slate-900">{step.challenge.replace(/\s+/g, "")}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {error && <p className="relative mt-5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-sm text-rose-800">{error}</p>}
        {rec.error && <p className="relative mt-3 text-sm text-rose-700">{rec.error}</p>}

        <div className="relative mt-8 flex flex-wrap items-center justify-center gap-2">
          {phase === "listening" && (
            <Button variant="secondary" icon={<Square className="h-4 w-4" />} onClick={() => rec.stop()}>
              Done speaking
            </Button>
          )}
          {phase !== "done" && (
            <Button variant="ghost" icon={<RefreshCcw className="h-4 w-4" />} onClick={repeat} disabled={phase === "uploading"}>
              Repeat prompt
            </Button>
          )}
          {phase !== "done" && (
            <Button variant="danger" icon={<PhoneOff className="h-4 w-4" />} onClick={end}>
              End call
            </Button>
          )}
        </div>
        {phase !== "done" && (
          <label className="relative mt-4 flex items-center justify-center gap-2 text-xs text-slate-500">
            <input type="checkbox" checked={useHint} onChange={(e) => setUseHint(e.target.checked)} className="accent-indigo-500" />
            Send browser transcript as a hint {speechRecognitionSupported() ? "" : "(not supported in this browser)"}
          </label>
        )}
      </div>

      {/* Transcript & outcome */}
      <div className="space-y-6">
        <div className="glass p-5">
          <p className="label mb-4">Live transcript</p>
          <ul className="max-h-[360px] space-y-3 overflow-y-auto pr-1">
            <AnimatePresence initial={false}>
              {log.map((l, i) => (
                <motion.li key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={cn("flex gap-3", l.role === "pensioner" && "flex-row-reverse text-right")}>
                  <span
                    className={cn(
                      "grid h-8 w-8 shrink-0 place-items-center rounded-full",
                      l.role === "system" ? "bg-indigo-500/20 text-indigo-800" : "bg-cyan-500/20 text-cyan-800"
                    )}
                  >
                    {l.role === "system" ? <Bot className="h-4 w-4" /> : <User className="h-4 w-4" />}
                  </span>
                  <div className={cn("max-w-[85%] rounded-2xl border px-3.5 py-2.5", l.role === "system" ? "border-slate-200 bg-slate-50" : "border-cyan-400/20 bg-cyan-500/[0.07]")}>
                    <p className="text-[13.5px] leading-relaxed text-slate-900">{l.text}</p>
                    {l.sub && <p className="mt-1 text-[11.5px] text-slate-500">{l.sub}</p>}
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>

        <AnimatePresence>
          {step.kind === "done" && step.outcome && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass relative overflow-hidden p-5">
              <div
                className={cn(
                  "pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full blur-3xl",
                  step.outcome.decision === "verified" ? "bg-emerald-500/30" : step.outcome.decision === "review" ? "bg-amber-500/25" : "bg-rose-500/25"
                )}
              />
              <div className="relative flex items-center justify-between">
                <p className="label">Outcome</p>
                <DecisionBadge decision={step.outcome.decision} />
              </div>
              <p className="relative mt-3 text-[15px] text-slate-900">{step.outcome.message_en}</p>
              {step.outcome.certificate_number && (
                <p className="relative mt-2 font-mono text-sm text-emerald-700">Certificate {step.outcome.certificate_number}</p>
              )}
              {session ? (
                <div className="relative mt-5 space-y-4">
                  <FactorScoreList scores={session.scores} reasons={session.reason_codes} compact />
                  <ReasonChips codes={session.reason_codes} />
                </div>
              ) : (
                <p className="relative mt-4 flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading factor scores…
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
