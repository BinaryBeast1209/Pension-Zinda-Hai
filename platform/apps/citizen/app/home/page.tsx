"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarClock,
  Check,
  Hourglass,
  Landmark,
  PhoneCall,
  PhoneForwarded,
  RotateCcw,
  UserRound,
} from "lucide-react";
import type { Language, MePensioner } from "@pzh/api-client";
import { api } from "@/lib/api";
import { useAuth, useLang } from "@/lib/providers";
import { LANGUAGES, type TKey } from "@/lib/i18n";
import { cn, errorMessage, formatDate, formatDateTime } from "@/lib/utils";
import { AuthGuard } from "@/components/AuthGuard";
import { Button, Card, Container, LinkButton, Skeleton } from "@/components/ui";
import { CertificateCard } from "@/components/CertificateCard";
import { SessionTimeline } from "@/components/SessionTimeline";

export default function HomePage() {
  return (
    <AuthGuard>
      <HomeInner />
    </AuthGuard>
  );
}

type StatusKind = "verified" | "pending" | "review" | "attention" | "notEnrolled" | "suspended";

function statusOf(me: MePensioner): StatusKind {
  const s = me.pensioner.status;
  if (s === "suspended" || s === "deceased") return "suspended";
  if (s === "registered" || !me.pensioner.voiceprint_active) return "notEnrolled";
  if (me.verified_this_cycle || s === "verified") return "verified";
  if (s === "review") return "review";
  if (s === "attention") return "attention";
  return "pending";
}

const statusStyle: Record<
  StatusKind,
  { icon: typeof BadgeCheck; ring: string; bg: string; iconBg: string; text: string }
> = {
  verified: {
    icon: BadgeCheck,
    ring: "ring-leaf-500/25",
    bg: "from-leaf-50 via-white to-leaf-100/60",
    iconBg: "bg-leaf-600",
    text: "text-leaf-700",
  },
  pending: {
    icon: PhoneCall,
    ring: "ring-marigold-500/25",
    bg: "from-marigold-50 via-white to-marigold-100/70",
    iconBg: "bg-saffron",
    text: "text-marigold-800",
  },
  review: {
    icon: Hourglass,
    ring: "ring-calm-500/25",
    bg: "from-calm-50 via-white to-calm-100/60",
    iconBg: "bg-calm-500",
    text: "text-calm-700",
  },
  attention: {
    icon: RotateCcw,
    ring: "ring-marigold-500/25",
    bg: "from-marigold-50 via-white to-orange-100/60",
    iconBg: "bg-marigold-600",
    text: "text-marigold-800",
  },
  notEnrolled: {
    icon: UserRound,
    ring: "ring-stone-400/25",
    bg: "from-stone-50 via-white to-stone-100",
    iconBg: "bg-ink",
    text: "text-ink",
  },
  suspended: {
    icon: AlertCircle,
    ring: "ring-red-500/20",
    bg: "from-red-50 via-white to-stone-50",
    iconBg: "bg-red-600",
    text: "text-red-700",
  },
};

function greetingKey(): TKey {
  const h = new Date().getHours();
  return h < 12 ? "home.greetMorning" : h < 17 ? "home.greetAfternoon" : "home.greetEvening";
}

function HomeInner() {
  const { t, lang, setLang } = useLang();
  const { user } = useAuth();
  const [me, setMe] = useState<MePensioner | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [callBusy, setCallBusy] = useState(false);
  const [callRequested, setCallRequested] = useState<string | null>(null);
  const [callingNow, setCallingNow] = useState(false);
  const [langSaved, setLangSaved] = useState(false);

  const load = useCallback(() => {
    setError(null);
    api.me
      .overview()
      .then(setMe)
      .catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(load, [load]);

  const requestCall = async () => {
    setCallBusy(true);
    try {
      const r = await api.me.requestCall();
      setCallRequested(r.scheduled_for);
      setCallingNow(r.mode === "calling_now");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setCallBusy(false);
    }
  };

  const changeLanguage = async (l: Language) => {
    setLang(l);
    try {
      const p = await api.me.updateLanguage(l);
      setMe((m) => (m ? { ...m, pensioner: p } : m));
      setLangSaved(true);
      setTimeout(() => setLangSaved(false), 2000);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const name = me?.pensioner.full_name_native || me?.pensioner.full_name || user?.full_name || "";
  const firstName = name.split(" ")[0];

  if (error && !me)
    return (
      <Container className="py-24 text-center">
        <AlertCircle className="mx-auto h-14 w-14 text-marigold-600" aria-hidden />
        <h1 className="mt-4 text-3xl font-bold">{t("common.error")}</h1>
        <p className="mt-2 text-lg text-ink-mute">{error}</p>
        <Button className="mt-8" onClick={load}>
          {t("common.retry")}
        </Button>
      </Container>
    );

  if (!me) return <HomeSkeleton />;

  const kind = statusOf(me);
  const st = statusStyle[kind];
  const StatusIcon = st.icon;
  const canVerify = kind === "pending" || kind === "attention" || kind === "verified";

  return (
    <Container className="py-10 sm:py-14">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <p className="text-lg font-semibold text-marigold-700">{t("home.cycle", { cycle: me.current_cycle })}</p>
        <h1 className="mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">{t(greetingKey(), { name: firstName })}</h1>
      </motion.div>

      {/* ------------ Giant status card ------------ */}
      <motion.section
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          "relative mt-8 overflow-hidden rounded-[2.5rem] bg-gradient-to-br p-8 shadow-card ring-1 sm:p-12",
          st.bg,
          st.ring,
        )}
        aria-live="polite"
      >
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/60 blur-3xl" aria-hidden />
        <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <motion.div
              initial={{ scale: 0.6, rotate: -10 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 200, damping: 14, delay: 0.25 }}
              className={cn("grid h-24 w-24 shrink-0 place-items-center rounded-[1.75rem] text-white shadow-soft", st.iconBg)}
            >
              <StatusIcon className="h-12 w-12" aria-hidden />
            </motion.div>
            <div className="max-w-2xl">
              <h2 className={cn("text-4xl font-extrabold tracking-tight sm:text-5xl", st.text)}>
                {t(`home.status.${kind}.t` as TKey)}
              </h2>
              <p className="mt-3 text-xl leading-relaxed text-ink-soft sm:text-2xl">
                {t(`home.status.${kind}.d` as TKey, {
                  date: formatDate(me.latest_certificate?.valid_until ?? me.pensioner.certificate_valid_until, lang),
                })}
              </p>
            </div>
          </div>
          {canVerify && kind !== "verified" && (
            <LinkButton href="/call" size="xl" className="shrink-0" icon={<PhoneCall className="h-7 w-7" />}>
              {t("home.verifyNow")}
            </LinkButton>
          )}
        </div>

        <div className="relative mt-10 grid gap-4 sm:grid-cols-3">
          <InfoTile icon={<CalendarClock className="h-6 w-6" />} label={t("home.nextCall")}>
            {me.next_call_window ? formatDateTime(me.next_call_window, lang) : t("home.noCallScheduled")}
          </InfoTile>
          <InfoTile icon={<Landmark className="h-6 w-6" />} label={t("home.ppo")}>
            <span className="font-mono">{me.pensioner.ppo_number}</span>
          </InfoTile>
          <InfoTile icon={<Building2 className="h-6 w-6" />} label={t("home.bank")}>
            {me.pensioner.bank_name} ••{me.pensioner.bank_account_last4}
          </InfoTile>
        </div>
      </motion.section>

      {error && (
        <p role="alert" className="mt-6 rounded-2xl bg-red-50 px-5 py-4 text-lg text-red-700">
          {error}
        </p>
      )}

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.25fr_1fr]">
        {/* ------------ Left column ------------ */}
        <div className="space-y-8">
          <section aria-labelledby="latest-cert">
            <div className="mb-4 flex items-end justify-between gap-4">
              <h2 id="latest-cert" className="text-2xl font-bold">
                {t("home.latestCert")}
              </h2>
              <Link href="/certificates" className="flex items-center gap-1 rounded-xl px-2 py-1 text-lg font-semibold text-marigold-700 hover:underline">
                {t("home.viewAll")}
                <ArrowRight className="h-5 w-5" aria-hidden />
              </Link>
            </div>
            {me.latest_certificate ? (
              <CertificateCard cert={me.latest_certificate} />
            ) : (
              <Card className="flex flex-col items-center gap-5 p-10 text-center">
                <div className="grid h-20 w-20 place-items-center rounded-full bg-marigold-50 text-marigold-600">
                  <BadgeCheck className="h-10 w-10" aria-hidden />
                </div>
                <p className="text-xl text-ink-soft">{t("home.noCert")}</p>
                {canVerify && (
                  <LinkButton href="/call" icon={<PhoneCall className="h-6 w-6" />}>
                    {t("home.verifyNow")}
                  </LinkButton>
                )}
              </Card>
            )}
          </section>

          <Card className="p-7">
            <h2 className="text-2xl font-bold">{t("home.requestCall")}</h2>
            <p className="mt-2 text-lg text-ink-soft">{t("faq.a5")}</p>
            {callRequested ? (
              <p className="mt-5 flex items-center gap-3 rounded-2xl bg-leaf-50 px-5 py-4 text-lg font-semibold text-leaf-700">
                <Check className="h-6 w-6" aria-hidden />
                {callingNow ? t("home.callingNow") : t("home.callRequested", { time: formatDateTime(callRequested, lang) })}
              </p>
            ) : (
              <Button
                variant="secondary"
                className="mt-5"
                loading={callBusy}
                onClick={requestCall}
                icon={<PhoneForwarded className="h-6 w-6" />}
              >
                {t("home.requestCall")}
              </Button>
            )}
          </Card>
        </div>

        {/* ------------ Right column ------------ */}
        <div className="space-y-8">
          <Card className="p-7">
            <h2 className="text-2xl font-bold">{t("home.history")}</h2>
            <div className="mt-3">
              <SessionTimeline sessions={me.recent_sessions.slice(0, 6)} emptyLabel={t("home.noHistory")} />
            </div>
          </Card>

          <Card className="p-7">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">{t("home.language")}</h2>
              {langSaved && (
                <span className="flex items-center gap-1 text-base font-semibold text-leaf-700">
                  <Check className="h-5 w-5" aria-hidden /> {t("home.languageSaved")}
                </span>
              )}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3" role="radiogroup" aria-label={t("home.language")}>
              {LANGUAGES.map((l) => {
                const active = (me.pensioner.language ?? lang) === l.code;
                return (
                  <button
                    key={l.code}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => void changeLanguage(l.code)}
                    className={cn(
                      "min-h-[64px] rounded-2xl border-2 px-4 text-xl font-bold transition",
                      active
                        ? "border-marigold-500 bg-marigold-50 text-marigold-800"
                        : "border-stone-200 bg-white text-ink-soft hover:border-marigold-300",
                    )}
                  >
                    {l.native}
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </Container>
  );
}

function InfoTile({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="glass flex items-center gap-4 rounded-3xl p-5">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-marigold-700 shadow-soft">{icon}</span>
      <div className="min-w-0">
        <p className="text-base text-ink-mute">{label}</p>
        <p className="truncate text-lg font-bold">{children}</p>
      </div>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <Container className="py-14" aria-busy>
      <Skeleton className="h-6 w-40" />
      <Skeleton className="mt-3 h-12 w-80" />
      <Skeleton className="mt-8 h-80 w-full rounded-[2.5rem]" />
      <div className="mt-10 grid gap-8 lg:grid-cols-[1.25fr_1fr]">
        <Skeleton className="h-80 rounded-3xl" />
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    </Container>
  );
}
