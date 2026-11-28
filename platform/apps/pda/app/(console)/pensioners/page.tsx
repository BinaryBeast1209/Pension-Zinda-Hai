"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Info, PauseCircle, PlayCircle, Search, UserRoundSearch } from "lucide-react";
import type { PdaDashboard, PdaPensionerRow } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { LIFE_STATUS, LifeStatusBadge } from "@/components/ui/badge";
import { Segmented, type SegmentOption } from "@/components/ui/segmented";
import { TableSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/empty";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { PageHeader } from "@/components/page-header";
import { daysUntil, formatDate, formatINR, formatNum } from "@/lib/format";
import { cn } from "@/lib/cn";

type Filter = "all" | PdaPensionerRow["life_status"];
const PAGE_SIZE = 20;
const FILTERS: Filter[] = ["all", "valid", "expiring", "missing", "hold", "deceased"];

const HOLD_REASONS = [
  "Family reported pensioner deceased — awaiting death certificate",
  "Certificate missing after repeated outreach",
  "Account under KYC review",
  "Court / legal instruction received",
];

export default function PensionersPage() {
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<PdaPensionerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState<PdaDashboard | null>(null);
  const [ready, setReady] = useState(false);

  const [holdTarget, setHoldTarget] = useState<PdaPensionerRow | null>(null);
  const [releaseTarget, setReleaseTarget] = useState<PdaPensionerRow | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const reqId = useRef(0);

  // Initial filters from the URL (?q=…&status=…)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const s = params.get("status") as Filter | null;
    if (s && FILTERS.includes(s)) setFilter(s);
    const iq = params.get("q");
    if (iq) {
      setQ(iq);
      setDebounced(iq);
    }
    setReady(true);
    api.pda.dashboard().then(setCounts).catch(() => undefined);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(q.trim()), 280);
    return () => window.clearTimeout(t);
  }, [q]);

  useEffect(() => setPage(1), [filter, debounced]);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    try {
      const res = await api.pda.pensioners({
        status: filter === "all" ? undefined : filter,
        q: debounced || undefined,
        page,
        size: PAGE_SIZE,
      });
      if (id !== reqId.current) return;
      setRows(res.items);
      setTotal(res.total);
    } catch (e) {
      if (id === reqId.current) setError(errorMessage(e));
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [filter, debounced, page]);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  const replaceRow = (row: PdaPensionerRow) =>
    setRows((rs) => {
      const next = rs.map((r) => (r.id === row.id ? row : r));
      return filter === "all" || row.life_status === filter ? next : next.filter((r) => r.id !== row.id);
    });

  const doHold = async () => {
    if (!holdTarget) return;
    setBusy(true);
    try {
      const row = await api.pda.hold(holdTarget.id, text.trim());
      replaceRow(row);
      toast.success("Disbursement put on hold", `${row.full_name} will be excluded from the next run.`);
      setHoldTarget(null);
      api.pda.dashboard().then(setCounts).catch(() => undefined);
    } catch (e) {
      toast.error("Couldn’t place hold", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const doRelease = async () => {
    if (!releaseTarget) return;
    setBusy(true);
    try {
      const row = await api.pda.release(releaseTarget.id, text.trim());
      replaceRow(row);
      toast.success("Hold released", `${row.full_name} is back in the disbursement list.`);
      setReleaseTarget(null);
      api.pda.dashboard().then(setCounts).catch(() => undefined);
    } catch (e) {
      toast.error("Couldn’t release hold", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const options: SegmentOption<Filter>[] = [
    { value: "all", label: "All", count: counts?.pensioners },
    { value: "valid", label: "Valid", count: counts?.valid, dot: LIFE_STATUS.valid.color },
    { value: "expiring", label: "Expiring", count: counts?.expiring_30d, dot: LIFE_STATUS.expiring.color },
    { value: "missing", label: "Missing", count: counts?.missing, dot: LIFE_STATUS.missing.color },
    { value: "hold", label: "On hold", count: counts?.on_hold, dot: LIFE_STATUS.hold.color },
    { value: "deceased", label: "Deceased", dot: LIFE_STATUS.deceased.color },
  ];

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const holdValid = text.trim().length >= 10;

  return (
    <div>
      <PageHeader
        eyebrow="Life-status register"
        title="Pensioners"
        description="Everyone whose pension your bank disburses, with their current life-certificate position."
      />

      <div className="mb-4 flex items-start gap-3 rounded-xl border border-sky-100 bg-sky-50/60 px-4 py-3 text-[13px] leading-relaxed text-sky-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
        <p>
          <span className="font-semibold">Holds are always a human decision.</span> The system never stops a pension on its
          own — a missing or expiring certificate only flags the account. Placing a hold excludes it from the next
          disbursement run and is recorded in the audit trail.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line-soft p-4 lg:flex-row lg:items-center lg:justify-between">
          <Segmented options={options} value={filter} onChange={setFilter} layoutId="pens-filter" />
          <Input
            className="lg:w-80"
            icon={<Search className="h-4 w-4" />}
            placeholder="Search name, PPO or certificate…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[960px] text-left">
            <thead>
              <tr className="border-b border-line-soft bg-slate-50/60 text-[11.5px] font-bold uppercase tracking-[0.08em] text-ink-faint">
                <th className="px-5 py-3">Pensioner</th>
                <th className="px-3 py-3">District</th>
                <th className="px-3 py-3">Account</th>
                <th className="px-3 py-3 text-right">Monthly</th>
                <th className="px-3 py-3">Certificate</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            {!loading && !error && rows.length > 0 && (
              <tbody className="divide-y divide-line-soft">
                <AnimatePresence initial={false}>
                  {rows.map((r, i) => (
                    <motion.tr
                      key={r.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ delay: Math.min(i, 12) * 0.015 }}
                      className="group text-[13.5px] transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-ink">{r.full_name}</p>
                        <p className="tnum font-mono text-[11.5px] text-ink-muted">PPO {r.ppo_number}</p>
                      </td>
                      <td className="px-3 py-3.5 text-ink-soft">
                        {r.district}
                        <span className="ml-1.5 text-[12px] text-ink-faint">· {r.age} yrs</span>
                      </td>
                      <td className="tnum px-3 py-3.5 font-mono text-[12.5px] text-ink-soft">•••• {r.bank_account_last4}</td>
                      <td className="tnum px-3 py-3.5 text-right font-mono text-[13px] text-ink">{formatINR(r.monthly_amount)}</td>
                      <td className="px-3 py-3.5">
                        {r.certificate_number ? (
                          <div>
                            <Link
                              href={`/verify?c=${encodeURIComponent(r.certificate_number)}`}
                              className="tnum font-mono text-[12.5px] font-medium text-brand-700 underline-offset-2 hover:underline"
                            >
                              {r.certificate_number}
                            </Link>
                            <p className="text-[11.5px] text-ink-faint">
                              until {formatDate(r.certificate_valid_until)}
                              {r.life_status === "expiring" && (() => {
                                const d = daysUntil(r.certificate_valid_until);
                                return d !== null ? <span className="ml-1 font-semibold text-amber-700">({d}d)</span> : null;
                              })()}
                            </p>
                          </div>
                        ) : (
                          <span className="text-[12.5px] text-ink-faint">None on file</span>
                        )}
                      </td>
                      <td className="px-3 py-3.5">
                        <LifeStatusBadge status={r.life_status} />
                        {r.life_status === "hold" && r.hold_reason && (
                          <p className="mt-1 max-w-[200px] truncate text-[11.5px] text-ink-muted" title={r.hold_reason}>
                            {r.hold_reason}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {r.life_status === "hold" ? (
                          <Button
                            size="sm"
                            variant="subtle"
                            leftIcon={<PlayCircle className="h-3.5 w-3.5" />}
                            onClick={() => {
                              setText("");
                              setReleaseTarget(r);
                            }}
                          >
                            Release
                          </Button>
                        ) : r.life_status === "deceased" ? (
                          <span className="text-[12px] text-ink-faint">—</span>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            leftIcon={<PauseCircle className="h-3.5 w-3.5" />}
                            onClick={() => {
                              setText("");
                              setHoldTarget(r);
                            }}
                          >
                            Hold
                          </Button>
                        )}
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            )}
          </table>
          {loading && <TableSkeleton rows={8} cols={7} />}
          {!loading && error && <ErrorState message={error} onRetry={load} />}
          {!loading && !error && rows.length === 0 && (
            <EmptyState
              icon={<UserRoundSearch className="h-5 w-5" />}
              title="No pensioners match"
              description={debounced ? `Nothing found for “${debounced}”. Try a PPO number or a different spelling.` : "There are no pensioners in this category right now."}
            />
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line-soft px-5 py-3 text-[13px] text-ink-muted">
          <span className="tnum">
            {total > 0 ? (
              <>
                Showing <span className="font-semibold text-ink">{formatNum((page - 1) * PAGE_SIZE + 1)}</span>–
                <span className="font-semibold text-ink">{formatNum(Math.min(page * PAGE_SIZE, total))}</span> of{" "}
                <span className="font-semibold text-ink">{formatNum(total)}</span>
              </>
            ) : (
              "No results"
            )}
          </span>
          <div className="flex items-center gap-1">
            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-line bg-white p-1.5 text-ink-soft transition hover:bg-slate-50 disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="tnum px-2 font-mono text-[12.5px]">
              {page} / {pages}
            </span>
            <button
              disabled={page >= pages || loading}
              onClick={() => setPage((p) => Math.min(pages, p + 1))}
              className="rounded-lg border border-line bg-white p-1.5 text-ink-soft transition hover:bg-slate-50 disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Card>

      {/* Hold modal */}
      <Modal
        open={!!holdTarget}
        onClose={() => !busy && setHoldTarget(null)}
        icon={<PauseCircle className="h-5 w-5" />}
        title="Hold this pension?"
        description={
          holdTarget ? (
            <>
              <span className="font-semibold text-ink">{holdTarget.full_name}</span> (PPO {holdTarget.ppo_number}) will be
              excluded from disbursement runs until an officer releases the hold.
            </>
          ) : null
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setHoldTarget(null)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="danger" onClick={doHold} loading={busy} disabled={!holdValid}>
              Place hold
            </Button>
          </>
        }
      >
        <Label htmlFor="hold-reason" hint="Required · min 10 characters">
          Reason
        </Label>
        <Textarea
          id="hold-reason"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Why is this disbursement being paused?"
          autoFocus
        />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {HOLD_REASONS.map((r) => (
            <button
              key={r}
              onClick={() => setText(r)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[12px] font-medium transition",
                text === r ? "border-brand-300 bg-brand-50 text-brand-800" : "border-line bg-white text-ink-muted hover:border-slate-300 hover:text-ink",
              )}
            >
              {r}
            </button>
          ))}
        </div>
        <p className="mt-4 text-[12px] leading-relaxed text-ink-faint">
          The pensioner keeps their status in the government record. Only your bank’s payment file is affected.
        </p>
      </Modal>

      {/* Release modal */}
      <Modal
        open={!!releaseTarget}
        onClose={() => !busy && setReleaseTarget(null)}
        icon={<PlayCircle className="h-5 w-5" />}
        title="Release hold"
        description={
          releaseTarget ? (
            <>
              Resume disbursement for <span className="font-semibold text-ink">{releaseTarget.full_name}</span>.
              {releaseTarget.hold_reason && (
                <span className="mt-2 block rounded-lg bg-slate-50 px-3 py-2 text-[12.5px] text-ink-soft ring-1 ring-inset ring-line">
                  Held for: {releaseTarget.hold_reason}
                </span>
              )}
            </>
          ) : null
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setReleaseTarget(null)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={doRelease} loading={busy} disabled={text.trim().length < 3}>
              Release hold
            </Button>
          </>
        }
      >
        <Label htmlFor="release-notes" hint="Required">
          Notes
        </Label>
        <Textarea
          id="release-notes"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. Valid certificate PZH-TN-2026-000123 verified at counter"
          autoFocus
        />
      </Modal>
    </div>
  );
}
