"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, Fingerprint, KeyRound, Lock, Mail, ShieldCheck, Sparkles, Waves } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/api";
import { Emblem } from "@/components/emblem";
import { AmbientWave } from "@/components/waveform";
import { Button, Field, Input } from "@/components/ui";
import { cn } from "@/lib/utils";

const DEMO = [
  { email: "manager@pzh.gov.in", role: "L3 Manager", note: "Full access, officers & audit" },
  { email: "officer@pzh.gov.in", role: "L2 Officer", note: "Maker — decides review cases" },
  { email: "checker@pzh.gov.in", role: "L2 Officer", note: "Checker — confirms decisions" },
  { email: "operator@pzh.gov.in", role: "L1 Operator", note: "Registration & enrolment" },
];

function LoginInner() {
  const { login, officer, ready } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/dashboard";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (ready && officer) router.replace(next);
  }, [ready, officer, router, next]);

  // One-click demo sign-in from the public demo launcher: /login?demo=1
  useEffect(() => {
    if (!ready || officer || params.get("demo") !== "1") return;
    setEmail("officer@pzh.gov.in");
    setPassword("Demo@1234");
    setLoading(true);
    login("officer@pzh.gov.in", "Demo@1234")
      .then(() => router.replace(next))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace(next);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative z-10 grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      {/* Art side */}
      <div className="relative hidden overflow-hidden border-r border-slate-200 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(800px_500px_at_30%_30%,rgba(99,102,241,0.35),transparent_60%),radial-gradient(600px_400px_at_80%_80%,rgba(34,211,238,0.2),transparent_60%)]" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <div className="flex items-center gap-3">
            <Emblem size={44} />
            <div>
              <p className="font-display text-lg font-semibold text-slate-900">Pension Zinda Hai</p>
              <p className="text-[11px] uppercase tracking-[0.18em] text-slate-600">Pension Department · Pilot (Demonstration)</p>
            </div>
          </div>

          <div>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
              <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs text-indigo-800">
                <Sparkles className="h-3.5 w-3.5" /> Command Centre
              </span>
              <h1 className="mt-6 max-w-xl font-display text-5xl font-semibold leading-[1.05] tracking-tight text-slate-900">
                Every pensioner, verified by <span className="text-gradient">their own voice</span>.
              </h1>
              <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-slate-600">
                Enrol voiceprints, monitor live verification calls, resolve flagged cases with maker–checker control, and issue
                cryptographically signed life certificates — without a single bank queue.
              </p>
            </motion.div>

            <div className="relative mt-12 h-40">
              <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-slate-300 to-transparent" />
              <AmbientWave className="relative h-40 justify-center" bars={84} />
            </div>

            <div className="mt-10 grid max-w-xl grid-cols-3 gap-4">
              {[
                { icon: Waves, k: "≈ 90s", v: "average call" },
                { icon: Fingerprint, k: "4 factors", v: "fused decision" },
                { icon: ShieldCheck, k: "Ed25519", v: "signed certificates" },
              ].map((s) => (
                <div key={s.v} className="glass p-4">
                  <s.icon className="h-4 w-4 text-cyan-700" />
                  <p className="num mt-3 text-xl font-semibold text-slate-900">{s.k}</p>
                  <p className="text-xs text-slate-500">{s.v}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs text-slate-400">Authorised government personnel only. Access is monitored and recorded.</p>
        </div>
      </div>

      {/* Form side */}
      <div className="flex items-center justify-center px-6 py-12">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Emblem size={40} />
            <p className="font-display text-lg font-semibold text-slate-900">Pension Zinda Hai</p>
          </div>
          <h2 className="font-display text-3xl font-semibold tracking-tight text-slate-900">Sign in</h2>
          <p className="mt-2 text-sm text-slate-600">Use your departmental credentials to access the command centre.</p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            <Field label="Official email">
              <Input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@pzh.gov.in"
                leading={<Mail className="h-4 w-4" />}
              />
            </Field>
            <Field label="Password">
              <Input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                leading={<Lock className="h-4 w-4" />}
              />
            </Field>
            {error && (
              <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-800">
                {error}
              </motion.p>
            )}
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
              Continue <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-10">
            <div className="mb-3 flex items-center gap-2">
              <KeyRound className="h-3.5 w-3.5 text-indigo-700" />
              <p className="label">Demo accounts · password Demo@1234</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {DEMO.map((d) => {
                const selected = email === d.email;
                return (
                  <button
                    key={d.email}
                    type="button"
                    onClick={() => {
                      setEmail(d.email);
                      setPassword("Demo@1234");
                      setError(null);
                    }}
                    className={cn(
                      "rounded-xl border p-3 text-left transition",
                      selected ? "border-indigo-400/50 bg-indigo-500/10" : "border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-slate-50"
                    )}
                  >
                    <p className="text-[13px] font-medium text-slate-900">{d.role}</p>
                    <p className="truncate font-mono text-[11px] text-slate-600">{d.email}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{d.note}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}
