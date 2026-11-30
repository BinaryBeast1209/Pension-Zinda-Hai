"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Loader2, Mic, Sparkles, Square, Wand2 } from "lucide-react";
import type { VoiceFillResult } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { useRecorder } from "@/lib/recorder";
import { cn } from "@/lib/utils";

const FIELD_LABEL: Record<string, string> = {
  full_name: "Name",
  full_name_native: "Native name",
  dob: "Date of birth",
  gender: "Gender",
  ppo_number: "PPO",
  phone: "Mobile",
  language: "Language",
  address: "Address",
  district: "District",
  state: "State",
  pension_type: "Pension type",
  monthly_amount: "Monthly ₹",
  bank_name: "Bank",
  bank_branch: "Branch",
  bank_account_last4: "A/c last 4",
  aadhaar_last4: "Aadhaar last 4",
};

const SAMPLE =
  "Lakshmi Ammal, born 14th March 1946, female. PPO TN slash PEN slash 2009 slash 004213. Mobile 98765 43210. Speaks Tamil. 12 Kamarajar Street, Mylapore, Chennai. Family pension rupees 18,450. State Bank of India, Mylapore branch, account ending 4821.";

/**
 * Voice-first registration. The officer speaks the pensioner's details in one go;
 * Wispr Flow transcribes, Gemini extracts fields, and the wizard fills itself.
 */
export function VoiceFill({ onFill }: { onFill: (fields: VoiceFillResult["fields"]) => void }) {
  const rec = useRecorder({ maxSeconds: 90 });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<VoiceFillResult | null>(null);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const sent = useRef<Blob | null>(null);
  const onFillRef = useRef(onFill);
  onFillRef.current = onFill;

  useEffect(() => {
    const blob = rec.blob;
    if (!blob || rec.recording || sent.current === blob) return;
    sent.current = blob;
    setBusy(true);
    setError(null);
    api.gov
      .dictatePensioner(blob)
      .then((r) => {
        setResult(r);
        onFillRef.current(r.fields);
        if (!r.transcript) setError("Wispr Flow didn't catch any speech — try again a little closer to the mic.");
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => {
        setBusy(false);
        rec.reset();
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.blob, rec.recording]);

  // typewriter reveal of the transcript
  useEffect(() => {
    if (!result?.transcript) return;
    setTyped("");
    let i = 0;
    const id = setInterval(() => {
      i += 3;
      setTyped(result.transcript.slice(0, i));
      if (i >= result.transcript.length) clearInterval(id);
    }, 16);
    return () => clearInterval(id);
  }, [result]);

  const toggle = () => {
    if (busy) return;
    if (rec.recording) rec.stop();
    else {
      setResult(null);
      setError(null);
      void rec.start();
    }
  };

  const filled = Object.entries(result?.fields ?? {});
  const bars = rec.levels.slice(-40);

  return (
    <div className="relative mb-6 overflow-hidden rounded-2xl border border-indigo-400/20 bg-gradient-to-br from-indigo-500/[0.12] via-fuchsia-500/[0.06] to-cyan-400/[0.08] p-5">
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-fuchsia-500/20 blur-3xl" />
      <div className="relative flex flex-wrap items-start gap-5">
        <button
          type="button"
          onClick={toggle}
          disabled={busy}
          aria-label={rec.recording ? "Stop recording" : "Register by voice"}
          className={cn(
            "relative grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-slate-900 shadow-lg transition",
            rec.recording ? "bg-rose-500 shadow-rose-500/40" : "bg-gradient-to-br from-indigo-500 to-fuchsia-500 shadow-indigo-500/40 hover:scale-105"
          )}
        >
          {rec.recording && <span className="absolute inset-0 animate-ping rounded-2xl bg-rose-500/40" />}
          {busy ? <Loader2 className="h-7 w-7 animate-spin" /> : rec.recording ? <Square className="h-6 w-6" /> : <Mic className="h-7 w-7" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-lg font-semibold text-slate-900">Register by voice</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
              <Sparkles className="h-3 w-3" /> Wispr Flow
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-700">
            {rec.recording
              ? `Listening… ${Math.round(rec.elapsed)}s — speak all the details, then tap stop.`
              : busy
                ? "Wispr Flow is transcribing, then the details are mapped to the form…"
                : "Tap the mic and read out the pensioner's details in one go. The form below fills itself — you just review."}
          </p>

          {rec.recording && (
            <div className="mt-3 flex h-8 items-center gap-[3px]">
              {bars.map((l, i) => (
                <span key={i} className="w-[3px] rounded-full bg-gradient-to-t from-indigo-400 to-fuchsia-300" style={{ height: `${Math.max(10, Math.min(100, l * 320))}%` }} />
              ))}
            </div>
          )}

          {!rec.recording && !busy && !result && (
            <p className="mt-3 rounded-xl border border-slate-200 bg-black/20 p-3 text-xs leading-relaxed text-slate-600">
              <span className="font-semibold text-slate-700">Try saying:</span> “{SAMPLE}”
            </p>
          )}

          <AnimatePresence>
            {result && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-3 space-y-3">
                {result.transcript && (
                  <p className="rounded-xl border border-slate-200 bg-black/25 p-3 text-sm leading-relaxed text-slate-800">
                    “{typed}
                    {typed.length < result.transcript.length && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-indigo-300 align-middle" />}”
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-slate-500">
                    <Wand2 className="h-3 w-3" /> {filled.length} fields filled · transcribed by {result.engine} · mapped by {result.extractor}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {filled.map(([k, v], i) => (
                    <motion.span
                      key={k}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.15 + i * 0.05 }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-800"
                    >
                      <Check className="h-3 w-3 text-emerald-700" />
                      <span className="text-emerald-700">{FIELD_LABEL[k] ?? k}:</span> {String(v)}
                    </motion.span>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {(error || rec.error) && <p className="mt-2 text-xs text-rose-700">{error ?? rec.error}</p>}
        </div>
      </div>
    </div>
  );
}
