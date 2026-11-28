"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle, FileBadge2, PhoneCall } from "lucide-react";
import type { Certificate } from "@pzh/api-client";
import { api } from "@/lib/api";
import { useT } from "@/lib/providers";
import { errorMessage } from "@/lib/utils";
import { AuthGuard } from "@/components/AuthGuard";
import { CertificateCard } from "@/components/CertificateCard";
import { Button, Card, Container, LinkButton, SectionHeading, Skeleton } from "@/components/ui";

export default function CertificatesPage() {
  return (
    <AuthGuard>
      <CertificatesInner />
    </AuthGuard>
  );
}

function CertificatesInner() {
  const t = useT();
  const [certs, setCerts] = useState<Certificate[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    api.me
      .certificates()
      .then((c) => setCerts([...c].sort((a, b) => b.issued_at.localeCompare(a.issued_at))))
      .catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(load, [load]);

  return (
    <Container className="py-12 sm:py-16">
      <SectionHeading title={t("certs.title")} subtitle={t("certs.subtitle")} />

      <div className="mt-10">
        {error ? (
          <Card className="flex flex-col items-center gap-4 p-10 text-center">
            <AlertCircle className="h-12 w-12 text-marigold-600" aria-hidden />
            <p className="text-xl font-semibold">{t("common.error")}</p>
            <p className="text-ink-mute">{error}</p>
            <Button onClick={load}>{t("common.retry")}</Button>
          </Card>
        ) : !certs ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-80 rounded-3xl" />
            <Skeleton className="h-80 rounded-3xl" />
          </div>
        ) : certs.length === 0 ? (
          <Card className="flex flex-col items-center gap-6 p-12 text-center">
            <div className="grid h-24 w-24 place-items-center rounded-full bg-marigold-50 text-marigold-600">
              <FileBadge2 className="h-12 w-12" aria-hidden />
            </div>
            <p className="max-w-lg text-xl text-ink-soft">{t("certs.empty")}</p>
            <LinkButton href="/call" icon={<PhoneCall className="h-6 w-6" />}>
              {t("home.verifyNow")}
            </LinkButton>
          </Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {certs.map((c, i) => (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, duration: 0.45 }}
              >
                <CertificateCard cert={c} />
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </Container>
  );
}
