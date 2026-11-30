"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/** Live bar waveform from a rolling level history (0..1). */
export function LiveWaveform({ levels, active, className, bars = 48 }: { levels: number[]; active: boolean; className?: string; bars?: number }) {
  const data = levels.slice(-bars);
  return (
    <div className={cn("flex h-24 items-center justify-center gap-[3px]", className)}>
      {data.map((l, i) => {
        const h = active ? Math.max(4, Math.min(96, l * 110 + 4)) : 4 + Math.abs(Math.sin(i * 0.6)) * 6;
        return (
          <motion.span
            key={i}
            animate={{ height: h }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            className={cn("w-[4px] rounded-full", active ? "bg-gradient-to-t from-indigo-500 via-violet-400 to-cyan-300" : "bg-slate-200")}
            style={{ opacity: active ? 0.55 + (i / data.length) * 0.45 : 0.6 }}
          />
        );
      })}
    </div>
  );
}

/** Decorative animated waveform for hero art. */
export function AmbientWave({ className, bars = 72 }: { className?: string; bars?: number }) {
  return (
    <div className={cn("flex items-center gap-[5px]", className)}>
      {Array.from({ length: bars }).map((_, i) => {
        const base = 10 + Math.abs(Math.sin(i * 0.37) * 50) + Math.abs(Math.cos(i * 0.13) * 30);
        return (
          <motion.span
            key={i}
            className="w-[3px] rounded-full bg-gradient-to-t from-indigo-500/80 via-violet-400/80 to-cyan-300/80"
            animate={{ height: [base * 0.4, base, base * 0.55, base * 0.9, base * 0.4] }}
            transition={{ duration: 2.6 + (i % 7) * 0.25, repeat: Infinity, ease: "easeInOut", delay: (i % 11) * 0.08 }}
          />
        );
      })}
    </div>
  );
}

/** Mic level ring around a record button. */
export function LevelRing({ level, active }: { level: number; active: boolean }) {
  return (
    <>
      <motion.span
        className="absolute inset-0 rounded-full bg-indigo-500/25"
        animate={{ scale: active ? 1 + level * 0.9 : 1, opacity: active ? 0.9 : 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
      />
      <motion.span
        className="absolute inset-0 rounded-full border border-cyan-300/40"
        animate={{ scale: active ? 1.15 + level * 1.3 : 1, opacity: active ? 0.7 : 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 18 }}
      />
    </>
  );
}
