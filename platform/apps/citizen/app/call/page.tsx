"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BadgeCheck,
  Hourglass,
  Keyboard,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  RotateCcw,
  Send,
  ShieldCheck,
  Square,
  Volume2,
  WifiOff,
} from "lucide-react";
import { ApiError, type IvrStep } from "@pzh/api-client";
import { api } from "@/lib/api";
import { useLang } from "@/lib/providers";
import type { TKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  createAudioContext,
  getSpeechRecognition,
  pickMimeType,
  recordingSupported,
  silentWav,
  speak,
  stopSpeaking,
  wait,
  warmVoices,
  type SpeechRecognitionLike,
} from "@/lib/audio";
import { AuthGuard } from "@/components/AuthGuard";
import { Container } from "@/components/ui";
import { LogoMark } from "@/components/Logo";
import { VoiceOrb, type OrbState } from "@/components/VoiceOrb";

type Phase = "ringing" | "connecting" | "speaking" | "listening" | "processing" | "done" | "error";
type ErrKind = "mic" | "unsupported" | "network";

interface RecMeta {
  active: boolean;
  discard: boolean;
  speech: boolean;
  startAt: number;
  lastVoice: number;
  noise: number;
  maxMs: number;
}

export default function CallPage() {
  return (
    <AuthGuard>
      <CallInner />
    </AuthGuard>
  );
}

function CallInner() {
  const { t, lang } = useLang();
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>("ringing");
  const [step, setStep] = useState<IvrStep | null>(null);
  const [level, setLevel] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [textMode, setTextMode] = useState(false);
  const [typed, setTyped] = useState("");
  const [errKind, setErrKind] = useState<ErrKind | null>(null);
  const [errDetail, setErrDetail] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState("");

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recMetaRef = useRef<RecMeta | null>(null);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef("");
  const rafRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const aliveRef = useRef(true);
  const stepRef = useRef<IvrStep | null>(null);
  const textModeRef = useRef(false);
  textModeRef.current = textMode;

  /* ---------------- teardown ---------------- */

  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  };

  const releaseMedia = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    try {
      recogRef.current?.abort();
    } catch {
      /* ignore */
    }
    recogRef.current = null;
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") {
      if (recMetaRef.current) recMetaRef.current.discard = true;
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
    }
    recorderRef.current = null;
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    void ctxRef.current?.close().catch(() => undefined);
    ctxRef.current = null;
    analyserRef.current = null;
    setLevel(0);
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    warmVoices();
    return () => {
      aliveRef.current = false;
      stopSpeaking();
      stopTimer();
      releaseMedia();
    };
  }, [releaseMedia]);

  /* ---------------- microphone + meter ---------------- */

  const meterLoop = useCallback(() => {
    const an = analyserRef.current;
    if (!an) return;
    const buf = new Float32Array(an.fftSize);
    let frame = 0;
    const tick = () => {
      const a = analyserRef.current;
      if (!a) return;
      a.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length);
      if (++frame % 2 === 0) setLevel(rms);

      const m = recMetaRef.current;
      if (m?.active) {
        const now = performance.now();
        if (now - m.startAt < 350) m.noise = Math.min(0.05, Math.max(m.noise, rms));
        const thr = Math.max(0.02, m.noise * 2.2);
        if (rms > thr) {
          m.speech = true;
          m.lastVoice = now;
        }
        if ((m.speech && now - m.lastVoice > 1200) || now - m.startAt > m.maxMs) stopRecording(false);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    // stopRecording is stable (refs only)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ensureMic = async () => {
    if (streamRef.current) return;
    if (!recordingSupported()) throw Object.assign(new Error("unsupported"), { kind: "unsupported" as ErrKind });
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
    } catch (e) {
      const name = (e as { name?: string }).name;
      const kind: ErrKind = name === "NotAllowedError" || name === "SecurityError" ? "mic" : "unsupported";
      throw Object.assign(new Error(name ?? "mic"), { kind });
    }
    streamRef.current = stream;
    const ctx = createAudioContext();
    if (ctx) {
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser();
      an.fftSize = 1024;
      an.smoothingTimeConstant = 0.6;
      src.connect(an);
      ctxRef.current = ctx;
      analyserRef.current = an;
      meterLoop();
    }
  };

  /* ---------------- recording ---------------- */

  function startRecording(maxSeconds: number, bcp47: string) {
    const stream = streamRef.current;
    if (!stream) return;
    const mime = pickMimeType();
    const chunks: Blob[] = [];
    const rec = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 64000 }) : new MediaRecorder(stream);
    const now = performance.now();
    const meta: RecMeta = {
      active: true,
      discard: false,
      speech: false,
      startAt: now,
      lastVoice: now,
      noise: 0,
      maxMs: Math.max(3, maxSeconds) * 1000,
    };
    rec.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    rec.onstop = () => {
      if (meta.discard) return;
      const blob = new Blob(chunks, { type: rec.mimeType || mime || "audio/webm" });
      void (async () => {
        await wait(450); // allow speech recognition to deliver final results
        try {
          recogRef.current?.stop();
        } catch {
          /* ignore */
        }
        await submitTurn(blob, transcriptRef.current.trim());
      })();
    };
    recorderRef.current = rec;
    recMetaRef.current = meta;
    rec.start(250);

    // Optional on-device transcript hint
    transcriptRef.current = "";
    setLiveTranscript("");
    const SR = getSpeechRecognition();
    if (SR) {
      try {
        const r = new SR();
        r.lang = bcp47;
        r.continuous = true;
        r.interimResults = true;
        r.maxAlternatives = 1;
        r.onresult = (e) => {
          let finals = "";
          let interim = "";
          for (let i = 0; i < e.results.length; i++) {
            const res = e.results[i];
            if (res.isFinal) finals += res[0].transcript + " ";
            else interim += res[0].transcript + " ";
          }
          const text = (finals || interim).trim();
          transcriptRef.current = text;
          setLiveTranscript(text);
        };
        r.onerror = () => undefined;
        r.onend = () => undefined;
        r.start();
        recogRef.current = r;
      } catch {
        recogRef.current = null;
      }
    }
  }

  function stopRecording(discard: boolean) {
    const m = recMetaRef.current;
    const rec = recorderRef.current;
    if (!m || !m.active) return;
    m.active = false;
    m.discard = discard;
    if (discard) {
      try {
        recogRef.current?.abort();
      } catch {
        /* ignore */
      }
    }
    if (rec && rec.state !== "inactive") {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
    }
  }

  /* ---------------- IVR flow ---------------- */

  const fail = (kind: ErrKind, detail?: string) => {
    stopSpeaking();
    stopTimer();
    releaseMedia();
    setErrKind(kind);
    setErrDetail(detail ?? null);
    setPhase("error");
  };

  async function handleStep(s: IvrStep) {
    if (!aliveRef.current) return;
    stepRef.current = s;
    setStep(s);
    setTyped("");
    setLiveTranscript("");
    transcriptRef.current = "";

    if (s.kind === "done") {
      stopTimer();
      releaseMedia();
      setPhase("done");
      // Read the outcome aloud, but don't block the UI
      if (s.outcome) void speak(s.outcome.message, s.tts_lang);
      return;
    }

    setPhase("speaking");
    await speak(s.prompt_text, s.tts_lang);
    if (!aliveRef.current || stepRef.current !== s) return;

    if (textModeRef.current) {
      setPhase("listening");
      return;
    }
    startRecording(s.max_seconds, s.tts_lang);
    setPhase("listening");
  }

  async function submitTurn(blob: Blob, transcript: string) {
    const s = stepRef.current;
    if (!s || !aliveRef.current) return;
    setPhase("processing");
    try {
      const next = await api.ivr.turn(s.session_id, blob, transcript || undefined);
      await handleStep(next);
    } catch (e) {
      fail("network", e instanceof ApiError ? e.message : undefined);
    }
  }

  const answer = async () => {
    setErrKind(null);
    setErrDetail(null);
    setPhase("connecting");
    setElapsed(0);
    const started = Date.now();
    stopTimer();
    timerRef.current = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 500);

    if (!textModeRef.current) {
      try {
        await ensureMic();
      } catch (e) {
        fail((e as { kind?: ErrKind }).kind ?? "mic");
        return;
      }
    }
    try {
      const s = await api.ivr.start({});
      await handleStep(s);
    } catch (e) {
      fail("network", e instanceof ApiError ? e.message : undefined);
    }
  };

  const replay = () => {
    const s = stepRef.current;
    if (!s || s.kind === "done") return;
    stopRecording(true);
    void handleStep(s);
  };

  const sendTyped = (e?: FormEvent) => {
    e?.preventDefault();
    if (!typed.trim()) return;
    void submitTurn(silentWav(), typed.trim());
  };

  const endCall = () => {
    stopSpeaking();
    stopTimer();
    releaseMedia();
    router.push("/home");
  };

  const restart = (useText?: boolean) => {
    if (useText !== undefined) setTextMode(useText);
    textModeRef.current = useText ?? textModeRef.current;
    setStep(null);
    stepRef.current = null;
    setPhase("ringing");
  };

  /* ---------------- render ---------------- */

  const inCall = phase === "connecting" || phase === "speaking" || phase === "listening" || phase === "processing";
  const decision = step?.outcome?.decision;
  const orbState: OrbState =
    phase === "listening"
      ? "listening"
      : phase === "speaking"
        ? "speaking"
        : phase === "processing" || phase === "connecting"
          ? "processing"
          : phase === "done"
            ? decision === "verified"
              ? "success"
              : decision === "review"
                ? "review"
                : "idle"
            : "idle";

  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");

  return (
    <Container className="flex flex-col items-center py-6 sm:py-10">
      <div className="relative w-full max-w-[460px]">
        {/* Phone frame */}
        <div className="relative min-h-[calc(100vh-9rem)] overflow-hidden rounded-[2.75rem] bg-[#16110D] text-white shadow-[0_40px_120px_-30px_rgba(120,53,15,0.65)] ring-1 ring-white/10 sm:min-h-[820px] sm:border-[10px] sm:border-[#0d0a08]">
          {/* ambient */}
          <div className="pointer-events-none absolute inset-0" aria-hidden>
            <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-marigold-500/25 blur-3xl" />
            <div className="absolute -bottom-32 -right-24 h-[28rem] w-[28rem] rounded-full bg-marigold-700/30 blur-3xl" />
          </div>

          {/* status bar */}
          <div className="relative flex items-center justify-between px-6 pt-5 text-sm text-white/70">
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-leaf-500" aria-hidden />
              {t("call.from")}
            </span>
            {(inCall || phase === "done") && (
              <span className="rounded-full bg-white/10 px-3 py-1 font-mono tabular-nums" aria-label="Call duration">
                {mm}:{ss}
              </span>
            )}
          </div>

          <div className="relative flex min-h-[calc(100vh-12rem)] flex-col px-6 pb-8 pt-6 sm:min-h-[770px]">
            <AnimatePresence mode="wait">
              {phase === "ringing" && (
                <motion.div
                  key="ringing"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  className="flex flex-1 flex-col items-center text-center"
                >
                  <p className="mt-6 text-lg font-medium uppercase tracking-[0.25em] text-marigold-300">{t("call.incoming")}</p>
                  <div className="relative mt-12 grid place-items-center">
                    {[0, 0.7, 1.4].map((d) => (
                      <span
                        key={d}
                        className="absolute h-40 w-40 rounded-full border-2 border-marigold-400/60 animate-ring-pulse"
                        style={{ animationDelay: `${d}s` }}
                        aria-hidden
                      />
                    ))}
                    <motion.div animate={{ rotate: [0, -6, 6, -6, 0] }} transition={{ duration: 0.8, repeat: Infinity, repeatDelay: 1.2 }}>
                      <LogoMark className="h-36 w-36 rounded-[2.2rem] shadow-glow" />
                    </motion.div>
                  </div>
                  <h1 className="mt-14 text-4xl font-extrabold tracking-tight">{t("brand.name")}</h1>
                  <p className="mt-2 text-lg text-white/60">{t("call.title")}</p>

                  <div className="mt-8 rounded-3xl bg-white/5 p-5 text-left ring-1 ring-white/10">
                    <p className="text-xl font-bold">{t("call.introT")}</p>
                    <p className="mt-2 text-lg leading-relaxed text-white/70">{t("call.introD")}</p>
                  </div>

                  <div className="mt-auto flex w-full items-end justify-around pt-10">
                    <RoundAction label={t("call.decline")} tone="red" onClick={() => router.push("/home")}>
                      <PhoneOff className="h-9 w-9" />
                    </RoundAction>
                    <RoundAction label={t("call.answer")} tone="green" onClick={() => void answer()} pulse>
                      <Phone className="h-9 w-9" />
                    </RoundAction>
                  </div>
                </motion.div>
              )}

              {inCall && (
                <motion.div
                  key="incall"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-1 flex-col items-center text-center"
                >
                  {/* Orb + progress ring */}
                  <div className="relative mt-2 grid place-items-center" style={{ width: 300, height: 300 }}>
                    <ProgressRing value={step?.progress ?? 0} />
                    <VoiceOrb size={270} state={orbState} level={phase === "listening" ? Math.min(1, level * 4) : undefined} />
                  </div>

                  <StatusLabel phase={phase} t={t} />

                  <div className="mt-4 min-h-[9rem] w-full">
                    <AnimatePresence mode="wait">
                      {step && (
                        <motion.div
                          key={step.step_id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.3 }}
                        >
                          {step.last_heard?.text && (
                            <motion.div
                              initial={{ opacity: 0, y: -6, scale: 0.96 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              className="mx-auto mb-4 flex max-w-full flex-col items-center gap-1"
                            >
                              <p className="max-w-full truncate rounded-2xl rounded-br-md bg-gradient-to-br from-marigold-400 to-orange-600 px-4 py-2 text-base font-semibold text-white shadow-lg">
                                “{step.last_heard.text}”
                              </p>
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">
                                {step.last_heard.engine === "wispr-flow" ? "✦ Heard by Wispr Flow" : `Heard · ${step.last_heard.engine}`}
                              </span>
                            </motion.div>
                          )}
                          <p className="text-2xl font-bold leading-snug sm:text-[1.7rem]">{step.prompt_text}</p>
                          {step.prompt_lang !== "en" && step.prompt_text_en && step.prompt_text_en !== step.prompt_text && (
                            <p className="mt-2 text-base text-white/55">{step.prompt_text_en}</p>
                          )}
                          {step.challenge && (
                            <div className="mt-5" aria-label={t("call.repeatDigits")}>
                              <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-marigold-300">
                                {t("call.repeatDigits")}
                              </p>
                              <div className="flex justify-center gap-2.5">
                                {step.challenge
                                  .split(/\s+/)
                                  .filter(Boolean)
                                  .map((d, i) => (
                                    <motion.span
                                      key={`${d}-${i}`}
                                      initial={{ opacity: 0, y: 12, scale: 0.8 }}
                                      animate={{ opacity: 1, y: 0, scale: 1 }}
                                      transition={{ delay: 0.15 * i, type: "spring", stiffness: 260, damping: 18 }}
                                      className="grid h-16 w-14 place-items-center rounded-2xl bg-white text-4xl font-extrabold text-ink shadow-glow"
                                    >
                                      {d}
                                    </motion.span>
                                  ))}
                              </div>
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {liveTranscript && phase === "listening" && !textMode && (
                    <p className="mt-3 max-w-full truncate rounded-full bg-white/10 px-4 py-2 text-base italic text-white/80">
                      “{liveTranscript}”
                    </p>
                  )}

                  {/* Controls */}
                  <div className="mt-auto w-full pt-6">
                    {phase === "listening" && textMode && (
                      <form onSubmit={sendTyped} className="mb-5 flex gap-2">
                        <label htmlFor="typed" className="sr-only">
                          {t("call.textModeHint")}
                        </label>
                        <input
                          id="typed"
                          autoFocus
                          value={typed}
                          onChange={(e) => setTyped(e.target.value)}
                          placeholder={t("call.textModeHint")}
                          className="min-h-[60px] flex-1 rounded-2xl bg-white/10 px-5 text-lg text-white outline-none ring-1 ring-white/15 placeholder:text-white/40 focus:ring-2 focus:ring-marigold-400"
                        />
                        <button
                          type="submit"
                          disabled={!typed.trim()}
                          className="grid min-h-[60px] min-w-[60px] place-items-center rounded-2xl bg-saffron text-white disabled:opacity-40"
                          aria-label={t("call.send")}
                        >
                          <Send className="h-6 w-6" />
                        </button>
                      </form>
                    )}

                    {phase === "listening" && !textMode && (
                      <motion.button
                        type="button"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        onClick={() => stopRecording(false)}
                        className="mb-5 flex min-h-[72px] w-full items-center justify-center gap-3 rounded-3xl bg-white text-xl font-bold text-ink shadow-glow transition hover:bg-marigold-50"
                      >
                        <Square className="h-6 w-6 fill-current" aria-hidden />
                        {t("call.done")}
                      </motion.button>
                    )}

                    <div className="flex items-end justify-around">
                      <RoundAction label={t("call.replay")} tone="glass" onClick={replay} disabled={phase !== "listening"}>
                        <Volume2 className="h-7 w-7" />
                      </RoundAction>
                      <RoundAction label={t("call.end")} tone="red" onClick={endCall}>
                        <PhoneOff className="h-9 w-9" />
                      </RoundAction>
                      <div className="flex w-[84px] flex-col items-center gap-2 text-center">
                        <span
                          className={cn(
                            "grid h-[64px] w-[64px] place-items-center rounded-full",
                            textMode ? "bg-marigold-500/30 text-marigold-200" : "bg-white/10 text-white/70",
                          )}
                          aria-hidden
                        >
                          {textMode ? <Keyboard className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
                        </span>
                        <span className="text-xs leading-tight text-white/60">{textMode ? t("call.textMode") : t("call.listening").split("—")[0].trim()}</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {phase === "done" && step?.outcome && (
                <Outcome
                  key="done"
                  decision={step.outcome.decision}
                  message={step.outcome.message}
                  certificateNumber={step.outcome.certificate_number}
                  orbState={orbState}
                  t={t}
                  onRetry={() => restart()}
                  showNativeMessage={lang !== "en"}
                />
              )}

              {phase === "error" && errKind && (
                <motion.div
                  key="error"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-1 flex-col items-center justify-center text-center"
                >
                  <div className="grid h-24 w-24 place-items-center rounded-[1.75rem] bg-white/10 text-marigold-300">
                    {errKind === "network" ? <WifiOff className="h-12 w-12" /> : <MicOff className="h-12 w-12" />}
                  </div>
                  <h2 className="mt-8 text-3xl font-extrabold">{t(`call.err.${errKind}.t` as TKey)}</h2>
                  <p className="mt-3 text-lg leading-relaxed text-white/70">{t(`call.err.${errKind}.d` as TKey)}</p>
                  {errDetail && <p className="mt-3 rounded-2xl bg-white/5 px-4 py-2 text-sm text-white/50">{errDetail}</p>}
                  <div className="mt-10 flex w-full flex-col gap-3">
                    <button
                      type="button"
                      onClick={() => restart()}
                      className="flex min-h-[64px] items-center justify-center gap-2 rounded-3xl bg-saffron text-xl font-bold shadow-glow"
                    >
                      <RotateCcw className="h-6 w-6" aria-hidden />
                      {t("call.tryAgain")}
                    </button>
                    {errKind !== "network" && (
                      <button
                        type="button"
                        onClick={() => restart(true)}
                        className="flex min-h-[64px] items-center justify-center gap-2 rounded-3xl bg-white/10 text-lg font-semibold ring-1 ring-white/15"
                      >
                        <Keyboard className="h-6 w-6" aria-hidden />
                        {t("call.textMode")}
                      </button>
                    )}
                    <Link
                      href="/home"
                      className="flex min-h-[60px] items-center justify-center rounded-3xl text-lg font-semibold text-white/70 hover:text-white"
                    >
                      {t("call.goHome")}
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Demo / accessibility toggle (outside the phone) */}
        {phase === "ringing" && (
          <label className="mt-6 flex min-h-[64px] cursor-pointer items-center justify-between gap-4 rounded-3xl border-2 border-marigold-200 bg-white px-5 py-3 shadow-soft">
            <span className="flex items-center gap-3">
              <Keyboard className="h-6 w-6 text-marigold-700" aria-hidden />
              <span>
                <span className="block text-lg font-bold">{t("call.textMode")}</span>
                <span className="block text-base text-ink-mute">{t("call.textModeHint")}</span>
              </span>
            </span>
            <span className="relative inline-flex">
              <input
                type="checkbox"
                className="peer sr-only"
                checked={textMode}
                onChange={(e) => setTextMode(e.target.checked)}
              />
              <span className="h-9 w-16 rounded-full bg-stone-300 transition peer-checked:bg-marigold-500 peer-focus-visible:ring-4 peer-focus-visible:ring-marigold-300" />
              <span className="absolute left-1 top-1 h-7 w-7 rounded-full bg-white shadow transition peer-checked:translate-x-7" />
            </span>
          </label>
        )}
      </div>
    </Container>
  );
}

/* ---------------- sub-components ---------------- */

function RoundAction({
  children,
  label,
  tone,
  onClick,
  pulse,
  disabled,
}: {
  children: React.ReactNode;
  label: string;
  tone: "green" | "red" | "glass";
  onClick: () => void;
  pulse?: boolean;
  disabled?: boolean;
}) {
  const color =
    tone === "green"
      ? "bg-leaf-500 hover:bg-leaf-600 shadow-[0_15px_40px_-10px_rgba(16,185,129,0.8)]"
      : tone === "red"
        ? "bg-red-500 hover:bg-red-600 shadow-[0_15px_40px_-10px_rgba(239,68,68,0.8)]"
        : "bg-white/10 hover:bg-white/20";
  const dim = tone === "glass" ? "h-[64px] w-[64px]" : "h-[84px] w-[84px]";
  return (
    <div className="flex w-[96px] flex-col items-center gap-2">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        className={cn("relative grid place-items-center rounded-full text-white transition disabled:opacity-30", color, dim)}
      >
        {pulse && <span className="absolute inset-0 rounded-full bg-leaf-500 animate-ring-pulse" aria-hidden />}
        <span className="relative">{children}</span>
      </button>
      <span className="text-base font-medium text-white/80">{label}</span>
    </div>
  );
}

function ProgressRing({ value }: { value: number }) {
  const r = 144;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <svg viewBox="0 0 300 300" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
      <circle cx="150" cy="150" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4" />
      <motion.circle
        cx="150"
        cy="150"
        r={r}
        fill="none"
        stroke="url(#pzh-ring)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={c}
        initial={false}
        animate={{ strokeDashoffset: c * (1 - v) }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      />
      <defs>
        <linearGradient id="pzh-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FCC94D" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function StatusLabel({ phase, t }: { phase: Phase; t: (k: TKey) => string }) {
  const map: Partial<Record<Phase, TKey>> = {
    connecting: "call.connecting",
    speaking: "call.speaking",
    listening: "call.listening",
    processing: "call.processing",
  };
  const key = map[phase];
  if (!key) return null;
  return (
    <p
      className={cn(
        "mt-2 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-base font-semibold",
        phase === "listening" ? "bg-red-500/20 text-red-200" : "bg-white/10 text-white/70",
      )}
      aria-live="polite"
    >
      {phase === "listening" && <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-400" aria-hidden />}
      {t(key)}
    </p>
  );
}

function Outcome({
  decision,
  message,
  certificateNumber,
  orbState,
  t,
  onRetry,
  showNativeMessage,
}: {
  decision: "verified" | "review" | "retry" | "failed";
  message: string;
  certificateNumber?: string | null;
  orbState: OrbState;
  t: (k: TKey) => string;
  onRetry: () => void;
  showNativeMessage: boolean;
}) {
  const Icon = decision === "verified" ? BadgeCheck : decision === "review" ? Hourglass : RotateCcw;
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="relative flex flex-1 flex-col items-center text-center"
    >
      {decision === "verified" && <Confetti />}
      <div className="relative mt-4 grid place-items-center">
        <VoiceOrb size={240} state={orbState} />
        <motion.div
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 220, damping: 12, delay: 0.25 }}
          className="absolute grid h-20 w-20 place-items-center rounded-full bg-white text-ink shadow-xl"
        >
          <Icon
            className={cn(
              "h-11 w-11",
              decision === "verified" ? "text-leaf-600" : decision === "review" ? "text-calm-700" : "text-marigold-700",
            )}
          />
        </motion.div>
      </div>
      <h2 className="mt-6 text-4xl font-extrabold tracking-tight">{t(`call.outcome.${decision}.t` as TKey)}</h2>
      <p className="mt-3 text-xl leading-relaxed text-white/75">{t(`call.outcome.${decision}.d` as TKey)}</p>
      {showNativeMessage && message && <p className="mt-3 text-base text-white/50">{message}</p>}

      {certificateNumber && (
        <div className="mt-6 w-full rounded-3xl bg-white/10 p-5 ring-1 ring-white/15">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-marigold-300">{t("call.certNumber")}</p>
          <p className="mt-1 break-all font-mono text-2xl font-bold">{certificateNumber}</p>
        </div>
      )}

      <div className="mt-auto flex w-full flex-col gap-3 pt-8">
        <Link
          href="/home"
          className="flex min-h-[68px] items-center justify-center rounded-3xl bg-saffron text-xl font-bold shadow-glow"
        >
          {t("call.goHome")}
        </Link>
        {(decision === "retry" || decision === "failed") && (
          <button
            type="button"
            onClick={onRetry}
            className="flex min-h-[64px] items-center justify-center gap-2 rounded-3xl bg-white/10 text-lg font-semibold ring-1 ring-white/15"
          >
            <RotateCcw className="h-6 w-6" aria-hidden />
            {t("call.tryAgain")}
          </button>
        )}
      </div>
    </motion.div>
  );
}

const CONFETTI_COLORS = ["#FCC94D", "#F59E0B", "#EA580C", "#10B981", "#FFFFFF", "#FDE68A"];

function Confetti() {
  const [pieces] = useState(() =>
    Array.from({ length: 60 }, (_, i) => ({
      id: i,
      x: (Math.random() - 0.5) * 520,
      y: -(Math.random() * 380 + 120),
      fall: Math.random() * 300 + 260,
      rotate: Math.random() * 720 - 360,
      size: Math.random() * 8 + 6,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      round: Math.random() > 0.5,
      delay: Math.random() * 0.25,
    })),
  );
  return (
    <div className="pointer-events-none absolute left-1/2 top-40 z-20" aria-hidden>
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute block"
          style={{
            width: p.size,
            height: p.round ? p.size : p.size * 0.45,
            background: p.color,
            borderRadius: p.round ? 999 : 2,
          }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.4 }}
          animate={{
            x: [0, p.x * 0.7, p.x],
            y: [0, p.y, p.y + p.fall],
            opacity: [1, 1, 0],
            rotate: p.rotate,
            scale: 1,
          }}
          transition={{ duration: 2.4, delay: p.delay, ease: "easeOut", times: [0, 0.35, 1] }}
        />
      ))}
    </div>
  );
}
