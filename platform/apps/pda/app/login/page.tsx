"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, BadgeCheck, KeyRound, Lock, Mail, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { LogoMark } from "@/components/logo";
import { api, errorMessage, getToken, storeSession } from "@/lib/api";

const DEMO = { email: "bank@sbi.pzh.in", password: "Demo@1234" };

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [next, setNext] = useState("/dashboard");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const n = params.get("next");
    if (n && n.startsWith("/") && !n.startsWith("/login")) setNext(n);
    if (params.get("denied")) setError("This console is only for disbursing-agency officers.");
    else if (getToken()) router.replace(n && n.startsWith("/") ? n : "/dashboard");
    else if (params.get("demo") === "1") {
      // One-click demo sign-in from the public demo launcher.
      setEmail(DEMO.email);
      setPassword(DEMO.password);
      setLoading(true);
      api.auth
        .officerLogin(DEMO.email, DEMO.password)
        .then((res) => {
          storeSession(res.access_token, res.user);
          router.replace(n && n.startsWith("/") && !n.startsWith("/login") ? n : "/dashboard");
        })
        .catch((err) => setError(errorMessage(err)))
        .finally(() => setLoading(false));
    }
  }, [router]);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.auth.officerLogin(email.trim(), password);
      if (res.user.role !== "PDA_OFFICER") {
        setError("This account isn’t a disbursing-agency officer. Use the Government portal instead.");
        return;
      }
      storeSession(res.access_token, res.user);
      router.replace(next);
    } catch (err) {
      setError(errorMessage(err) === "Unauthorized" ? "Email or password is incorrect." : errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mesh-emerald relative min-h-screen overflow-hidden">
      <div className="grid-faint pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />

      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-12 px-6 py-12 lg:grid-cols-[1.05fr_1fr]">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="hidden lg:block"
        >
          <div className="flex items-center gap-3">
            <LogoMark className="h-10 w-10 rounded-xl" />
            <div>
              <p className="text-[15px] font-extrabold tracking-[-0.02em] text-ink">Pension Zinda Hai</p>
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Disbursing Agency Console</p>
            </div>
          </div>
          <h1 className="mt-10 max-w-lg text-[44px] font-extrabold leading-[1.05] tracking-[-0.035em] text-ink">
            Release every pension
            <span className="block bg-gradient-to-r from-brand-700 via-brand-600 to-brand-teal bg-clip-text text-transparent">
              with proof you can trust.
            </span>
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-ink-soft">
            Check signed life certificates in seconds, see who needs attention before the run, and keep a clean audit trail
            for every hold and release.
          </p>
          <div className="mt-10 grid max-w-lg grid-cols-3 gap-3">
            {[
              { icon: <BadgeCheck className="h-4 w-4" />, t: "Ed25519 signed", d: "Tamper-proof certificates" },
              { icon: <Wallet className="h-4 w-4" />, t: "Monthly runs", d: "Eligible list in one click" },
              { icon: <ShieldCheck className="h-4 w-4" />, t: "Human holds", d: "Never auto-stopped" },
            ].map((f) => (
              <div key={f.t} className="rounded-xl border border-white/70 bg-white/60 p-3.5 shadow-card backdrop-blur">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                  {f.icon}
                </div>
                <p className="mt-3 text-[13px] font-bold text-ink">{f.t}</p>
                <p className="text-[12px] text-ink-muted">{f.d}</p>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 28, delay: 0.05 }}
          className="mx-auto w-full max-w-[440px]"
        >
          <div className="rounded-[22px] border border-white/80 bg-white/85 p-8 shadow-pop backdrop-blur-xl sm:p-9">
            <div className="mb-7 flex items-center gap-3 lg:hidden">
              <LogoMark className="h-9 w-9" />
              <p className="text-[15px] font-extrabold tracking-[-0.02em]">Pension Zinda Hai</p>
            </div>
            <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-[11.5px] font-bold uppercase tracking-[0.1em] text-brand-700">
              <Lock className="h-3 w-3" /> Secure sign-in
            </div>
            <h2 className="mt-3 text-[26px] font-extrabold tracking-[-0.03em] text-ink">Welcome back</h2>
            <p className="mt-1 text-[14px] text-ink-muted">Sign in with your bank pension-cell account.</p>

            <form onSubmit={submit} className="mt-7 space-y-4">
              <div>
                <Label htmlFor="email">Work email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  inputSize="lg"
                  icon={<Mail className="h-4 w-4" />}
                  placeholder="you@bank.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  inputSize="lg"
                  icon={<KeyRound className="h-4 w-4" />}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              {error && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-lg bg-rose-50 px-3 py-2 text-[13px] font-medium text-rose-700 ring-1 ring-inset ring-rose-200"
                >
                  {error}
                </motion.p>
              )}

              <Button type="submit" size="lg" className="w-full" loading={loading} rightIcon={<ArrowRight className="h-4 w-4" />}>
                Sign in
              </Button>
            </form>

            <button
              type="button"
              onClick={() => {
                setEmail(DEMO.email);
                setPassword(DEMO.password);
              }}
              className="group mt-6 flex w-full items-center gap-3 rounded-xl border border-dashed border-brand-200 bg-brand-50/50 p-3 text-left transition hover:border-brand-300 hover:bg-brand-50"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-brand-700 ring-1 ring-brand-100">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-bold uppercase tracking-[0.08em] text-brand-700">Demo account</span>
                <span className="block truncate font-mono text-[12.5px] text-ink-soft">
                  {DEMO.email} · {DEMO.password}
                </span>
              </span>
              <span className="text-[12px] font-semibold text-brand-700 opacity-0 transition group-hover:opacity-100">Fill</span>
            </button>
          </div>
          <p className="mt-5 text-center text-[12px] text-ink-muted">
            Authorised bank personnel only. Activity is recorded in an audit log.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
