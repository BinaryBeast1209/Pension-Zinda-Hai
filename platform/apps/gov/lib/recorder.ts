"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface RecorderOptions {
  /** Auto-stop after this many ms of silence once speech has been heard. 0 disables. */
  silenceStopMs?: number;
  /** Hard stop after this many seconds. */
  maxSeconds?: number;
  /** RMS level (0..1) considered speech. */
  speechThreshold?: number;
}

export interface RecorderState {
  recording: boolean;
  elapsed: number; // seconds
  level: number; // 0..1 smoothed
  levels: number[]; // rolling history for waveform
  blob: Blob | null;
  url: string | null;
  error: string | null;
  heardSpeech: boolean;
  start: () => Promise<void>;
  stop: () => void;
  reset: () => void;
}

const HISTORY = 64;

function pickMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c));
}

export function useRecorder(opts: RecorderOptions = {}): RecorderState {
  const { silenceStopMs = 0, maxSeconds = 60, speechThreshold = 0.04 } = opts;
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => Array(HISTORY).fill(0));
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [heardSpeech, setHeardSpeech] = useState(false);

  const mediaRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const chunksRef = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const lastLoud = useRef(0);
  const heardRef = useRef(false);

  const cleanup = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (ctxRef.current && ctxRef.current.state !== "closed") void ctxRef.current.close();
    ctxRef.current = null;
  }, []);

  const stop = useCallback(() => {
    const m = mediaRef.current;
    if (m && m.state !== "inactive") m.stop();
  }, []);

  const reset = useCallback(() => {
    setBlob(null);
    setUrl((u) => {
      if (u) URL.revokeObjectURL(u);
      return null;
    });
    setElapsed(0);
    setLevel(0);
    setLevels(Array(HISTORY).fill(0));
    setHeardSpeech(false);
    heardRef.current = false;
    setError(null);
  }, []);

  const start = useCallback(async () => {
    reset();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true, channelCount: 1 },
      });
      streamRef.current = stream;
      const AC: typeof AudioContext =
        window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      ctxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      src.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);

      const mime = pickMime();
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      mediaRef.current = rec;
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const b = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        setBlob(b);
        setUrl(URL.createObjectURL(b));
        setRecording(false);
        cleanup();
      };
      rec.start(250);
      startedAt.current = performance.now();
      lastLoud.current = performance.now();
      setRecording(true);

      let smooth = 0;
      let frame = 0;
      const tick = () => {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        const norm = Math.min(1, rms * 6);
        smooth = smooth * 0.7 + norm * 0.3;
        const now = performance.now();
        const secs = (now - startedAt.current) / 1000;
        if (rms > speechThreshold) {
          lastLoud.current = now;
          if (!heardRef.current) {
            heardRef.current = true;
            setHeardSpeech(true);
          }
        }
        frame++;
        if (frame % 3 === 0) {
          setLevel(smooth);
          setLevels((prev) => [...prev.slice(1), smooth]);
          setElapsed(secs);
        }
        if (secs >= maxSeconds) return stop();
        if (silenceStopMs > 0 && heardRef.current && now - lastLoud.current > silenceStopMs && secs > 1.2) return stop();
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (e) {
      cleanup();
      setRecording(false);
      setError(
        e instanceof Error && e.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow mic access in your browser to continue."
          : e instanceof Error
            ? e.message
            : "Could not start microphone"
      );
    }
  }, [cleanup, maxSeconds, reset, silenceStopMs, speechThreshold, stop]);

  useEffect(() => () => cleanup(), [cleanup]);

  return { recording, elapsed, level, levels, blob, url, error, heardSpeech, start, stop, reset };
}

/** Speak text with the browser's speech synthesis. Resolves when finished (or immediately if unsupported). */
export function speak(text: string, lang: string, rate = 0.92): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return resolve();
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.rate = rate;
      const voice = window.speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith(lang.toLowerCase().slice(0, 2)));
      if (voice) u.voice = voice;
      let done = false;
      const finish = () => {
        if (!done) {
          done = true;
          resolve();
        }
      };
      u.onend = finish;
      u.onerror = finish;
      window.speechSynthesis.speak(u);
      // Safety: some browsers never fire onend.
      setTimeout(finish, Math.min(20000, 1500 + text.length * 90));
    } catch {
      resolve();
    }
  });
}

/* ---------- Optional browser speech recognition (transcript hint) ---------- */

interface MinimalRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function speechRecognitionSupported() {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

/** Start recognition; returns a handle whose stop() resolves with the final transcript. */
export function startRecognition(lang: string): { stop: () => Promise<string> } | null {
  if (!speechRecognitionSupported()) return null;
  const w = window as unknown as Record<string, new () => MinimalRecognition>;
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  const rec = new Ctor();
  rec.lang = lang;
  rec.continuous = true;
  rec.interimResults = false;
  let transcript = "";
  let resolveEnd: (() => void) | null = null;
  const ended = new Promise<void>((r) => (resolveEnd = r));
  rec.onresult = (ev) => {
    const parts: string[] = [];
    for (let i = 0; i < ev.results.length; i++) parts.push(ev.results[i][0]?.transcript ?? "");
    transcript = parts.join(" ").trim();
  };
  rec.onerror = () => resolveEnd?.();
  rec.onend = () => resolveEnd?.();
  try {
    rec.start();
  } catch {
    return null;
  }
  return {
    stop: async () => {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
      await Promise.race([ended, new Promise((r) => setTimeout(r, 1500))]);
      return transcript;
    },
  };
}
