"use client";

import { useState } from "react";
import { ArrowRight, Building2, ExternalLink, KeyRound, Landmark, Layers, PhoneCall, UserRound } from "lucide-react";
import { PORTALS } from "@pzh/api-client";

const roles = [
  {
    icon: UserRound,
    tone: "from-accent to-[#E06A0E]",
    who: "Pensioner",
    name: "Lakshmi Ammal · 80 · Chennai",
    what: "Sees her status, takes the voice verification call, downloads her signed life certificate. Prefer someone already verified? Use Suresh Patil below.",
    href: `${PORTALS.citizen}/login?demo=1&next=%2Fhome`,
    extra: { label: "Start the verification call", href: `${PORTALS.citizen}/login?demo=1&next=%2Fcall` },
    extra2: { label: "Suresh Patil · Pune · already verified", href: `${PORTALS.citizen}/login?demo=2&next=%2Fcertificates` },
    cred: "Demo mobile · OTP filled in automatically",
  },
  {
    icon: Landmark,
    tone: "from-navy-500 to-navy-800",
    who: "Government officer",
    name: "Pension department console",
    what: "Live dashboard, voice enrolment, human review queue (maker–checker), audit chain.",
    href: `${PORTALS.gov}/login?demo=1`,
    cred: "officer@pzh.gov.in · Demo@1234",
  },
  {
    icon: Building2,
    tone: "from-leaf-500 to-leaf-700",
    who: "Bank (disbursing agency)",
    name: "State Bank of India · demo",
    what: "Verifies certificates by QR, sees who can be paid, runs the monthly pay / withhold list.",
    href: `${PORTALS.bank}/login?demo=1`,
    cred: "bank@sbi.pzh.in · Demo@1234",
  },
];

const tour = [
  ["See the state at a glance", "Government → Dashboard", `${PORTALS.gov}/login?demo=1&next=%2Fdashboard`],
  ["Enrol a pensioner's voice", "Government → Pensioners → Lakshmi Ammal", `${PORTALS.gov}/login?demo=1&next=%2Fpensioners`],
  ["Verify by voice", "Pensioner → Verify by voice (speak in the browser)", `${PORTALS.citizen}/login?demo=1&next=%2Fcall`],
  ["Get the signed certificate", "Pensioner (Suresh Patil) → My certificates → Download PDF", `${PORTALS.citizen}/login?demo=2&next=%2Fcertificates`],
  ["Bank checks it", "Bank → Verify → paste the certificate link or scan the QR", `${PORTALS.bank}/login?demo=1&next=%2Fverify`],
  ["Humans decide the hard cases", "Government → Review queue", `${PORTALS.gov}/login?demo=1&next=%2Fcases`],
] as const;

export default function DemoLauncher() {
  const [blocked, setBlocked] = useState(false);
  const openAll = () => {
    const wins = roles.map((r) => window.open(r.href, "_blank", "noopener"));
    // Browsers usually allow only one pop-up per click; tell the visitor if the others were blocked.
    setBlocked(wins.slice(1).some((w) => w === null));
  };

  return (
    <div>
      <section className="bg-hero relative overflow-hidden text-white">
        <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="relative mx-auto max-w-7xl px-5 py-14 sm:px-8">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3.5 py-1.5 text-sm font-semibold text-white/85">
            <Layers className="h-4 w-4" aria-hidden /> Demo launcher · Scaler × Wispr Flow hackathon
          </p>
          <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            One product, <span className="text-hero-accent">three portals.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-white/75">
            Pick a role. Each opens in its own tab and signs you in automatically with demo data — no passwords to type. Switch roles any time with the switcher at
            the bottom of every page.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button onClick={openAll} className="inline-flex min-h-[56px] items-center gap-2 rounded-xl bg-accent px-6 text-lg font-extrabold text-navy-900 shadow-[0_18px_40px_-14px_rgba(242,140,40,0.9)] transition hover:brightness-105">
              Open all three portals
              <ExternalLink className="h-5 w-5" aria-hidden />
            </button>
            {blocked && <p className="text-sm text-white/80">Your browser blocked some tabs — use the buttons below instead.</p>}
          </div>
        </div>
      </section>

      <div className="mx-auto -mt-8 grid max-w-7xl gap-5 px-5 sm:px-8 lg:grid-cols-3">
        {roles.map((r) => (
          <div key={r.who} className="relative flex flex-col rounded-2xl border border-line bg-white p-6 shadow-lift">
            <span className={`grid h-14 w-14 place-items-center rounded-xl bg-gradient-to-br ${r.tone} text-white shadow-glow`}>
              <r.icon className="h-7 w-7" aria-hidden />
            </span>
            <p className="mt-4 text-sm font-bold uppercase tracking-[0.14em] text-ink-mute">{r.who}</p>
            <h2 className="font-display text-2xl font-extrabold text-ink">{r.name}</h2>
            <p className="mt-2 flex-1 text-[15px] leading-relaxed text-ink-soft">{r.what}</p>
            <p className="mt-4 flex items-center gap-2 rounded-lg bg-ivory px-3 py-2 font-mono text-[13px] text-ink-soft">
              <KeyRound className="h-4 w-4 shrink-0 text-navy-600" aria-hidden />
              {r.cred}
            </p>
            <a href={r.href} target="_blank" rel="noopener" className="mt-4 inline-flex min-h-[52px] items-center justify-center gap-2 rounded-lg bg-navy-700 font-bold text-white transition hover:bg-navy-800">
              Open as {r.who.split(" ")[0].toLowerCase()}
              <ArrowRight className="h-5 w-5" aria-hidden />
            </a>
            {r.extra && (
              <a href={r.extra.href} target="_blank" rel="noopener" className="mt-2 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border-2 border-navy-200 font-bold text-navy-800 transition hover:border-navy-400">
                <PhoneCall className="h-4 w-4" aria-hidden />
                {r.extra.label}
              </a>
            )}
            {"extra2" in r && r.extra2 && (
              <a href={r.extra2.href} target="_blank" rel="noopener" className="mt-2 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border-2 border-line font-bold text-leaf-700 transition hover:border-leaf-500">
                <UserRound className="h-4 w-4" aria-hidden />
                {r.extra2.label}
              </a>
            )}
          </div>
        ))}
      </div>

      <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <h2 className="font-display text-3xl font-extrabold tracking-tight">The 5-minute walkthrough</h2>
        <p className="mt-2 text-lg text-ink-soft">Follow one life certificate from a voice to a bank&apos;s payment list.</p>
        <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {tour.map(([t, d, href], i) => (
            <li key={t}>
              <a href={href} target="_blank" rel="noopener" className="group flex h-full gap-4 rounded-xl border border-line bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:border-navy-300">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-navy-700 font-bold text-white">{i + 1}</span>
                <span>
                  <span className="block font-display text-lg font-bold text-ink">{t}</span>
                  <span className="mt-1 block text-[14px] text-ink-mute">{d}</span>
                </span>
                <ExternalLink className="ml-auto h-4 w-4 shrink-0 text-ink-mute transition group-hover:text-navy-700" aria-hidden />
              </a>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-sm text-ink-mute">
          API documentation:{" "}
          <a className="font-semibold text-navy-700 underline" href={`${PORTALS.api}/docs`} target="_blank" rel="noopener">
            {PORTALS.api}/docs
          </a>{" "}
          · Source: github.com/BinaryBeast1209/Pension-Zinda-Hai
        </p>
      </section>
    </div>
  );
}
