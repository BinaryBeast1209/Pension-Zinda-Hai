"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { BellRing, HandCoins, PauseCircle, Radio } from "lucide-react";
import type { PdaRecentVerification } from "@pzh/api-client";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { formatINR, relative } from "@/lib/format";
import { cn } from "@/lib/cn";

const POLL_MS = 8000;
const FRESH_MS = 15 * 60 * 1000;

/**
 * Live feed of life certificates just issued to this bank's pensioners.
 * New ones raise a notification; each row shows that the pensioner is now in the next pay run automatically.
 */
export function LiveVerifications() {
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const [items, setItems] = useState<PdaRecentVerification[] | null>(null);
  const seen = useRef<Set<string> | null>(null);

  const poll = useCallback(async () => {
    try {
      const r = await api.pda.recentVerifications(10);
      if (seen.current) {
        for (const it of r.items) {
          if (!seen.current.has(it.certificate_number)) {
            toastRef.current.success(
              `${it.full_name} is verified`,
              it.next_run === "pay"
                ? `Certificate ${it.certificate_number} · added to the next pay run (${formatINR(it.monthly_amount)}/month)`
                : `Certificate ${it.certificate_number} · still on hold: ${it.hold_reason ?? "bank hold"}`,
            );
          }
        }
      }
      seen.current = new Set(r.items.map((i) => i.certificate_number));
      setItems(r.items);
    } catch {
      /* keep the last good list; the next poll retries */
    }
  }, []);

  useEffect(() => {
    poll();
    const id = setInterval(poll, POLL_MS);
    return () => clearInterval(id);
  }, [poll]);

  return (
    <Card className="mt-6 overflow-hidden">
      <CardHeader
        icon={<BellRing className="h-4 w-4" />}
        title="Live verifications"
        subtitle="Life certificates issued to your pensioners, as they happen. Verified pensioners join the next pay run automatically."
        action={
          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700">
            <Radio className="h-3.5 w-3.5 animate-pulse" /> Live
          </span>
        }
      />
      {items === null ? (
        <p className="px-5 py-6 text-sm text-ink-muted">Connecting…</p>
      ) : items.length === 0 ? (
        <p className="px-5 py-6 text-sm text-ink-muted">No certificates issued yet this cycle.</p>
      ) : (
        <ul className="divide-y divide-line-soft">
          <AnimatePresence initial={false}>
            {items.map((it) => {
              const fresh = Date.now() - new Date(it.issued_at).getTime() < FRESH_MS;
              return (
                <motion.li
                  key={it.certificate_number}
                  layout
                  initial={{ opacity: 0, y: -6, backgroundColor: "rgba(16,185,129,0.12)" }}
                  animate={{ opacity: 1, y: 0, backgroundColor: "rgba(16,185,129,0)" }}
                  transition={{ duration: 1.2 }}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <Link href={`/pensioners?q=${encodeURIComponent(it.ppo_number)}`} className="font-semibold text-ink hover:underline">
                      {it.full_name}
                    </Link>
                    {fresh && (
                      <Badge tone="sky" className="ml-2">
                        New
                      </Badge>
                    )}
                    <p className="text-[12.5px] text-ink-muted">
                      {it.ppo_number} · {it.district} · {it.certificate_number} · {relative(it.issued_at)}
                    </p>
                  </div>
                  <span className="text-[13px] font-medium text-ink">{formatINR(it.monthly_amount)}</span>
                  {it.next_run === "pay" ? (
                    <Badge tone="emerald">
                      <HandCoins className="h-3.5 w-3.5" /> In next pay run
                    </Badge>
                  ) : (
                    <Badge tone="amber">
                      <PauseCircle className="h-3.5 w-3.5" /> On hold
                    </Badge>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
      <div className={cn("border-t border-line-soft px-5 py-2.5 text-[12px] text-ink-muted")}>
        Updates every few seconds · <Link href="/disbursement" className="font-semibold text-brand-700 hover:underline">Open disbursement</Link>
      </div>
    </Card>
  );
}
