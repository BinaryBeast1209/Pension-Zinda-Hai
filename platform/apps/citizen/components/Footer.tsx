"use client";

import { ShieldCheck } from "lucide-react";
import { useT } from "@/lib/providers";
import { Container } from "./ui";
import { LogoMark } from "./Logo";

export function Footer() {
  const t = useT();
  return (
    <footer className="relative z-10 mt-24 border-t border-marigold-100 bg-white/60">
      <Container className="flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <LogoMark className="h-9 w-9" />
          <div>
            <p className="font-bold">{t("brand.name")}</p>
            <p className="text-base text-ink-mute">{t("brand.tagline")}</p>
          </div>
        </div>
        <div className="text-base text-ink-mute sm:text-right">
          <p className="flex items-center gap-2 sm:justify-end">
            <ShieldCheck className="h-5 w-5 text-leaf-600" aria-hidden />
            {t("footer.rights")}
          </p>
          <p className="mt-1 text-sm">{t("footer.demo")}</p>
        </div>
      </Container>
    </footer>
  );
}
