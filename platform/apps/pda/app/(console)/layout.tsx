"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Officer } from "@pzh/api-client";
import { TopNav } from "@/components/top-nav";
import { LogoMark } from "@/components/logo";
import { SessionContext } from "@/lib/session";
import { api, clearSession, getStoredUser, getToken, storeSession } from "@/lib/api";

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<Officer | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    const cached = getStoredUser();
    if (cached) setUser(cached);
    // Refresh the profile in the background; 401 is handled by the api client.
    api.auth
      .me()
      .then((me) => {
        if (me.role !== "PDA_OFFICER") {
          clearSession();
          router.replace("/login?denied=1");
          return;
        }
        storeSession(token, me);
        setUser(me);
      })
      .catch(() => {
        if (!cached) router.replace("/login");
      });
  }, [router]);

  const signOut = useCallback(() => {
    clearSession();
    router.replace("/login");
  }, [router]);

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <LogoMark className="h-11 w-11 animate-pulse rounded-2xl" />
          <p className="text-[13px] font-medium text-ink-muted">Opening secure console…</p>
        </div>
      </div>
    );
  }

  return (
    <SessionContext.Provider value={{ user, signOut }}>
      <div className="min-h-screen">
        <TopNav />
        <main className="mx-auto max-w-[1280px] px-4 pb-20 pt-8 sm:px-6">{children}</main>
        <footer className="mx-auto max-w-[1280px] px-4 pb-10 text-[12px] text-ink-faint sm:px-6">
          Every life-status decision is logged to a tamper-evident audit trail. Disbursement holds are human decisions.
        </footer>
      </div>
    </SessionContext.Provider>
  );
}
