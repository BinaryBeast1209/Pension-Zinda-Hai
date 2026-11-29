"use client";

import { QRCodeSVG } from "qrcode.react";
import { Download, ExternalLink, Landmark, ShieldCheck } from "lucide-react";
import { PORTALS } from "@pzh/api-client";
import type { Certificate } from "@pzh/api-client";
import { api } from "@/lib/api";
import { useLang } from "@/lib/providers";
import type { TKey } from "@/lib/i18n";
import { cn, formatDate } from "@/lib/utils";
import { Badge, LinkButton } from "./ui";

export function CertificateCard({ cert, compact }: { cert: Certificate; compact?: boolean }) {
  const { t, lang } = useLang();
  const tone = cert.status === "valid" ? "green" : cert.status === "revoked" ? "red" : "stone";
  const verifyHref = `/verify/${encodeURIComponent(cert.certificate_number)}`;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-3xl border border-marigold-100 bg-gradient-to-br from-white via-ivory to-marigold-50 shadow-card",
        compact ? "p-6" : "p-7 sm:p-8",
      )}
    >
      {/* guilloche-style decoration */}
      <svg className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 opacity-[0.12]" viewBox="0 0 200 200" aria-hidden>
        {Array.from({ length: 12 }, (_, i) => (
          <circle key={i} cx="100" cy="100" r={20 + i * 7} fill="none" stroke="#1B4F8C" strokeWidth="1" />
        ))}
      </svg>

      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={tone}>
              <ShieldCheck className="h-4 w-4" aria-hidden />
              {t(`cert.status.${cert.status}` as TKey)}
            </Badge>
            <Badge tone="amber">{cert.cycle}</Badge>
          </div>
          <p className="mt-4 text-sm font-semibold uppercase tracking-wider text-ink-mute">{t("cert.number")}</p>
          <p className="mt-1 break-all font-mono text-2xl font-bold tracking-tight sm:text-[1.7rem]">{cert.certificate_number}</p>

          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4">
            <div>
              <dt className="text-base text-ink-mute">{t("cert.issued")}</dt>
              <dd className="text-lg font-semibold">{formatDate(cert.issued_at, lang)}</dd>
            </div>
            <div>
              <dt className="text-base text-ink-mute">{t("cert.validUntil")}</dt>
              <dd className="text-lg font-semibold">{formatDate(cert.valid_until, lang)}</dd>
            </div>
            {!compact && (
              <>
                <div>
                  <dt className="text-base text-ink-mute">{t("home.ppo")}</dt>
                  <dd className="font-mono text-lg font-semibold">{cert.ppo_number}</dd>
                </div>
                <div>
                  <dt className="text-base text-ink-mute">{t("cert.method")}</dt>
                  <dd className="text-lg font-semibold">{t(`cert.method.${cert.method}` as TKey)}</dd>
                </div>
              </>
            )}
          </dl>
        </div>

        <a
          href={verifyHref}
          className="group flex shrink-0 flex-col items-center gap-2 self-center rounded-3xl bg-white p-4 shadow-soft ring-1 ring-marigold-100 transition hover:ring-marigold-300 sm:self-start"
          aria-label={t("cert.scan")}
        >
          <QRCodeSVG value={cert.verify_url} size={compact ? 112 : 136} level="M" fgColor="#1C1917" bgColor="#FFFFFF" />
          <span className="text-sm font-medium text-ink-mute group-hover:text-ink">{t("cert.scan")}</span>
        </a>
      </div>

      <div className="relative mt-6 flex flex-col gap-3 sm:flex-row">
        <LinkButton href={api.fileUrl(cert.pdf_url)} external size="md" icon={<Download className="h-5 w-5" />}>
          {t("home.download")}
        </LinkButton>
        <LinkButton href={verifyHref} size="md" variant="secondary" icon={<ExternalLink className="h-5 w-5" />}>
          {t("verify.title")}
        </LinkButton>
        <a
          href={`${PORTALS.bank}/verify?c=${encodeURIComponent(cert.verify_url)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 self-center rounded-full px-3 py-2 text-base font-semibold text-leaf-700 underline-offset-4 transition hover:underline"
        >
          <Landmark className="h-5 w-5" aria-hidden />
          See what your bank sees
        </a>
      </div>
    </div>
  );
}
