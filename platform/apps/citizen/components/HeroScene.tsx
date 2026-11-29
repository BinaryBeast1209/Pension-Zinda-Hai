"use client";

import { motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { BadgeCheck, Building2, Mic, PhoneCall } from "lucide-react";
import { useSite } from "@/lib/useSite";

/** Illustrative product scene for the hero: a live call, the certificate it produces, and the bank check. */
export function HeroScene({ verifiedCount }: { verifiedCount?: string }) {
  const s = useSite();
  const x = s.extra;
  const bars = [0.35, 0.7, 0.5, 1, 0.6, 0.85, 0.45, 0.75, 0.4, 0.9, 0.55, 0.3];
  return (
    <div className="relative mx-auto h-[560px] w-full max-w-[560px]" aria-hidden>
      {/* glow rings */}
      <div className="absolute left-[8%] top-[6%] h-[480px] w-[480px] rounded-full border border-white/10" />
      <div className="absolute left-[18%] top-[16%] h-[360px] w-[360px] rounded-full border border-dashed border-white/10" />
      <div className="absolute left-[22%] top-[22%] h-[300px] w-[300px] rounded-full bg-navy-500/30 blur-3xl" />

      {/* Phone */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="absolute left-[6%] top-[2%] w-[268px]"
      >
        <div className="rounded-[2.6rem] bg-[#060B16] p-2.5 shadow-[0_40px_80px_-24px_rgba(0,0,0,0.8)] ring-1 ring-white/15">
          <div className="relative h-[530px] overflow-hidden rounded-[2.1rem] bg-gradient-to-b from-[#0F2A52] via-[#0B1E3C] to-[#081428] px-4 pt-3">
            <div className="mx-auto h-5 w-24 rounded-full bg-black/70" />
            <div className="mt-4 text-center">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/50">{x.callLive}</p>
              <div className="mx-auto mt-3 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-accent to-[#E86E10] shadow-[0_10px_30px_-8px_rgba(242,140,40,0.8)]">
                <PhoneCall className="h-6 w-6 text-white" />
              </div>
              <p className="mt-2 text-base font-bold text-white">{s.header.title}</p>
              <p className="font-mono text-xs text-emerald-300">● 00:42</p>
            </div>
            <div className="eq mx-auto mt-3 flex h-8 w-fit items-center gap-[3px]">
              {bars.map((h, i) => (
                <i key={i} className="bg-gradient-to-t from-sky-400 to-white" style={{ animationDelay: `${i * 0.09}s`, height: `${h * 100}%` }} />
              ))}
            </div>
            <div className="mt-4 space-y-2.5 text-[13px] leading-snug">
              <motion.p initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6 }} className="w-[85%] rounded-2xl rounded-bl-md bg-white/10 px-3.5 py-2.5 text-white/90">
                {x.prompt}
              </motion.p>
              <motion.p initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.1 }} className="ml-auto flex w-fit max-w-[85%] items-center gap-1.5 rounded-2xl rounded-br-md bg-accent px-3.5 py-2.5 font-semibold text-navy-900">
                <Mic className="h-3.5 w-3.5" /> {x.reply}
              </motion.p>
              <motion.p initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.6 }} className="w-[85%] rounded-2xl rounded-bl-md bg-white/10 px-3.5 py-2.5 text-white/90">
                {x.digits}
              </motion.p>
              <motion.p initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 2.1 }} className="ml-auto w-fit rounded-2xl rounded-br-md bg-accent px-3.5 py-2.5 font-mono font-bold tracking-widest text-navy-900">
                4 7 1 9
              </motion.p>
              <motion.p initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 2.7 }} className="flex items-center gap-2 rounded-2xl bg-emerald-500/20 px-3.5 py-2.5 font-semibold text-emerald-200 ring-1 ring-emerald-400/30">
                <BadgeCheck className="h-4 w-4 shrink-0" /> {x.issued}
              </motion.p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Certificate */}
      <motion.div
        initial={{ opacity: 0, y: 30, rotate: 4 }}
        animate={{ opacity: 1, y: 0, rotate: 3 }}
        transition={{ delay: 0.35, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="absolute right-0 top-[10%] w-[250px]"
      >
        <div className="bob overflow-hidden rounded-xl bg-white text-ink shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6)]">
          <div className="tricolour h-1.5" />
          <div className="p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-navy-600">Life Certificate · 2026</p>
            <p className="mt-1 font-display text-lg font-extrabold leading-tight">{x.reply}</p>
            <p className="font-mono text-[11px] text-ink-mute">PZH-TN-2026-000124</p>
            <div className="mt-3 flex items-end justify-between gap-3">
              <div className="rounded-lg border border-line p-1.5">
                <QRCodeSVG value="PZH-TN-2026-000124" size={70} fgColor="#0F2F57" />
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-leaf-50 px-2 py-1 text-[11px] font-bold text-leaf-700 ring-1 ring-leaf-100">
                <BadgeCheck className="h-3.5 w-3.5" /> Valid
              </span>
            </div>
            <p className="mt-3 border-t border-line pt-2 text-[10.5px] text-ink-mute">{x.certOf}</p>
          </div>
        </div>
      </motion.div>

      {/* Bank chip */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7, duration: 0.7 }}
        className="absolute bottom-[12%] right-[2%] w-[250px]"
      >
        <div className="bob-slow flex items-center gap-3 rounded-xl border border-white/15 bg-white/10 p-3.5 text-white shadow-2xl backdrop-blur-xl">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-emerald-500 text-white">
            <Building2 className="h-5 w-5" />
          </span>
          <span className="text-[13px] font-semibold leading-snug">{x.bankOk}</span>
        </div>
      </motion.div>

      {/* Live counter */}
      {verifiedCount && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} className="absolute bottom-[1%] left-[30%]">
          <div className="flex items-center gap-2.5 rounded-full border border-white/15 bg-navy-900/80 px-4 py-2 text-sm text-white shadow-xl backdrop-blur">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </span>
            <b className="font-display">{verifiedCount}</b>
            <span className="text-white/70">{x.verifiedCycle}</span>
          </div>
        </motion.div>
      )}
    </div>
  );
}
