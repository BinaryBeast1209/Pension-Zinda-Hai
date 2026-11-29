"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle, Download, FileBadge2, PhoneCall } from "lucide-react";
import type { Certificate, Pensioner } from "@pzh/api-client";
import { api } from "@/lib/api";
import { useLang } from "@/lib/providers";
import { cn, errorMessage, formatDate } from "@/lib/utils";
import { AuthGuard } from "@/components/AuthGuard";
import { CertificateDocument } from "@/components/CertificateDocument";
import { Button, Card, Container, LinkButton, SectionHeading, Skeleton } from "@/components/ui";

export default function CertificatesPage() {
  return (
    <AuthGuard>
      <CertificatesInner />
    </AuthGuard>
  );
}

function CertificatesInner() {
  const { t, lang } = useLang();
  const [certs, setCerts] = useState<Certificate[] | null>(null);
  const [pensioner, setPensioner] = useState<Pensioner | null>(null);
  const [active, setActive] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    Promise.all([api.me.certificates(), api.me.overview().catch(() => null)])
      .then(([c, me]) => {
        setCerts([...c].sort((a, b) => b.issued_at.localeCompare(a.issued_at)));
        setPensioner(me?.pensioner ?? null);
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(load, [load]);

  return (
    <Container className="max-w-5xl py-12 sm:py-14">
      <div className="print:hidden">
        <SectionHeading title={t("certs.title")} subtitle={t("certs.subtitle")} />
      </div>

      <div className="mt-8">
        {error ? (
          <Card className="flex flex-col items-center gap-4 p-10 text-center">
            <AlertCircle className="h-12 w-12 text-red-600" aria-hidden />
            <p className="text-xl font-semibold">{t("common.error")}</p>
            <p className="text-ink-mute">{error}</p>
            <Button onClick={load}>{t("common.retry")}</Button>
          </Card>
        ) : !certs ? (
          <Skeleton className="h-[900px] rounded-xl" />
        ) : certs.length === 0 ? (
          <Card className="flex flex-col items-center gap-6 p-12 text-center">
            <div className="grid h-24 w-24 place-items-center rounded-full bg-navy-50 text-navy-600">
              <FileBadge2 className="h-12 w-12" aria-hidden />
            </div>
            <p className="max-w-lg text-xl text-ink-soft">{t("certs.empty")}</p>
            <LinkButton href="/call" icon={<PhoneCall className="h-6 w-6" />}>
              {t("home.verifyNow")}
            </LinkButton>
          </Card>
        ) : (
          <>
            {certs.length > 1 && (
              <div className="mb-6 flex flex-wrap gap-2 print:hidden" role="tablist">
                {certs.map((c, i) => (
                  <button
                    key={c.id}
                    role="tab"
                    aria-selected={i === active}
                    onClick={() => setActive(i)}
                    className={cn(
                      "rounded-lg border px-4 py-2 text-left transition",
                      i === active ? "border-navy-600 bg-navy-700 text-white" : "border-line bg-white text-ink-soft hover:border-navy-300",
                    )}
                  >
                    <span className="block font-bold">{c.cycle}</span>
                    <span className="block font-mono text-xs opacity-80">{c.certificate_number}</span>
                  </button>
                ))}
              </div>
            )}
            <motion.div key={certs[active].id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
              <CertificateDocument cert={certs[active]} pensioner={pensioner} />
            </motion.div>
            {certs.length > 1 && (
              <ul className="mt-10 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white print:hidden">
                {certs.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div>
                      <p className="font-mono font-bold">{c.certificate_number}</p>
                      <p className="text-sm text-ink-mute">
                        {c.cycle} · {formatDate(c.issued_at, lang)} · {c.status}
                      </p>
                    </div>
                    <a href={api.fileUrl(c.pdf_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-semibold text-navy-700 hover:underline">
                      <Download className="h-4 w-4" aria-hidden /> PDF
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </Container>
  );
}
