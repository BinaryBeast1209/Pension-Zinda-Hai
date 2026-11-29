"use client";

import Link from "next/link";
import { Mail, Phone, ShieldCheck } from "lucide-react";
import { useSite } from "@/lib/useSite";
import { LogoMark } from "./Logo";

export function Footer() {
  const s = useSite();
  return (
    <footer className="relative z-10 mt-20 bg-navy-900 text-white/80">
      <div className="tricolour h-1 w-full" aria-hidden />
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <div className="flex items-center gap-3">
            <LogoMark className="h-12 w-12" />
            <div>
              <p className="font-display text-xl font-extrabold text-white">{s.header.title}</p>
              <p className="text-sm text-white/60">{s.header.sub}</p>
            </div>
          </div>
          <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-white/70">{s.footer.about}</p>
          <div className="mt-6 space-y-2 text-[15px]">
            <p className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 text-accent" aria-hidden />
              <span className="font-semibold text-white">{s.helpBand.phone}</span>
              <span className="text-white/50">· {s.helpBand.hours}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 text-accent" aria-hidden />
              {s.helpBand.email}
            </p>
          </div>
        </div>
        {s.footer.cols.map((c) => (
          <div key={c.h}>
            <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-white">{c.h}</h2>
            <ul className="mt-4 space-y-2.5 text-[15px]">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-white/70 underline-offset-4 transition hover:text-white hover:underline">
                    {l.l}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-5 py-6 text-[13px] text-white/55 sm:px-8 lg:flex-row lg:items-start lg:justify-between">
          <p className="flex max-w-3xl items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-leaf-500" aria-hidden />
            <span>{s.footer.disclaimer}</span>
          </p>
          <div className="shrink-0 lg:text-right">
            <p>{s.footer.updated}</p>
            <p>{s.footer.visitors}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
