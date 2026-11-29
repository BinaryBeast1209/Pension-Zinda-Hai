"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlarmClock, ArrowRight } from "lucide-react";
import { useSite } from "@/lib/useSite";
import { cn } from "@/lib/utils";

const DEADLINE = new Date("2026-11-30T23:59:59+05:30").getTime();

/** Live countdown to the life-certificate deadline. */
export function Countdown({ href }: { href: string }) {
  const x = useSite().extra;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (now === null) return <div className="h-[132px]" />;
  const left = Math.max(0, DEADLINE - now);
  const closed = left === 0;
  const d = Math.floor(left / 864e5);
  const parts = [d, Math.floor(left / 36e5) % 24, Math.floor(left / 6e4) % 60, Math.floor(left / 1e3) % 60];
  const title = closed ? x.closed : d === 0 ? x.lastDay : null;

  return (
    <div className={cn("relative overflow-hidden rounded-2xl border shadow-card", closed ? "border-red-200 bg-red-50" : "border-accent-100 bg-gradient-to-r from-accent-50 via-white to-white")}>
      <div className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-accent via-navy-500 to-leaf-500" aria-hidden />
      <div className="flex flex-col gap-6 px-7 py-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <span className={cn("grid h-14 w-14 shrink-0 place-items-center rounded-xl text-white", closed ? "bg-red-600" : "bg-accent")}>
            <AlarmClock className="h-7 w-7" aria-hidden />
          </span>
          <div>
            <p className="font-display text-xl font-extrabold text-ink">
              {title ?? (
                <>
                  <span className="text-accent-700">
                    {d} {x.units[0]}
                  </span>{" "}
                  {x.daysLeft}
                </>
              )}
            </p>
            <p className="text-[15px] text-ink-mute">{closed ? x.closedSub : x.openSub}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {!closed && (
            <div className="flex gap-2" role="timer" aria-live="off">
              {parts.map((n, i) => (
                <div key={i} className="w-[72px] rounded-lg bg-navy-800 py-2 text-center text-white shadow-soft">
                  <p className="font-display text-2xl font-extrabold tabular-nums leading-none">{String(n).padStart(2, "0")}</p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-white/60">{x.units[i]}</p>
                </div>
              ))}
            </div>
          )}
          <Link href={href} className="inline-flex min-h-[56px] items-center gap-2 rounded-lg bg-navy-700 px-6 font-bold text-white shadow-glow transition hover:bg-navy-800">
            {x.verifyNow}
            <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
