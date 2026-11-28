"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { AppShell } from "@/components/shell";
import { Emblem } from "@/components/emblem";

export default function ConsoleLayout({ children }: { children: ReactNode }) {
  const { officer, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (ready && !officer) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [ready, officer, router, pathname]);

  if (!ready || !officer) {
    return (
      <div className="relative z-10 grid min-h-screen place-items-center">
        <div className="flex flex-col items-center gap-4">
          <Emblem size={56} className="animate-float" />
          <p className="label">Securing session…</p>
        </div>
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}
