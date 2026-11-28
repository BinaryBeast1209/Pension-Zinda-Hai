"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export type OrbState = "idle" | "speaking" | "listening" | "processing" | "success" | "review";

const BARS = 56;

const palette: Record<OrbState, { from: string; to: string; bar: string; glow: string }> = {
  idle: { from: "#FCC94D", to: "#EA580C", bar: "#F59E0B", glow: "rgba(245,158,11,0.45)" },
  speaking: { from: "#FDDF8A", to: "#F59E0B", bar: "#FBB424", glow: "rgba(251,180,36,0.5)" },
  listening: { from: "#FBB424", to: "#C2410C", bar: "#EA580C", glow: "rgba(234,88,12,0.55)" },
  processing: { from: "#FDE68A", to: "#D97706", bar: "#D97706", glow: "rgba(217,119,6,0.4)" },
  success: { from: "#6EE7B7", to: "#059669", bar: "#10B981", glow: "rgba(16,185,129,0.5)" },
  review: { from: "#93C5FD", to: "#1D4ED8", bar: "#3B82F6", glow: "rgba(59,130,246,0.45)" },
};

/**
 * A radial voice-waveform orb. If `level` (0..1) is supplied it reacts to live audio,
 * otherwise it breathes gently.
 */
export function VoiceOrb({
  level,
  state = "idle",
  size = 320,
  className,
}: {
  level?: number;
  state?: OrbState;
  size?: number;
  className?: string;
}) {
  const barsRef = useRef<(SVGRectElement | null)[]>([]);
  const levelRef = useRef(level ?? 0);
  const smooth = useRef<number[]>(Array.from({ length: BARS }, () => 0));
  const stateRef = useRef(state);

  levelRef.current = level ?? 0;
  stateRef.current = state;

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const lv = Math.min(1, levelRef.current * 1.6);
      const st = stateRef.current;
      for (let i = 0; i < BARS; i++) {
        const phase = (i / BARS) * Math.PI * 2;
        let target: number;
        if (st === "listening" && level !== undefined) {
          const wobble = 0.5 + 0.5 * Math.sin(t * 9 + phase * 3) * Math.cos(t * 5 + phase * 2);
          target = 0.12 + lv * (0.45 + 0.55 * wobble);
        } else if (st === "speaking") {
          target = 0.2 + 0.35 * (0.5 + 0.5 * Math.sin(t * 6 + phase * 4)) * (0.6 + 0.4 * Math.sin(t * 2.3));
        } else if (st === "processing") {
          const sweep = (Math.sin(phase - t * 4) + 1) / 2;
          target = 0.08 + 0.4 * Math.pow(sweep, 6);
        } else {
          target = 0.12 + 0.18 * (0.5 + 0.5 * Math.sin(t * 1.4 + phase * 3)) * (0.7 + 0.3 * Math.sin(t * 0.7 + phase));
        }
        if (reduce) target = 0.18;
        smooth.current[i] += (target - smooth.current[i]) * 0.22;
        const el = barsRef.current[i];
        if (el) el.setAttribute("height", String(6 + smooth.current[i] * 70));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level === undefined]);

  const p = palette[state];
  const scale = 1 + Math.min(0.12, (level ?? 0) * 0.25);

  return (
    <div className={cn("relative grid place-items-center", className)} style={{ width: size, maxWidth: "100%", aspectRatio: "1 / 1" }} aria-hidden>
      {/* soft glow */}
      <div
        className="absolute inset-[10%] rounded-full blur-3xl transition-colors duration-700"
        style={{ background: p.glow }}
      />
      {/* pulse rings */}
      {[0, 0.8, 1.6].map((d) => (
        <span
          key={d}
          className="absolute inset-[22%] rounded-full border-2 animate-ring-pulse"
          style={{ animationDelay: `${d}s`, borderColor: p.bar, opacity: 0.4 }}
        />
      ))}
      {/* radial bars */}
      <svg viewBox="-200 -200 400 400" className="absolute inset-0 h-full w-full">
        {Array.from({ length: BARS }, (_, i) => {
          const angle = (i / BARS) * 360;
          return (
            <g key={i} transform={`rotate(${angle}) translate(0 -118)`}>
              <rect
                ref={(el) => {
                  barsRef.current[i] = el;
                }}
                x={-3}
                y={-6}
                width={6}
                height={10}
                rx={3}
                fill={p.bar}
                opacity={0.85}
                transform="scale(1 -1)"
                style={{ transition: "fill 600ms" }}
              />
            </g>
          );
        })}
      </svg>
      {/* core sphere */}
      <motion.div
        className="relative rounded-full shadow-2xl"
        style={{
          width: "50%",
          height: "50%",
          background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0) 32%), linear-gradient(140deg, ${p.from}, ${p.to})`,
          boxShadow: `0 30px 80px -20px ${p.glow}, inset 0 -18px 40px rgba(0,0,0,0.15)`,
        }}
        animate={{ scale: state === "listening" ? scale : [1, 1.04, 1] }}
        transition={
          state === "listening"
            ? { type: "spring", stiffness: 300, damping: 20 }
            : { duration: 4, repeat: Infinity, ease: "easeInOut" }
        }
      />
    </div>
  );
}
