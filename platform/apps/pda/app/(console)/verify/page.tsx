"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BadgeCheck, History, KeyRound, QrCode, ScanLine, ShieldCheck, ShieldX, ShieldAlert, Trash2 } from "lucide-react";
import type { PublicCertificateCheck } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { parseLookup } from "@/lib/verify";
import { relative } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty";
import { useToast } from "@/components/ui/toast";
import { PageHeader } from "@/components/page-header";
import { QrScanner } from "@/components/qr-scanner";
import { VerifyResult, toneOf, type ResultTone } from "@/components/verify-result";

interface HistoryItem {
  id: string;
  input: string;
  via: "number" | "qr";
  result: PublicCertificateCheck;
  at: string;
}

const HISTORY_KEY = "pzh_pda_verify_history";

export default function VerifyPage() {
  const toast = useToast();
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PublicCertificateCheck | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(HISTORY_KEY);
      if (raw) setHistory(JSON.parse(raw) as HistoryItem[]);
    } catch {
      /* ignore */
    }
  }, []);

  const pushHistory = (item: HistoryItem) => {
    setHistory((h) => {
      const next = [item, ...h.filter((x) => x.result.certificate_number !== item.result.certificate_number)].slice(0, 8);
      try {
        window.sessionStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const run = useCallback(
    async (raw: string) => {
      const input = raw.trim();
      if (!input) return;
      const parsed = parseLookup(input);
      setLoading(true);
      setError(null);
      setResult(null);
      try {
        const res = await api.pda.verify(
          parsed.kind === "qr" ? { qr_payload: parsed.raw } : { certificate_number: parsed.certificateNumber ?? input },
        );
        setResult(res);
        pushHistory({
          id: `${Date.now()}`,
          input: parsed.certificateNumber ?? input,
          via: parsed.kind === "qr" ? "qr" : "number",
          result: res,
          at: new Date().toISOString(),
        });
      } catch (e) {
        setError(errorMessage(e));
        toast.error("Verification failed", errorMessage(e));
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [toast],
  );

  // Deep link: /verify?c=PZH-…
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("c");
    if (c) {
      setValue(c);
      run(c);
    } else {
      inputRef.current?.focus();
    }
  }, [run]);

  const onScan = useCallback(
    (payload: string) => {
      setScanOpen(false);
      const parsed = parseLookup(payload);
      setValue(parsed.certificateNumber ?? payload);
      run(payload);
    },
    [run],
  );

  const parsedPreview = value.trim() ? parseLookup(value) : null;

  return (
    <div>
      <PageHeader
        eyebrow="Certificate verification"
        title="Is this life certificate genuine?"
        description="Every certificate carries an Ed25519 signature from the issuing authority. Check it here before releasing payment at the counter."
      />

      <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-6">
          <div className="relative overflow-hidden rounded-[22px] border border-line bg-white shadow-card">
            <div className="mesh-emerald absolute inset-x-0 top-0 h-28 opacity-90" />
            <div className="relative p-6 sm:p-8">
              <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.12em] text-brand-700">
                <ScanLine className="h-4 w-4" /> Enter or scan
              </div>
              <form
                className="mt-4 flex flex-col gap-3 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(value);
                }}
              >
                <Input
                  ref={inputRef}
                  inputSize="xl"
                  className="flex-1"
                  icon={<BadgeCheck className="h-5 w-5" />}
                  placeholder="PZH-TN-2026-000123"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  spellCheck={false}
                  autoCapitalize="characters"
                  style={{ fontFamily: "var(--font-mono)", letterSpacing: "0.02em" }}
                />
                <Button type="submit" size="lg" className="h-16 rounded-2xl px-7 text-[15px]" loading={loading} rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Verify
                </Button>
              </form>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[12.5px] text-ink-muted">
                  {parsedPreview?.kind === "qr" ? (
                    <>
                      Detected QR link for{" "}
                      <span className="tnum font-mono font-semibold text-ink">{parsedPreview.certificateNumber ?? "unknown"}</span>
                      {parsedPreview.sig && <span className="ml-1 text-emerald-700">· signature included</span>}
                    </>
                  ) : (
                    "Certificate number, or paste the full QR verification link"
                  )}
                </p>
                <Button variant="secondary" size="sm" leftIcon={<QrCode className="h-4 w-4" />} onClick={() => setScanOpen(true)}>
                  Scan QR
                </Button>
              </div>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {loading ? (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-5 rounded-[22px] border border-line bg-white p-8 shadow-card"
              >
                <div className="relative h-16 w-16">
                  <span className="absolute inset-0 animate-ping rounded-full bg-brand-200/60" />
                  <span className="absolute inset-2 flex items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                    <KeyRound className="h-6 w-6" />
                  </span>
                </div>
                <div>
                  <p className="text-[16px] font-bold text-ink">Checking signature & registry…</p>
                  <p className="text-[13px] text-ink-muted">Validating Ed25519 signature against the issuer key</p>
                </div>
              </motion.div>
            ) : result ? (
              <VerifyResult key={`r-${result.certificate_number}`} result={result} />
            ) : error ? (
              <motion.div
                key="error"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="rounded-[22px] border border-rose-200 bg-rose-50/60 p-6 text-[14px] text-rose-800"
              >
                <p className="font-bold">We couldn’t complete the check</p>
                <p className="mt-1 text-rose-700/90">{error}</p>
              </motion.div>
            ) : (
              <motion.div key="how" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <HowItWorks />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <Card className="h-fit">
          <CardHeader
            icon={<History className="h-4 w-4" />}
            title="Recent checks"
            subtitle="This session only"
            action={
              history.length > 0 ? (
                <button
                  onClick={() => {
                    setHistory([]);
                    try {
                      window.sessionStorage.removeItem(HISTORY_KEY);
                    } catch {
                      /* ignore */
                    }
                  }}
                  className="rounded-md p-1.5 text-ink-faint transition hover:bg-slate-100 hover:text-ink"
                  aria-label="Clear history"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : null
            }
          />
          {history.length === 0 ? (
            <EmptyState
              icon={<ShieldCheck className="h-5 w-5" />}
              title="No checks yet"
              description="Certificates you verify will appear here so you can re-open them quickly."
              className="py-10"
            />
          ) : (
            <ul className="divide-y divide-line-soft">
              <AnimatePresence initial={false}>
                {history.map((h) => {
                  const tone = toneOf(h.result);
                  return (
                    <motion.li key={h.id} layout initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
                      <button
                        onClick={() => {
                          setValue(h.input);
                          setError(null);
                          setResult(h.result);
                        }}
                        className="flex w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-slate-50/80"
                      >
                        <ToneIcon tone={tone} />
                        <div className="min-w-0 flex-1">
                          <p className="tnum truncate font-mono text-[13px] font-medium text-ink">{h.result.certificate_number}</p>
                          <p className="truncate text-[12px] text-ink-muted">
                            {h.result.name_masked ?? "Unknown"} · {h.via === "qr" ? "QR" : "Number"} · {relative(h.at)}
                          </p>
                        </div>
                      </button>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          )}
        </Card>
      </div>

      <QrScanner open={scanOpen} onClose={() => setScanOpen(false)} onResult={onScan} />
    </div>
  );
}

function ToneIcon({ tone }: { tone: ResultTone }) {
  const map = {
    valid: { Icon: ShieldCheck, cls: "bg-emerald-50 text-emerald-700 ring-emerald-100" },
    warning: { Icon: ShieldAlert, cls: "bg-amber-50 text-amber-700 ring-amber-100" },
    invalid: { Icon: ShieldX, cls: "bg-rose-50 text-rose-600 ring-rose-100" },
  }[tone];
  const { Icon } = map;
  return (
    <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset", map.cls)}>
      <Icon className="h-4 w-4" />
    </span>
  );
}

function HowItWorks() {
  const steps = [
    {
      n: "01",
      t: "Pensioner verified by voice",
      d: "A short phone call checks their voiceprint, liveness and anti-spoofing signals.",
    },
    {
      n: "02",
      t: "Certificate signed",
      d: "The issuing authority signs the certificate with its Ed25519 private key and prints a QR code.",
    },
    {
      n: "03",
      t: "You verify here",
      d: "We re-check the signature and the live registry — revoked or expired certificates are flagged instantly.",
    },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {steps.map((s, i) => (
        <motion.div
          key={s.n}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.06 * i }}
          className="rounded-xl2 border border-line bg-white p-5 shadow-card"
        >
          <span className="tnum font-mono text-[12px] font-semibold text-brand-600">{s.n}</span>
          <p className="mt-2 text-[14px] font-bold text-ink">{s.t}</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-ink-muted">{s.d}</p>
        </motion.div>
      ))}
    </div>
  );
}
