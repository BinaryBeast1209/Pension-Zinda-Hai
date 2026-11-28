"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, type Variants } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  ChevronDown,
  Lock,
  MapPin,
  Mic,
  PhoneCall,
  PhoneIncoming,
  ScanLine,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from "lucide-react";
import type { PublicStats } from "@pzh/api-client";
import { api } from "@/lib/api";
import { useAuth, useLang } from "@/lib/providers";
import { formatNumber } from "@/lib/utils";
import type { TKey } from "@/lib/i18n";
import { Button, Card, Container, LinkButton, SectionHeading } from "@/components/ui";
import { VoiceOrb } from "@/components/VoiceOrb";
import { CallPreview, PoweredBy } from "@/components/CallPreview";

const FALLBACK_STATS: PublicStats = {
  pensioners_served: 48210,
  certificates_issued: 41876,
  avg_call_seconds: 74,
  languages: ["hi", "ta", "te", "en"],
  districts: 38,
};

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: (i: number = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.6, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] } }),
};

export default function LandingPage() {
  const { t, lang } = useLang();
  const { token, ready } = useAuth();
  const [stats, setStats] = useState<PublicStats | null>(null);

  useEffect(() => {
    let alive = true;
    api.publicApi
      .stats()
      .then((s) => alive && setStats(s))
      .catch(() => alive && setStats(FALLBACK_STATS));
    return () => {
      alive = false;
    };
  }, []);

  const tryHref = ready && token ? "/call" : "/login?next=%2Fcall";

  return (
    <>
      {/* ---------------- HERO ---------------- */}
      <section className="relative overflow-hidden pb-20 pt-10 sm:pt-16">
        <Container className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
          <motion.div initial="hidden" animate="show">
            <motion.p
              variants={fadeUp}
              custom={0}
              className="inline-flex items-center gap-2 rounded-full border border-marigold-200 bg-white/80 px-4 py-2 text-base font-semibold text-marigold-800 shadow-soft"
            >
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-leaf-500 opacity-60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-leaf-500" />
              </span>
              {t("landing.eyebrow")}
            </motion.p>
            <motion.h1
              variants={fadeUp}
              custom={1}
              className="mt-6 text-5xl font-extrabold leading-[1.05] tracking-tight text-ink sm:text-6xl lg:text-[4.25rem]"
            >
              {t("landing.title1")}
              <br />
              <span className="text-gradient">{t("landing.title2")}</span>
            </motion.h1>
            <motion.p variants={fadeUp} custom={2} className="mt-6 max-w-xl text-xl leading-relaxed text-ink-soft sm:text-2xl">
              {t("landing.subtitle")}
            </motion.p>
            <motion.div variants={fadeUp} custom={3} className="mt-10 flex flex-col gap-4 sm:flex-row">
              <LinkButton href={tryHref} size="xl" icon={<PhoneCall className="h-6 w-6" />}>
                {t("landing.ctaTry")}
              </LinkButton>
              {!(ready && token) && (
                <LinkButton href="/login" size="xl" variant="secondary" icon={<Smartphone className="h-6 w-6" />}>
                  {t("landing.ctaLogin")}
                </LinkButton>
              )}
            </motion.div>
            <motion.p variants={fadeUp} custom={4} className="mt-6 flex items-center gap-2 text-base text-ink-mute">
              <BadgeCheck className="h-5 w-5 text-leaf-600" aria-hidden />
              {t("landing.worksOn")}
            </motion.p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="relative mx-auto"
          >
            <VoiceOrb size={420} state="idle" />
            <FloatingChip className="left-[-4%] top-[14%]" delay={0.6} icon={<PhoneIncoming className="h-5 w-5" />}>
              {t("how.s1.t")}
            </FloatingChip>
            <FloatingChip className="right-[-6%] top-[46%]" delay={0.9} icon={<Mic className="h-5 w-5" />}>
              {t("how.s2.t")}
            </FloatingChip>
            <FloatingChip className="bottom-[8%] left-[6%]" delay={1.2} tone="green" icon={<BadgeCheck className="h-5 w-5" />}>
              {t("how.s3.t")}
            </FloatingChip>
          </motion.div>
        </Container>
      </section>

      <PoweredBy />

      {/* ---------------- HOW IT WORKS ---------------- */}
      <section className="py-20" aria-labelledby="how">
        <Container>
          <div id="how">
            <SectionHeading title={t("how.title")} subtitle={t("how.subtitle")} center />
          </div>
          <div className="relative mt-14 grid gap-6 md:grid-cols-3">
            <div
              className="pointer-events-none absolute left-[16%] right-[16%] top-[60px] hidden h-[3px] rounded-full bg-gradient-to-r from-marigold-200 via-marigold-400 to-leaf-500 md:block"
              aria-hidden
            />
            {(
              [
                { icon: PhoneIncoming, t: "how.s1.t", d: "how.s1.d" },
                { icon: Mic, t: "how.s2.t", d: "how.s2.d" },
                { icon: BadgeCheck, t: "how.s3.t", d: "how.s3.d" },
              ] as { icon: typeof Mic; t: TKey; d: TKey }[]
            ).map((s, i) => (
              <motion.div
                key={s.t}
                variants={fadeUp}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, margin: "-80px" }}
                custom={i}
              >
                <Card className="h-full p-8 text-center">
                  <div className="relative mx-auto grid h-[88px] w-[88px] place-items-center rounded-3xl bg-saffron text-white shadow-glow">
                    <s.icon className="h-10 w-10" aria-hidden />
                    <span className="absolute -right-3 -top-3 grid h-10 w-10 place-items-center rounded-full border-4 border-ivory bg-ink text-base font-bold text-white">
                      {i + 1}
                    </span>
                  </div>
                  <h3 className="mt-7 text-2xl font-bold">{t(s.t)}</h3>
                  <p className="mt-3 text-lg text-ink-soft">{t(s.d)}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </Container>
      </section>

      <CallPreview
        lang={lang}
        title="A 60-second call. That's the whole process."
        subtitle="No app, no fingerprint, no travel. Our office calls, you speak in your own language, and your certificate is issued while you're still on the line."
      />

      {/* ---------------- STATS ---------------- */}
      <section className="py-10" aria-label="Statistics">
        <Container>
          <div className="relative overflow-hidden rounded-[2.5rem] bg-ink px-6 py-12 text-white sm:px-12">
            <div
              className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-marigold-500/30 blur-3xl"
              aria-hidden
            />
            <div className="pointer-events-none absolute -bottom-24 -left-10 h-72 w-72 rounded-full bg-marigold-600/25 blur-3xl" aria-hidden />
            <div className="relative grid grid-cols-2 gap-8 lg:grid-cols-4">
              {(
                [
                  { k: "stats.pensioners", v: stats?.pensioners_served },
                  { k: "stats.certificates", v: stats?.certificates_issued },
                  { k: "stats.seconds", v: stats?.avg_call_seconds },
                  { k: "stats.languages", v: stats?.languages.length },
                ] as { k: TKey; v: number | undefined }[]
              ).map((s) => (
                <div key={s.k}>
                  {s.v === undefined ? (
                    <div className="h-14 w-32 animate-pulse rounded-2xl bg-white/10" />
                  ) : (
                    <CountUp value={s.v} format={(n) => formatNumber(n, lang)} />
                  )}
                  <p className="mt-2 text-lg text-white/70">{t(s.k)}</p>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* ---------------- TRUST ---------------- */}
      <section className="py-20" aria-labelledby="trust">
        <Container>
          <div id="trust">
            <SectionHeading eyebrow={t("brand.tagline")} title={t("trust.title")} subtitle={t("trust.subtitle")} />
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2">
            {(
              [
                { icon: MapPin, t: "trust.india.t", d: "trust.india.d" },
                { icon: Lock, t: "trust.encrypted.t", d: "trust.encrypted.d" },
                { icon: UserCheck, t: "trust.human.t", d: "trust.human.d" },
                { icon: ShieldCheck, t: "trust.consent.t", d: "trust.consent.d" },
              ] as { icon: typeof Mic; t: TKey; d: TKey }[]
            ).map((f, i) => (
              <motion.div
                key={f.t}
                variants={fadeUp}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, margin: "-60px" }}
                custom={i}
              >
                <Card className="flex h-full gap-5 p-7">
                  <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-leaf-50 text-leaf-700 ring-1 ring-leaf-500/20">
                    <f.icon className="h-7 w-7" aria-hidden />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">{t(f.t)}</h3>
                    <p className="mt-2 text-lg text-ink-soft">{t(f.d)}</p>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </Container>
      </section>

      {/* ---------------- VERIFY A CERTIFICATE ---------------- */}
      <section className="py-10" aria-labelledby="verify-box">
        <Container>
          <VerifyBox />
        </Container>
      </section>

      {/* ---------------- FAQ ---------------- */}
      <section className="py-20" aria-labelledby="faq">
        <Container className="max-w-4xl">
          <div id="faq">
            <SectionHeading title={t("faq.title")} center />
          </div>
          <div className="mt-12 space-y-4">
            {([1, 2, 3, 4, 5] as const).map((n) => (
              <FaqItem key={n} q={t(`faq.q${n}` as TKey)} a={t(`faq.a${n}` as TKey)} />
            ))}
          </div>
        </Container>
      </section>

      {/* ---------------- FINAL CTA ---------------- */}
      <section className="pb-6">
        <Container>
          <div className="relative overflow-hidden rounded-[2.5rem] bg-saffron px-8 py-14 text-center text-white shadow-glow sm:px-16">
            <div className="pointer-events-none absolute inset-0 opacity-30 [background:radial-gradient(600px_200px_at_50%_0%,white,transparent)]" />
            <h2 className="relative text-4xl font-extrabold tracking-tight sm:text-5xl">{t("brand.tagline")}</h2>
            <div className="relative mt-8 flex justify-center">
              <LinkButton href={tryHref} size="xl" variant="dark" icon={<PhoneCall className="h-6 w-6" />}>
                {t("landing.ctaTry")}
                <ArrowRight className="h-6 w-6" aria-hidden />
              </LinkButton>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

function FloatingChip({
  children,
  icon,
  className,
  delay = 0,
  tone = "amber",
}: {
  children: React.ReactNode;
  icon: React.ReactNode;
  className?: string;
  delay?: number;
  tone?: "amber" | "green";
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.6 }}
      className={`glass absolute hidden items-center gap-2.5 rounded-2xl px-4 py-3 text-base font-semibold shadow-soft sm:flex ${className ?? ""}`}
    >
      <span
        className={`grid h-9 w-9 place-items-center rounded-xl text-white ${tone === "green" ? "bg-leaf-600" : "bg-saffron"}`}
      >
        {icon}
      </span>
      {children}
    </motion.div>
  );
}

function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const dur = 1400;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setN(Math.round(value * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <p className="text-5xl font-extrabold tracking-tight tabular-nums sm:text-6xl">{format(n)}</p>;
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-[76px] w-full items-center justify-between gap-4 px-7 py-5 text-left"
      >
        <span className="text-xl font-bold">{q}</span>
        <span
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-full bg-marigold-50 text-marigold-700 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        >
          <ChevronDown className="h-6 w-6" aria-hidden />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <p className="px-7 pb-7 text-lg leading-relaxed text-ink-soft">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

function VerifyBox() {
  const { t } = useLang();
  const router = useRouter();
  const [value, setValue] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = value.trim().toUpperCase();
    if (v) router.push(`/verify/${encodeURIComponent(v)}`);
  };
  return (
    <Card className="grid gap-8 p-8 sm:p-10 lg:grid-cols-[1fr_1.2fr] lg:items-center">
      <div className="flex gap-5">
        <div className="grid h-16 w-16 shrink-0 place-items-center rounded-3xl bg-ink text-white">
          <ScanLine className="h-8 w-8" aria-hidden />
        </div>
        <div>
          <h2 id="verify-box" className="text-3xl font-extrabold tracking-tight">
            {t("verifyBox.title")}
          </h2>
          <p className="mt-2 text-lg text-ink-soft">{t("verifyBox.subtitle")}</p>
        </div>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="cert-no" className="sr-only">
          {t("cert.number")}
        </label>
        <input
          id="cert-no"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={t("verifyBox.placeholder")}
          autoComplete="off"
          className="min-h-[64px] flex-1 rounded-2xl border-2 border-marigold-200 bg-white px-5 font-mono text-xl uppercase tracking-wide outline-none transition placeholder:normal-case placeholder:tracking-normal placeholder:text-ink-mute/70 focus:border-marigold-500"
        />
        <Button type="submit" size="lg" variant="dark" className="min-h-[64px]">
          {t("verifyBox.button")}
          <ArrowRight className="h-5 w-5" aria-hidden />
        </Button>
      </form>
    </Card>
  );
}
