"use client";

import { Home } from "lucide-react";
import { useT } from "@/lib/providers";
import { Container, LinkButton } from "@/components/ui";
import { VoiceOrb } from "@/components/VoiceOrb";

export default function NotFound() {
  const t = useT();
  return (
    <Container className="flex min-h-[70vh] flex-col items-center justify-center py-16 text-center">
      <VoiceOrb size={220} state="processing" />
      <p className="mt-6 font-mono text-lg font-bold text-marigold-700">404</p>
      <h1 className="mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">{t("nf.title")}</h1>
      <p className="mt-3 text-xl text-ink-soft">{t("nf.d")}</p>
      <LinkButton href="/" size="xl" className="mt-10" icon={<Home className="h-6 w-6" />}>
        {t("nf.home")}
      </LinkButton>
    </Container>
  );
}
