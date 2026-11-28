"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
import { useT } from "@/lib/providers";
import { Button, Container } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <Container className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <h1 className="text-4xl font-extrabold">{t("common.error")}</h1>
      <p className="mt-3 text-lg text-ink-mute">{error.message}</p>
      <Button className="mt-8" onClick={reset} icon={<RotateCcw className="h-5 w-5" />}>
        {t("common.retry")}
      </Button>
    </Container>
  );
}
