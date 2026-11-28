"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, BadgeCheck, CalendarCheck2, Fingerprint, Landmark, ShieldAlert, UserRound } from "lucide-react";
import type { PublicCertificateCheck } from "@pzh/api-client";
import { api } from "@/lib/api";
import { useLang } from "@/lib/providers";
import type { TKey } from "@/lib/i18n";
import { cn, errorMessage, formatDate } from "@/lib/utils";
import { Card, Container, LinkButton, Spinner } from "@/components/ui";

export default function VerifyPage() {
  return (
    <Suspense fallback={<Spinner className="min-h-[60vh]" />}>
      <VerifyInner />
    </Suspense>
  );
}

function VerifyInner() {
  const { t, lang } = useLang();
  const params = useParams<{ number: string }>();
  const search = useSearchParams();
  const number = decodeURIComponent(params?.number ?? "");
  const sig = search.get("sig") ?? undefined;

  const [result, setResult] = useState<PublicCertificateCheck | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setResult(null);
    setError(null);
    api.publicApi
      .verifyCertificate(number, sig)
      .then((r) => alive && setResult(r))
      .catch((e) => alive && setError(errorMessage(e)));
    return () => {
      alive = false;
    };
  }, [number, sig]);

  const valid = !!result?.valid;

  return (
    <Container className="max-w-3xl py-12 sm:py-16">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-marigold-700">{t("verify.title")}</p>
      <p className="mt-2 break-all font-mono text-2xl font-bold sm:text-3xl">{number}</p>

      <div className="mt-8">
        {!result && !error ? (
          <Card className="p-12">
            <Spinner label={t("verify.checking")} />
          </Card>
        ) : (
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <Card className={cn("overflow-hidden", valid ? "ring-2 ring-leaf-500/30" : "ring-2 ring-red-500/25")}>
              <div
                className={cn(
                  "flex flex-col items-center gap-5 px-8 py-12 text-center",
                  valid ? "bg-gradient-to-b from-leaf-50 to-white" : "bg-gradient-to-b from-red-50 to-white",
                )}
              >
                <Seal valid={valid} />
                <h1 className={cn("text-4xl font-extrabold tracking-tight", valid ? "text-leaf-700" : "text-red-700")}>
                  {valid ? t("verify.valid") : t("verify.invalid")}
                </h1>
                <p className="max-w-xl text-xl text-ink-soft">{valid ? t("verify.validD") : t("verify.invalidD")}</p>
                {!valid && (result?.reason || error) && (
                  <p className="rounded-2xl bg-white px-4 py-2 text-base text-ink-mute ring-1 ring-red-100">
                    {result?.reason ?? error}
                  </p>
                )}
              </div>

              {result && (result.name_masked || result.issued_at) && (
                <dl className="grid gap-px bg-marigold-100/60 sm:grid-cols-2">
                  <Row icon={<UserRound className="h-6 w-6" />} label={t("verify.name")} value={result.name_masked} />
                  <Row icon={<Landmark className="h-6 w-6" />} label={t("verify.ppo")} value={result.ppo_masked} mono />
                  <Row
                    icon={<CalendarCheck2 className="h-6 w-6" />}
                    label={t("cert.issued")}
                    value={result.issued_at ? formatDate(result.issued_at, lang) : null}
                  />
                  <Row
                    icon={<CalendarCheck2 className="h-6 w-6" />}
                    label={t("cert.validUntil")}
                    value={result.valid_until ? formatDate(result.valid_until, lang) : null}
                  />
                  <Row icon={<BadgeCheck className="h-6 w-6" />} label={t("verify.issuer")} value={result.issuer} />
                  <Row
                    icon={<Fingerprint className="h-6 w-6" />}
                    label={t("verify.signature")}
                    value={
                      result.signature_valid === undefined
                        ? t("verify.sigUnknown")
                        : result.signature_valid
                          ? t("verify.sigValid")
                          : t("verify.sigInvalid")
                    }
                    tone={result.signature_valid === false ? "bad" : result.signature_valid ? "good" : undefined}
                  />
                  {result.status && (
                    <Row
                      icon={<ShieldAlert className="h-6 w-6" />}
                      label={t("verify.status")}
                      value={t(`cert.status.${result.status}` as TKey)}
                      tone={result.status === "valid" ? "good" : "bad"}
                    />
                  )}
                </dl>
              )}
            </Card>
          </motion.div>
        )}
      </div>

      <div className="mt-8">
        <LinkButton href="/#verify-box" variant="secondary" icon={<ArrowLeft className="h-5 w-5" />}>
          {t("verify.another")}
        </LinkButton>
      </div>
    </Container>
  );
}

function Row({
  icon,
  label,
  value,
  mono,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string | null;
  mono?: boolean;
  tone?: "good" | "bad";
}) {
  return (
    <div className="flex items-center gap-4 bg-white px-7 py-5">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-marigold-50 text-marigold-700">{icon}</span>
      <div className="min-w-0">
        <dt className="text-base text-ink-mute">{label}</dt>
        <dd
          className={cn(
            "truncate text-lg font-bold",
            mono && "font-mono",
            tone === "good" && "text-leaf-700",
            tone === "bad" && "text-red-700",
          )}
        >
          {value || "—"}
        </dd>
      </div>
    </div>
  );
}

function Seal({ valid }: { valid: boolean }) {
  return (
    <motion.div
      initial={{ scale: 0.5, rotate: -20, opacity: 0 }}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      transition={{ type: "spring", stiffness: 180, damping: 13 }}
      className="relative h-36 w-36"
      aria-hidden
    >
      <svg viewBox="0 0 120 120" className="h-full w-full">
        <defs>
          <linearGradient id="seal-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={valid ? "#34D399" : "#F87171"} />
            <stop offset="100%" stopColor={valid ? "#047857" : "#B91C1C"} />
          </linearGradient>
        </defs>
        {/* scalloped rosette */}
        <path
          d={Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * Math.PI * 2;
            const r = i % 2 === 0 ? 58 : 52;
            return `${i === 0 ? "M" : "L"}${60 + r * Math.cos(a)} ${60 + r * Math.sin(a)}`;
          }).join(" ") + " Z"}
          fill="url(#seal-g)"
        />
        <circle cx="60" cy="60" r="42" fill="none" stroke="white" strokeOpacity="0.6" strokeWidth="2" strokeDasharray="3 4" />
        {valid ? (
          <path d="M40 61 L54 75 L82 46" fill="none" stroke="white" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M45 45 L75 75 M75 45 L45 75" fill="none" stroke="white" strokeWidth="9" strokeLinecap="round" />
        )}
      </svg>
    </motion.div>
  );
}
