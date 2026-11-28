"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth, useT } from "@/lib/providers";
import { Spinner } from "./ui";

export function AuthGuard({ children }: { children: ReactNode }) {
  const { ready, token } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const t = useT();

  useEffect(() => {
    if (ready && !token) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [ready, token, router, pathname]);

  if (!ready || !token) return <Spinner className="min-h-[60vh]" label={t("common.loading")} />;
  return <>{children}</>;
}
