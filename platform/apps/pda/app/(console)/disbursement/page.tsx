"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CalendarPlus, CheckCircle2, Download, FileSpreadsheet, Lock, PauseCircle, Users, Wallet } from "lucide-react";
import type { DisbursementRun } from "@pzh/api-client";
import { api, errorMessage, getToken } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { TableSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/empty";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { PageHeader } from "@/components/page-header";
import { compactINR, formatDateTime, formatINR, formatNum, monthLabel } from "@/lib/format";

function nextMonth(): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default function DisbursementPage() {
  const toast = useToast();
  const [runs, setRuns] = useState<DisbursementRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [month, setMonth] = useState(nextMonth);
  const [creating, setCreating] = useState(false);
  const [approveTarget, setApproveTarget] = useState<DisbursementRun | null>(null);
  const [approving, setApproving] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await api.pda.runs();
      setRuns([...r].sort((a, b) => b.created_at.localeCompare(a.created_at)));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const existingForMonth = useMemo(() => runs.find((r) => r.month === month), [runs, month]);

  const create = async () => {
    if (!/^\d{4}-\d{2}$/.test(month)) {
      toast.error("Pick a month", "Choose the month this run pays out for.");
      return;
    }
    setCreating(true);
    try {
      const run = await api.pda.createRun(month);
      setRuns((rs) => [run, ...rs.filter((r) => r.id !== run.id)]);
      toast.success(`Run created for ${monthLabel(run.month)}`, `${formatNum(run.eligible_count)} eligible · ${formatNum(run.held_count)} held back`);
    } catch (e) {
      toast.error("Couldn’t create run", errorMessage(e));
    } finally {
      setCreating(false);
    }
  };

  const approve = async () => {
    if (!approveTarget) return;
    setApproving(true);
    try {
      const run = await api.pda.approveRun(approveTarget.id);
      setRuns((rs) => rs.map((r) => (r.id === run.id ? run : r)));
      toast.success("Run approved", `${monthLabel(run.month)} payment file is locked and ready.`);
      setApproveTarget(null);
    } catch (e) {
      toast.error("Couldn’t approve run", errorMessage(e));
    } finally {
      setApproving(false);
    }
  };

  const download = async (run: DisbursementRun) => {
    setDownloading(run.id);
    try {
      const token = getToken();
      const res = await fetch(api.pda.runExportUrl(run.id), {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error(res.status === 401 ? "Your session expired — sign in again." : `Export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `disbursement-${run.month}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      toast.error("Download failed", errorMessage(e));
    } finally {
      setDownloading(null);
    }
  };

  const totals = useMemo(() => {
    const approved = runs.filter((r) => r.status === "approved");
    return {
      approved: approved.length,
      paid: approved.reduce((s, r) => s + r.total_amount, 0),
      drafts: runs.length - approved.length,
    };
  }, [runs]);

  return (
    <div>
      <PageHeader
        eyebrow="Monthly release"
        title="Disbursement runs"
        description="A run builds the payment list from pensioners with a valid life certificate. Held and missing accounts are set aside for review, never silently dropped."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="relative bg-gradient-to-br from-brand-800 via-brand-700 to-brand-teal p-6 text-white">
              <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
              <div className="relative flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.12em] text-emerald-100">
                <CalendarPlus className="h-4 w-4" /> New run
              </div>
              <p className="relative mt-2 text-[20px] font-extrabold tracking-[-0.02em]">Prepare the payment list</p>
              <p className="relative mt-1 text-[13px] text-emerald-50/85">
                Snapshot of eligible accounts at this moment. You can review before approving.
              </p>
            </div>
            <div className="space-y-4 p-6">
              <div>
                <Label htmlFor="month" hint={month ? monthLabel(month) : undefined}>
                  Pay-out month
                </Label>
                <Input id="month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
              </div>
              {existingForMonth && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800 ring-1 ring-inset ring-amber-200">
                  A {existingForMonth.status} run already exists for {monthLabel(month)}. Creating again will build a fresh snapshot.
                </p>
              )}
              <Button className="w-full" size="lg" onClick={create} loading={creating} leftIcon={<FileSpreadsheet className="h-4 w-4" />}>
                Build run
              </Button>
            </div>
          </Card>

          <div className="grid grid-cols-3 gap-3">
            <MiniStat icon={<CheckCircle2 className="h-4 w-4" />} label="Approved" value={formatNum(totals.approved)} />
            <MiniStat icon={<Wallet className="h-4 w-4" />} label="Released" value={compactINR(totals.paid)} />
            <MiniStat icon={<PauseCircle className="h-4 w-4" />} label="Drafts" value={formatNum(totals.drafts)} />
          </div>
        </div>

        <Card className="overflow-hidden">
          <CardHeader icon={<Wallet className="h-4 w-4" />} title="All runs" subtitle="Newest first" />
          {loading ? (
            <TableSkeleton rows={5} cols={5} />
          ) : error ? (
            <ErrorState message={error} onRetry={load} />
          ) : runs.length === 0 ? (
            <EmptyState
              icon={<FileSpreadsheet className="h-5 w-5" />}
              title="No disbursement runs yet"
              description="Build your first run to see how many pensioners are cleared for payment this month."
            />
          ) : (
            <ul className="divide-y divide-line-soft">
              {runs.map((r, i) => (
                <motion.li
                  key={r.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i, 10) * 0.03 }}
                  className="px-5 py-4 transition hover:bg-slate-50/60"
                >
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                      <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-brand-700">
                        {monthLabel(r.month).slice(0, 3)}
                      </span>
                      <span className="tnum font-mono text-[13px] font-semibold leading-none text-ink">{r.month.slice(0, 4)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-[15px] font-bold tracking-[-0.01em] text-ink">{monthLabel(r.month)}</p>
                        {r.status === "approved" ? (
                          <Badge tone="emerald">
                            <Lock className="-ml-0.5 h-3 w-3" /> Approved
                          </Badge>
                        ) : (
                          <Badge tone="amber">Draft</Badge>
                        )}
                      </div>
                      <p className="text-[12.5px] text-ink-muted">
                        {formatDateTime(r.created_at)} · {r.created_by}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={downloading === r.id}
                        leftIcon={<Download className="h-3.5 w-3.5" />}
                        onClick={() => download(r)}
                      >
                        CSV
                      </Button>
                      {r.status === "draft" && (
                        <Button size="sm" leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />} onClick={() => setApproveTarget(r)}>
                          Approve
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:pl-16">
                    <RunFigure icon={<Users className="h-3.5 w-3.5" />} label="Eligible" value={formatNum(r.eligible_count)} />
                    <RunFigure icon={<PauseCircle className="h-3.5 w-3.5" />} label="Held back" value={formatNum(r.held_count)} muted />
                    <RunFigure icon={<Wallet className="h-3.5 w-3.5" />} label="Total" value={formatINR(r.total_amount)} strong />
                  </div>
                </motion.li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Modal
        open={!!approveTarget}
        onClose={() => !approving && setApproveTarget(null)}
        icon={<Lock className="h-5 w-5" />}
        title={approveTarget ? `Approve ${monthLabel(approveTarget.month)} run?` : "Approve run"}
        description="Approval locks the payment list. The CSV can then be uploaded to your core banking system for credit."
        footer={
          <>
            <Button variant="ghost" onClick={() => setApproveTarget(null)} disabled={approving}>
              Cancel
            </Button>
            <Button onClick={approve} loading={approving} leftIcon={<CheckCircle2 className="h-4 w-4" />}>
              Approve & lock
            </Button>
          </>
        }
      >
        {approveTarget && (
          <div className="grid grid-cols-3 gap-3">
            <SummaryBox label="Eligible" value={formatNum(approveTarget.eligible_count)} />
            <SummaryBox label="Held back" value={formatNum(approveTarget.held_count)} />
            <SummaryBox label="Total" value={compactINR(approveTarget.total_amount)} accent />
          </div>
        )}
      </Modal>
    </div>
  );
}

function MiniStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl2 border border-line bg-white p-3.5 shadow-card">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">{icon}</span>
      <p className="mt-2.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-ink-faint">{label}</p>
      <p className="tnum font-mono text-[17px] font-semibold text-ink">{value}</p>
    </div>
  );
}

function RunFigure({ icon, label, value, muted, strong }: { icon: React.ReactNode; label: string; value: string; muted?: boolean; strong?: boolean }) {
  return (
    <div className="rounded-lg bg-slate-50/80 px-3 py-2 ring-1 ring-inset ring-line-soft">
      <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-faint">
        {icon}
        {label}
      </p>
      <p className={`tnum mt-0.5 font-mono text-[13.5px] ${strong ? "font-semibold text-brand-800" : muted ? "text-ink-muted" : "text-ink"}`}>{value}</p>
    </div>
  );
}

function SummaryBox({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`rounded-xl border p-3 ${accent ? "border-brand-200 bg-brand-50/70" : "border-line bg-white"}`}>
      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink-faint">{label}</p>
      <p className={`tnum mt-1 font-mono text-[18px] font-semibold ${accent ? "text-brand-800" : "text-ink"}`}>{value}</p>
    </div>
  );
}
