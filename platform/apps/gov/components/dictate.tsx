"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, MicOff } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { useRecorder } from "@/lib/recorder";
import { cn } from "@/lib/utils";

/**
 * Officer voice dictation via Wispr Flow (the API falls back to server-side Whisper).
 * Click to start, click again to stop; the transcript is passed to `onText`.
 */
export function DictateButton({
  onText,
  dictionary = [],
  className,
  compact,
}: {
  onText: (text: string) => void;
  dictionary?: string[];
  className?: string;
  compact?: boolean;
}) {
  const rec = useRecorder({ maxSeconds: 60 });
  const [busy, setBusy] = useState(false);
  const [engine, setEngine] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;
  const dictRef = useRef(dictionary);
  dictRef.current = dictionary;
  const sentRef = useRef<Blob | null>(null);

  useEffect(() => {
    const blob = rec.blob;
    if (!blob || rec.recording || sentRef.current === blob) return;
    sentRef.current = blob;
    setBusy(true);
    setError(null);
    api.gov
      .dictate(blob, dictRef.current.filter(Boolean))
      .then((r) => {
        setEngine(r.engine);
        if (r.text.trim()) onTextRef.current(r.text.trim());
        else setError("Didn't catch that — try again");
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => {
        setBusy(false);
        rec.reset();
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.blob, rec.recording]);

  const toggle = () => {
    if (busy) return;
    if (rec.recording) rec.stop();
    else {
      setError(null);
      void rec.start();
    }
  };

  const bars = rec.levels.slice(-12);

  return (
    <div className={cn("inline-flex flex-col items-start gap-1", className)}>
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        title="Dictate with Wispr Flow"
        className={cn(
          "inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition",
          rec.recording
            ? "border-rose-400/40 bg-rose-500/15 text-rose-800"
            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-400/40 hover:text-slate-900",
          busy && "opacity-70"
        )}
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : rec.recording ? (
          <MicOff className="h-3.5 w-3.5" />
        ) : (
          <Mic className="h-3.5 w-3.5" />
        )}
        {!compact && (busy ? "Transcribing…" : rec.recording ? `Stop · ${Math.round(rec.elapsed)}s` : "Dictate · Wispr Flow")}
        {rec.recording && (
          <span className="flex h-3 items-end gap-[2px]">
            {bars.map((l, i) => (
              <span key={i} className="w-[2px] rounded-full bg-rose-300" style={{ height: `${Math.max(15, Math.min(100, l * 260))}%` }} />
            ))}
          </span>
        )}
      </button>
      {(error || rec.error) && <span className="text-[10.5px] text-rose-700">{error ?? rec.error}</span>}
      {!error && !rec.error && engine && <span className="text-[10px] uppercase tracking-wider text-slate-500">via {engine}</span>}
    </div>
  );
}
