"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Phone } from "lucide-react";
import { useAuth, useT } from "@/lib/providers";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { LinkButton } from "./ui";

export function Header() {
  const t = useT();
  const { token, ready, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const authed = ready && !!token;

  const links = authed
    ? [
        { href: "/home", label: t("nav.home") },
        { href: "/certificates", label: t("nav.certificates") },
      ]
    : [];

  return (
    <header className="sticky top-0 z-40 border-b border-marigold-100/70 bg-ivory/75 backdrop-blur-xl">
      <div className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
        <Logo name={t("brand.name")} href={authed ? "/home" : "/"} />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "rounded-2xl px-4 py-3 text-base font-semibold transition",
                pathname === l.href ? "bg-marigold-100 text-marigold-800" : "text-ink-soft hover:bg-white",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          {authed ? (
            <>
              <LinkButton href="/call" size="md" className="hidden sm:inline-flex" icon={<Phone className="h-5 w-5" />}>
                {t("nav.call")}
              </LinkButton>
              <button
                type="button"
                onClick={() => {
                  signOut();
                  router.push("/");
                }}
                className="flex min-h-[52px] min-w-[52px] items-center justify-center rounded-2xl text-ink-soft transition hover:bg-white"
                aria-label={t("nav.logout")}
                title={t("nav.logout")}
              >
                <LogOut className="h-6 w-6" />
              </button>
            </>
          ) : (
            ready && (
              <LinkButton href="/login" size="md" variant="dark">
                {t("nav.login")}
              </LinkButton>
            )
          )}
        </div>
      </div>
      {authed && (
        <nav className="flex gap-2 overflow-x-auto px-5 pb-3 md:hidden" aria-label="Main mobile">
          {[...links, { href: "/call", label: t("nav.call") }].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "whitespace-nowrap rounded-2xl px-4 py-2.5 text-base font-semibold",
                pathname === l.href ? "bg-marigold-100 text-marigold-800" : "bg-white text-ink-soft",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
