"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, type Variants } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  ClipboardCheck,
  Download,
  FileCheck2,
  Headphones,
  Lock,
  MapPin,
  MessageSquareWarning,
  Mic,
  Phone,
  PhoneCall,
  PhoneIncoming,
  ScanLine,
  Search,
  ShieldCheck,
  Smartphone,
  UserCheck,
  UserRound,
  Users,
} from "lucide-react";
import type { PublicStats } from "@pzh/api-client";
import { api } from "@/lib/api";
import { useAuth, useLang } from "@/lib/providers";
import { useSite } from "@/lib/useSite";
import { cn, formatNumber } from "@/lib/utils";
import { CallPreview } from "@/components/CallPreview";
import { FaqItem } from "@/components/FaqItem";
import { HeroScene } from "@/components/HeroScene";
import { Countdown } from "@/components/Countdown";
import { LanguageShowcase } from "@/components/LanguageShowcase";

const FALLBACK_STATS: PublicStats = {
  pensioners_served: 48210,
  certificates_issued: 41876,
  avg_call_seconds: 74,
  languages: ["hi", "ta", "te", "kn", "ml", "mr", "bn", "en"],
  districts: 38,
};

const up: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: (i: number = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.5, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] } }),
};

const W = "mx-auto w-full max-w-7xl px-5 sm:px-8";

export default function LandingPage() {
  const { lang } = useLang();
  const s = useSite();
  const { token, ready } = useAuth();
  const authed = ready && !!token;
  const [stats, setStats] = useState<PublicStats | null>(null);

  useEffect(() => {
    let alive = true;
    api.publicApi
      .stats()
      .then((x) => alive && setStats(x))
      .catch(() => alive && setStats(FALLBACK_STATS));
    return () => {
      alive = false;
    };
  }, []);

  const callHref = authed ? "/call" : "/login?next=%2Fcall";
  const serviceLinks = [
    { icon: PhoneCall, href: callHref },
    { icon: ClipboardCheck, href: authed ? "/home" : "/login?next=%2Fhome" },
    { icon: Download, href: authed ? "/certificates" : "/login?next=%2Fcertificates" },
    { icon: ScanLine, href: "#verify" },
    { icon: MapPin, href: "/help#camps" },
    { icon: MessageSquareWarning, href: "/help#grievance" },
  ];

  return (
    <>
      {/* ================= HERO ================= */}
      <section className="bg-hero relative overflow-hidden text-white">
        <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className={cn(W, "relative grid items-center gap-8 pb-36 pt-14 lg:grid-cols-[1.08fr_1fr] lg:pb-40 lg:pt-16")}>
          <motion.div initial="hidden" animate="show">
            <motion.p variants={up} custom={0} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3.5 py-1.5 text-sm font-semibold text-white/85 backdrop-blur">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              {s.hero.kicker}
            </motion.p>
            <motion.h1 variants={up} custom={1} className="mt-7 font-display text-[2.7rem] font-extrabold leading-[1.05] tracking-tight sm:text-6xl xl:text-[4.1rem]">
              {s.hero.title}
              <br />
              <span className="text-hero-accent">{s.hero.accent}</span>
            </motion.h1>
            <motion.p variants={up} custom={2} className="mt-6 max-w-xl text-xl leading-relaxed text-white/75">
              {s.hero.sub}
            </motion.p>
            <motion.div variants={up} custom={3} className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href={callHref} className="group inline-flex min-h-[62px] items-center justify-center gap-3 rounded-xl bg-accent px-7 text-lg font-extrabold text-navy-900 shadow-[0_18px_40px_-14px_rgba(242,140,40,0.9)] transition hover:brightness-105">
                <PhoneCall className="h-5 w-5" aria-hidden />
                {s.hero.cta1}
                <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" aria-hidden />
              </Link>
              <Link href="#how" className="inline-flex min-h-[62px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/[0.06] px-7 text-lg font-bold text-white backdrop-blur transition hover:bg-white/[0.12]">
                {s.hero.cta2}
              </Link>
            </motion.div>
            <motion.ul variants={up} custom={4} className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-white/70">
              {[s.hero.anyPhone, s.trust.items[0].t, s.trust.items[2].t].map((t, i) => (
                <li key={t} className="flex items-center gap-2">
                  {[<Smartphone key="a" className="h-4 w-4 text-accent" />, <MapPin key="b" className="h-4 w-4 text-accent" />, <UserCheck key="c" className="h-4 w-4 text-accent" />][i]}
                  {t}
                </li>
              ))}
            </motion.ul>
          </motion.div>
          <div className="hidden lg:block">
            <HeroScene verifiedCount={stats ? formatNumber(stats.certificates_issued, lang) : undefined} />
          </div>
        </div>
        <svg className="absolute bottom-0 left-0 h-16 w-full text-ivory" viewBox="0 0 1440 64" preserveAspectRatio="none" aria-hidden>
          <path d="M0 64V40C240 8 480 0 720 12s480 40 720 20v32z" fill="currentColor" />
        </svg>
      </section>

      {/* Quick services bar (overlaps the hero) */}
      <div className={cn(W, "relative z-10 -mt-28")}>
        <QuickBar authed={authed} />
      </div>

      {/* Key facts */}
      <div className={cn(W, "mt-8")}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {s.facts.map((f, i) => (
            <div key={f.t} className="flex items-center gap-4 rounded-xl border border-line bg-white px-5 py-4 shadow-card">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-navy-50 to-navy-100 text-navy-700">
                {[<PhoneIncoming key="a" className="h-6 w-6" />, <Headphones key="b" className="h-6 w-6" />, <Smartphone key="c" className="h-6 w-6" />, <BadgeCheck key="d" className="h-6 w-6" />][i]}
              </span>
              <div>
                <p className="font-display text-xl font-extrabold text-ink">{f.t}</p>
                <p className="text-[14px] text-ink-mute">{f.d}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Deadline countdown */}
      <div className={cn(W, "mt-8")}>
        <Countdown href={callHref} />
      </div>

      {/* ================= SERVICES ================= */}
      <section id="services" className="py-20" aria-labelledby="services-h">
        <div className={W}>
          <Heading id="services-h" title={s.services.title} sub={s.services.sub} />
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {s.services.items.map((it, i) => {
              const L = serviceLinks[i];
              return (
                <motion.div key={it.t} variants={up} initial="hidden" whileInView="show" viewport={{ once: true, margin: "-60px" }} custom={i}>
                  <Link href={L.href} className="group relative flex h-full gap-5 overflow-hidden rounded-2xl border border-line bg-white p-6 shadow-card transition duration-300 hover:-translate-y-1 hover:border-navy-300 hover:shadow-lift">
                    <span className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-accent via-navy-500 to-leaf-500 transition duration-300 group-hover:scale-x-100" aria-hidden />
                    <span className="pointer-events-none absolute -right-2 -top-4 font-display text-[5.5rem] font-extrabold leading-none text-navy-50" aria-hidden>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className={cn("relative grid h-14 w-14 shrink-0 place-items-center rounded-xl text-white shadow-glow", i === 0 ? "bg-gradient-to-br from-accent to-[#E06A0E]" : "bg-gradient-to-br from-navy-500 to-navy-800")}>
                      <L.icon className="h-7 w-7" aria-hidden />
                    </span>
                    <span className="relative flex-1">
                      <span className="block font-display text-xl font-bold text-ink">{it.t}</span>
                      <span className="mt-1 block text-[15px] leading-relaxed text-ink-soft">{it.d}</span>
                      <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-navy-700">
                        {s.services.open}
                        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden />
                      </span>
                    </span>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= LANGUAGES ================= */}
      <section className="pb-16" aria-label="Languages">
        <div className={W}>
          <div className="rounded-3xl border border-line bg-white p-8 shadow-card sm:p-10">
            <LanguageShowcase />
          </div>
        </div>
      </section>

      {/* ================= DATES + WHO / NEED ================= */}
      <section className="border-y border-line bg-white py-16" aria-labelledby="dates-h">
        <div className={cn(W, "grid gap-10 lg:grid-cols-[1.35fr_1fr]")}>
          <div>
            <Heading id="dates-h" title={s.dates.title} sub={s.dates.sub} icon={<CalendarDays className="h-5 w-5" />} />
            <ol className="relative mt-10 grid gap-6 sm:grid-cols-4 sm:gap-3">
              <span className="absolute left-[22px] top-0 h-full w-0.5 bg-line sm:left-0 sm:right-0 sm:top-[22px] sm:h-0.5 sm:w-full" aria-hidden />
              {s.dates.items.map((d, i) => (
                <li key={d.d} className="relative flex gap-4 sm:block">
                  <span
                    className={cn(
                      "relative z-10 grid h-11 w-11 shrink-0 place-items-center rounded-full border-4 border-white text-xs font-extrabold shadow-soft",
                      i === 2 ? "bg-accent text-navy-900" : i === 3 ? "bg-red-600 text-white" : "bg-navy-700 text-white",
                    )}
                  >
                    {i + 1}
                  </span>
                  <div className="sm:mt-4">
                    <p className={cn("font-display text-2xl font-extrabold", i === 2 ? "text-accent-700" : i === 3 ? "text-red-700" : "text-navy-800")}>{d.d}</p>
                    <p className="mt-0.5 font-semibold text-ink">{d.t}</p>
                    <p className="text-sm text-ink-mute">{d.s}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="grid gap-5">
            <div className="rounded-xl border border-line bg-ivory p-6">
              <h3 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                <Users className="h-5 w-5 text-navy-700" aria-hidden />
                {s.who.title}
              </h3>
              <ul className="mt-3 space-y-2">
                {s.who.items.map((x) => (
                  <li key={x} className="flex gap-2.5 text-[15px] text-ink-soft">
                    <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-navy-600" aria-hidden />
                    {x}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-leaf-100 bg-leaf-50 p-6">
              <h3 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                <FileCheck2 className="h-5 w-5 text-leaf-700" aria-hidden />
                {s.need.title}
              </h3>
              <ul className="mt-3 space-y-2">
                {s.need.items.map((x) => (
                  <li key={x} className="flex gap-2.5 text-[15px] text-ink-soft">
                    <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-leaf-600" aria-hidden />
                    {x}
                  </li>
                ))}
              </ul>
              <p className="mt-3 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-leaf-700">{s.need.note}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ================= HOW IT WORKS ================= */}
      <section id="how" className="py-16" aria-labelledby="how-h">
        <div className={W}>
          <Heading id="how-h" title={s.how.title} sub={s.how.sub} center />
          <ol className="relative mt-12 grid gap-5 md:grid-cols-4">
            <span className="absolute left-[12%] right-[12%] top-[38px] hidden h-0.5 bg-gradient-to-r from-navy-200 via-navy-400 to-leaf-500 md:block" aria-hidden />
            {s.how.steps.map((st, i) => {
              const Icon = [UserCheck, PhoneIncoming, Mic, BadgeCheck][i];
              return (
                <motion.li key={st.t} variants={up} initial="hidden" whileInView="show" viewport={{ once: true }} custom={i} className="relative text-center">
                  <span className={cn("relative z-10 mx-auto grid h-[76px] w-[76px] place-items-center rounded-2xl border-4 border-ivory text-white shadow-glow", i === 3 ? "bg-leaf-600" : "bg-navy-700")}>
                    <Icon className="h-8 w-8" aria-hidden />
                    <span className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-accent text-xs font-extrabold text-navy-900">{i + 1}</span>
                  </span>
                  <h3 className="mt-5 font-display text-xl font-bold">{st.t}</h3>
                  <p className="mx-auto mt-2 max-w-xs text-[15px] leading-relaxed text-ink-soft">{st.d}</p>
                </motion.li>
              );
            })}
          </ol>
        </div>
      </section>

      <div className="border-y border-line bg-white">
        <CallPreview lang={lang} title={s.how.listen} subtitle={s.hero.sub} />
      </div>

      {/* ================= NOTICES + SAFETY ================= */}
      <section className="py-16" aria-labelledby="notices-h">
        <div className={cn(W, "grid gap-8 lg:grid-cols-[1.6fr_1fr]")}>
          <div className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
            <div className="flex items-center justify-between border-b border-line bg-navy-700 px-6 py-4 text-white">
              <h2 id="notices-h" className="font-display text-lg font-bold">
                {s.notices.title}
              </h2>
              <Link href="/help" className="text-sm font-semibold text-white/80 underline-offset-4 hover:text-white hover:underline">
                {s.notices.all}
              </Link>
            </div>
            <ul className="divide-y divide-line">
              {s.notices.items.map((n) => (
                <li key={n.t} className="flex gap-5 px-6 py-4">
                  <span className="w-28 shrink-0 pt-0.5 font-mono text-[13px] font-semibold text-ink-mute">{n.date}</span>
                  <span className="flex-1 text-[15px] font-medium text-ink">
                    {n.t}
                    {n.tag && (
                      <span className={cn("ml-2 inline-flex rounded px-2 py-0.5 align-middle text-[11px] font-bold uppercase tracking-wider", n === s.notices.items[0] ? "bg-red-50 text-red-700 ring-1 ring-red-100" : "bg-leaf-50 text-leaf-700 ring-1 ring-leaf-100")}>
                        {n.tag}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-accent-100 bg-accent-50 p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-accent-700">
              <AlertTriangle className="h-5 w-5" aria-hidden />
              {s.safety.title}
            </h2>
            <ul className="mt-4 space-y-3">
              {s.safety.items.map((x) => (
                <li key={x} className="flex gap-3 text-[15px] leading-relaxed text-ink">
                  <Lock className="mt-1 h-4 w-4 shrink-0 text-accent-700" aria-hidden />
                  {x}
                </li>
              ))}
            </ul>
            <a href={`tel:${s.helpBand.phone}`} className="mt-5 flex items-center gap-2 rounded-lg bg-white px-4 py-3 font-bold text-navy-800 ring-1 ring-accent-100">
              <Phone className="h-4 w-4" aria-hidden />
              {s.helpBand.phone}
            </a>
          </div>
        </div>
      </section>

      {/* ================= STATS + TRUST ================= */}
      <section className="pb-16" aria-label={s.stats.title}>
        <div className={W}>
          <div className="pattern-dots relative overflow-hidden rounded-2xl bg-navy-800 px-6 py-10 text-white sm:px-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-display text-2xl font-extrabold">{s.stats.title}</h2>
              <p className="text-sm text-white/60">{s.stats.note}</p>
            </div>
            <div className="mt-8 grid grid-cols-2 gap-8 lg:grid-cols-4">
              {[
                { l: s.stats.pensioners, v: stats?.pensioners_served },
                { l: s.stats.certificates, v: stats?.certificates_issued },
                { l: s.stats.seconds, v: stats?.avg_call_seconds },
                { l: s.stats.languages, v: stats?.languages.length },
              ].map((x) => (
                <div key={x.l} className="border-l-2 border-accent pl-4">
                  {x.v === undefined ? <div className="h-12 w-28 animate-pulse rounded bg-white/10" /> : <CountUp value={x.v} format={(n) => formatNumber(n, lang)} />}
                  <p className="mt-1 text-[15px] text-white/70">{x.l}</p>
                </div>
              ))}
            </div>
            <div className="mt-10 grid gap-4 border-t border-white/10 pt-8 sm:grid-cols-2 lg:grid-cols-4">
              {s.trust.items.map((x, i) => {
                const Icon = [MapPin, Lock, UserCheck, ShieldCheck][i];
                return (
                  <div key={x.t} className="flex gap-3">
                    <Icon className="mt-1 h-5 w-5 shrink-0 text-leaf-500" aria-hidden />
                    <div>
                      <p className="font-bold text-white">{x.t}</p>
                      <p className="text-sm leading-relaxed text-white/65">{x.d}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ================= FAQ + HELP ================= */}
      <section className="pb-6" aria-labelledby="faq-h">
        <div className={cn(W, "grid gap-8 lg:grid-cols-[1.6fr_1fr]")}>
          <div>
            <Heading id="faq-h" title={s.faq.title} />
            <div className="mt-8 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white shadow-card">
              {s.faq.items.map((f) => (
                <FaqItem key={f.q} q={f.q} a={f.a} />
              ))}
            </div>
            <Link href="/help#faq" className="mt-4 inline-flex items-center gap-1.5 font-bold text-navy-700 hover:underline">
              {s.faq.more}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <aside className="h-fit rounded-xl border border-line bg-white p-7 shadow-card lg:mt-[72px]">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-navy-50 text-navy-700">
              <Headphones className="h-6 w-6" aria-hidden />
            </span>
            <h2 className="mt-4 font-display text-2xl font-extrabold">{s.helpBand.title}</h2>
            <p className="mt-1 text-[15px] text-ink-soft">{s.helpBand.sub}</p>
            <dl className="mt-5 space-y-4">
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.12em] text-ink-mute">{s.helpBand.phoneLabel}</dt>
                <dd className="font-display text-2xl font-extrabold text-navy-800">{s.helpBand.phone}</dd>
                <dd className="text-sm text-ink-mute">{s.helpBand.hours}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.12em] text-ink-mute">{s.helpBand.emailLabel}</dt>
                <dd className="font-semibold text-ink">{s.helpBand.email}</dd>
              </div>
            </dl>
            <Link href="/help#grievance" className="mt-6 flex min-h-[52px] items-center justify-center gap-2 rounded-lg border-2 border-navy-200 font-bold text-navy-800 transition hover:border-navy-400">
              <MessageSquareWarning className="h-5 w-5" aria-hidden />
              {s.helpBand.cta}
            </Link>
          </aside>
        </div>
      </section>
    </>
  );
}

/* ---------------------------------------------------------------- parts */

function Heading({ id, title, sub, center, icon }: { id?: string; title: string; sub?: string; center?: boolean; icon?: React.ReactNode }) {
  return (
    <div className={cn("max-w-3xl", center && "mx-auto text-center")}>
      <div className={cn("flex items-center gap-3", center && "justify-center")}>
        <span className="h-7 w-1.5 rounded-full bg-gradient-to-b from-accent via-navy-500 to-leaf-500" aria-hidden />
        <h2 id={id} className="flex items-center gap-2 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-[2.1rem]">
          {icon && <span className="text-navy-700">{icon}</span>}
          {title}
        </h2>
      </div>
      {sub && <p className={cn("mt-3 text-lg text-ink-soft", !center && "pl-[18px]")}>{sub}</p>}
    </div>
  );
}

function QuickBar({ authed }: { authed: boolean }) {
  const s = useSite();
  const router = useRouter();
  const [value, setValue] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = value.trim().toUpperCase();
    if (v) router.push(`/verify/${encodeURIComponent(v)}`);
  };
  const tiles = [
    { icon: UserRound, l: s.hero.statusBtn, d: s.hero.statusSub, href: authed ? "/home" : "/login?next=%2Fhome" },
    { icon: Download, l: s.services.items[2].t, d: s.services.items[2].d, href: authed ? "/certificates" : "/login?next=%2Fcertificates" },
  ];
  return (
    <div id="verify" className="grid overflow-hidden rounded-2xl border border-line bg-white shadow-[0_30px_70px_-30px_rgba(10,33,64,0.45)] lg:grid-cols-[1.5fr_1fr_1fr]">
      <form onSubmit={submit} className="p-6 sm:p-7">
        <label htmlFor="cert-no" className="flex items-center gap-2 font-display text-lg font-bold text-ink">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-navy-700 text-white">
            <ScanLine className="h-5 w-5" aria-hidden />
          </span>
          {s.hero.verifyLabel}
        </label>
        <div className="mt-4 flex gap-2">
          <input
            id="cert-no"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={s.hero.verifyPh}
            autoComplete="off"
            className="min-h-[56px] min-w-0 flex-1 rounded-lg border-2 border-line bg-ivory px-4 font-mono text-base uppercase tracking-wide outline-none transition placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-ink-mute/70 focus:border-navy-500 focus:bg-white"
          />
          <button type="submit" className="flex min-h-[56px] items-center gap-2 rounded-lg bg-navy-700 px-5 font-bold text-white transition hover:bg-navy-800">
            <Search className="h-5 w-5" aria-hidden />
            <span className="hidden sm:inline">{s.hero.verifyBtn}</span>
          </button>
        </div>
      </form>
      {tiles.map((t) => (
        <Link key={t.l} href={t.href} className="group flex items-start gap-4 border-t border-line p-6 transition hover:bg-navy-50/60 sm:p-7 lg:border-l lg:border-t-0">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-navy-50 text-navy-700 transition group-hover:bg-navy-700 group-hover:text-white">
            <t.icon className="h-5 w-5" aria-hidden />
          </span>
          <span>
            <span className="flex items-center gap-1.5 font-display text-lg font-bold text-ink">
              {t.l}
              <ArrowRight className="h-4 w-4 text-navy-600 transition group-hover:translate-x-1" aria-hidden />
            </span>
            <span className="mt-1 block text-[14px] leading-snug text-ink-mute">{t.d}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / 1300);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <p className="font-display text-4xl font-extrabold tabular-nums sm:text-5xl">{format(n)}</p>;
}
