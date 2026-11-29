"use client";

import { Suspense, useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, KeyRound, Lightbulb, MessageSquareText, Smartphone } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth, useLang } from "@/lib/providers";
import { errorMessage, maskPhone, toE164 } from "@/lib/utils";
import { Button, Card, Container, Spinner } from "@/components/ui";
import { VoiceOrb } from "@/components/VoiceOrb";

const DEMO_PHONE = "+919876543210";
/** ?demo=1 → Lakshmi Ammal (not yet verified) · ?demo=2 → Suresh Patil (verified, has a certificate). */
const DEMO_PHONES: Record<string, string> = { "1": DEMO_PHONE, "2": "+919876543211" };

export default function LoginPage() {
  return (
    <Suspense fallback={<Spinner className="min-h-[60vh]" />}>
      <LoginInner />
    </Suspense>
  );
}

function LoginInner() {
  const { t, setLang } = useLang();
  const { signIn, token, ready } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/home";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/home";

  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [e164, setE164] = useState<string | null>(null);
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    // A ?demo= link signs in again as that demo pensioner, even if someone is already signed in.
    if (ready && token && !DEMO_PHONES[params.get("demo") ?? ""]) router.replace(safeNext);
  }, [ready, token, router, safeNext, params]);

  const sendCode = async (e?: FormEvent) => {
    e?.preventDefault();
    setError(null);
    const n = toE164(phone);
    if (!n) {
      setError(t("login.errorPhone"));
      return;
    }
    setBusy(true);
    try {
      const r = await api.auth.pensionerOtp(n);
      setE164(n);
      setDevCode(r.dev_code ?? null);
      setDigits(Array(6).fill(""));
      setStep("code");
      setTimeout(() => boxes.current[0]?.focus(), 250);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (code: string) => {
    if (!e164 || code.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.auth.pensionerVerify(e164, code);
      signIn(r.access_token, r.user);
      if (r.user.language) setLang(r.user.language);
      router.replace(safeNext);
    } catch {
      setError(t("login.errorCode"));
      setDigits(Array(6).fill(""));
      boxes.current[0]?.focus();
    } finally {
      setBusy(false);
    }
  };

  // One-click demo sign-in from the public demo launcher: /login?demo=1 or ?demo=2.
  // Always signs in fresh (so switching demo pensioners works) and keeps the site in the visitor's language.
  useEffect(() => {
    const n = DEMO_PHONES[params.get("demo") ?? ""];
    if (!ready || !n) return;
    setPhone(n.slice(3));
    setBusy(true);
    api.auth
      .pensionerOtp(n)
      .then(async (r) => {
        setE164(n);
        if (!r.dev_code) {
          setStep("code");
          return;
        }
        const v = await api.auth.pensionerVerify(n, r.dev_code);
        signIn(v.access_token, v.user);
        router.replace(safeNext);
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setBusy(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const setDigit = (i: number, v: string) => {
    const all = v.replace(/\D/g, "");
    if (all.length >= 6) {
      // SMS autofill delivered the whole code into one box.
      const code = all.slice(0, 6);
      setDigits(code.split(""));
      void verify(code);
      return;
    }
    const d = all.slice(-1);
    const nextDigits = [...digits];
    nextDigits[i] = d;
    setDigits(nextDigits);
    if (d && i < 5) boxes.current[i + 1]?.focus();
    const code = nextDigits.join("");
    if (code.length === 6 && nextDigits.every(Boolean)) void verify(code);
  };

  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) boxes.current[i - 1]?.focus();
    if (e.key === "ArrowLeft" && i > 0) boxes.current[i - 1]?.focus();
    if (e.key === "ArrowRight" && i < 5) boxes.current[i + 1]?.focus();
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!text) return;
    e.preventDefault();
    const arr = Array(6)
      .fill("")
      .map((_, i) => text[i] ?? "");
    setDigits(arr);
    boxes.current[Math.min(text.length, 5)]?.focus();
    if (text.length === 6) void verify(text);
  };

  return (
    <Container className="grid min-h-[calc(100vh-5rem)] items-center gap-12 py-12 lg:grid-cols-2">
      <div className="hidden justify-center lg:flex">
        <VoiceOrb size={400} state="speaking" />
      </div>

      <Card className="mx-auto w-full max-w-xl p-8 sm:p-10">
        <AnimatePresence mode="wait">
          {step === "phone" ? (
            <motion.form
              key="phone"
              onSubmit={sendCode}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
            >
              <div className="grid h-16 w-16 place-items-center rounded-3xl bg-saffron text-white shadow-glow">
                <Smartphone className="h-8 w-8" aria-hidden />
              </div>
              <h1 className="mt-6 text-4xl font-extrabold tracking-tight">{t("login.title")}</h1>
              <p className="mt-3 text-xl text-ink-soft">{t("login.subtitle")}</p>

              <label htmlFor="phone" className="mt-8 block text-lg font-semibold">
                {t("login.phoneLabel")}
              </label>
              <div className="mt-3 flex min-h-[72px] items-center overflow-hidden rounded-3xl border-2 border-marigold-200 bg-white transition focus-within:border-marigold-500">
                <span className="flex h-full items-center border-r-2 border-marigold-100 px-5 text-2xl font-bold text-ink-soft">
                  +91
                </span>
                <input
                  id="phone"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[^\d\s]/g, "").slice(0, 12))}
                  placeholder="98765 43210"
                  className="h-[68px] w-full bg-transparent px-5 text-2xl font-semibold tracking-wider outline-none placeholder:text-ink-mute/50"
                  aria-invalid={!!error}
                  aria-describedby={error ? "login-error" : undefined}
                />
              </div>

              {error && (
                <p id="login-error" role="alert" className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-lg font-medium text-red-700">
                  {error}
                </p>
              )}

              <Button type="submit" size="xl" loading={busy} className="mt-8 w-full">
                {t("login.sendCode")}
                <ArrowRight className="h-6 w-6" aria-hidden />
              </Button>

              <button
                type="button"
                onClick={() => setPhone(DEMO_PHONE.slice(3))}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base text-ink-mute transition hover:bg-marigold-50"
              >
                <Lightbulb className="h-5 w-5 text-marigold-600" aria-hidden />
                {t("login.demoPhone", { phone: "+91 98765 43210" })}
              </button>
            </motion.form>
          ) : (
            <motion.div
              key="code"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
            >
              <button
                type="button"
                onClick={() => {
                  setStep("phone");
                  setError(null);
                }}
                className="-ml-2 flex min-h-[52px] items-center gap-2 rounded-2xl px-3 text-lg font-semibold text-ink-soft hover:bg-marigold-50"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden />
                {t("login.change")}
              </button>
              <div className="mt-4 grid h-16 w-16 place-items-center rounded-3xl bg-ink text-white">
                <KeyRound className="h-8 w-8" aria-hidden />
              </div>
              <h1 className="mt-6 text-4xl font-extrabold tracking-tight">{t("login.codeTitle")}</h1>
              <p className="mt-3 flex items-center gap-2 text-xl text-ink-soft">
                <MessageSquareText className="h-5 w-5" aria-hidden />
                {t("login.codeSent", { phone: maskPhone(e164 ?? "") })}
              </p>

              <div className="mt-8 grid grid-cols-6 gap-2 sm:gap-3" role="group" aria-label={t("login.codeTitle")}>
                {digits.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      boxes.current[i] = el;
                    }}
                    value={d}
                    inputMode="numeric"
                    autoComplete={i === 0 ? "one-time-code" : "off"}
                    maxLength={i === 0 ? 6 : 1}
                    aria-label={`Digit ${i + 1}`}
                    onChange={(e) => setDigit(i, e.target.value)}
                    onKeyDown={(e) => onKey(i, e)}
                    onPaste={onPaste}
                    className="aspect-[4/5] w-full rounded-2xl border-2 border-marigold-200 bg-white text-center text-4xl font-extrabold outline-none transition focus:border-marigold-500 focus:shadow-glow"
                  />
                ))}
              </div>

              {devCode && (
                <button
                  type="button"
                  onClick={() => {
                    setDigits(devCode.split("").slice(0, 6));
                    void verify(devCode);
                  }}
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-marigold-50 px-4 py-2 text-base font-medium text-marigold-800 ring-1 ring-marigold-200"
                >
                  <Lightbulb className="h-4 w-4" aria-hidden />
                  {t("login.demoCode", { code: devCode })}
                </button>
              )}

              {error && (
                <p role="alert" className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-lg font-medium text-red-700">
                  {error}
                </p>
              )}

              <Button
                type="button"
                size="xl"
                loading={busy}
                disabled={digits.join("").length !== 6}
                onClick={() => void verify(digits.join(""))}
                className="mt-8 w-full"
              >
                {t("login.verify")}
              </Button>
              <button
                type="button"
                onClick={() => void sendCode()}
                disabled={busy}
                className="mt-4 w-full rounded-2xl px-4 py-3 text-lg font-semibold text-marigold-700 hover:bg-marigold-50"
              >
                {t("login.resend")}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </Container>
  );
}
