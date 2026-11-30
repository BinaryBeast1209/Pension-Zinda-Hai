"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, ClipboardCheck, Hand, HeartHandshake } from "lucide-react";
import type { CaseStatus, Paged, ReviewCase } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useQuery } from "@/lib/hooks";
import { ago, cn } from "@/lib/utils";
import { Avatar, Button, Card, EmptyState, ErrorState, PageHeader, Pagination, TableSkeleton, Tabs } from "@/components/ui";
import { CaseStatusBadge, LanguageBadge, PriorityBadge, ReasonChips } from "@/components/status";
import { useToast } from "@/components/toast";
import { SlaBadge } from "@/components/sla";

export default function CasesPage() {
  const router = useRouter();
  const toast = useToast();
  const { officer } = useAuth();
  const [status, setStatus] = useState<CaseStatus>("open");
  const [page, setPage] = useState(1);
  const [mine, setMine] = useState(false);
  const [claiming, setClaiming] = useState<string | null>(null);
  const size = 12;

  const { data, error, loading, reload } = useQuery<Paged<ReviewCase>>(() => api.gov.cases({ status, page, size, mine: mine || undefined }), [status, page, mine], {
    interval: 15000,
  });

  const claim = async (c: ReviewCase) => {
    setClaiming(c.id);
    try {
      await api.gov.claimCase(c.id);
      toast({ tone: "success", title: "Case claimed", description: `${c.pensioner.full_name} is now assigned to you.` });
      router.push(`/cases/${c.id}`);
    } catch (e) {
      toast({ tone: "error", title: "Could not claim", description: errorMessage(e) });
      void reload();
    } finally {
      setClaiming(null);
    }
  };

  const tabs: { value: CaseStatus; label: string }[] = [
    { value: "open", label: "Open" },
    { value: "in_review", label: "In review" },
    { value: "awaiting_checker", label: "Awaiting checker" },
    { value: "resolved", label: "Resolved" },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Human review"
        title="Review queue"
        description="Borderline verifications land here. Every decision is maker–checker controlled and must be made within 24 hours."
        actions={
          <button
            onClick={() => {
              setMine((m) => !m);
              setPage(1);
            }}
            className={cn(
              "flex h-10 items-center gap-2 rounded-xl border px-3.5 text-[13px] transition",
              mine ? "border-indigo-400/40 bg-indigo-500/15 text-slate-900" : "border-slate-200 text-slate-600 hover:text-slate-900"
            )}
          >
            <Hand className="h-4 w-4" /> Assigned to me
          </button>
        }
      />

      <div className="mb-5 flex items-start gap-3 rounded-2xl border border-emerald-400/15 bg-emerald-500/[0.05] p-4 text-[13px] text-emerald-800">
        <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
        <p>
          A review never stops a pension on its own. Rejections trigger a callback or field visit, so a genuine pensioner with a cold, a weak line or a new phone is never
          cut off.
        </p>
      </div>

      <Card bodyClassName="p-0">
        <div className="border-b border-slate-200 p-4">
          <Tabs
            layoutId="case-tabs"
            tabs={tabs}
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
          />
        </div>

        {error && !data ? (
          <div className="p-5">
            <ErrorState message={error} onRetry={reload} />
          </div>
        ) : loading && !data ? (
          <TableSkeleton rows={6} cols={5} />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="Queue is clear" description={status === "open" ? "No verifications are waiting for review. Nice work." : "Nothing in this state right now."} icon={<ClipboardCheck className="h-3.5 w-3.5" />} />
        ) : (
          <ul className="divide-y divide-slate-200">
            {data?.items.map((c, i) => {
              const makerId = c.decisions.find((d) => d.stage === "maker")?.officer_id;
              const canClaim = (c.status === "open" || (c.status === "in_review" && !c.assigned_to)) && officer;
              return (
                <motion.li
                  key={c.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.025 }}
                  className="group flex flex-col gap-4 px-5 py-4 transition hover:bg-slate-50 lg:flex-row lg:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3 lg:w-[280px]">
                    <Avatar name={c.pensioner.full_name} size={40} />
                    <div className="min-w-0">
                      <Link href={`/cases/${c.id}`} className="block truncate font-medium text-slate-900 hover:text-indigo-800">
                        {c.pensioner.full_name}
                      </Link>
                      <p className="truncate text-xs text-slate-500">
                        <span className="font-mono">{c.pensioner.ppo_number}</span> · {c.pensioner.age} yrs · {c.pensioner.district}
                      </p>
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <ReasonChips codes={c.reason_codes} />
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <LanguageBadge language={c.pensioner.language} />
                      <span>Combined {c.scores.combined !== null ? (c.scores.combined * 100).toFixed(0) : "—"}</span>
                      <span>Voice {c.scores.voice !== null ? (c.scores.voice * 100).toFixed(0) : "—"}</span>
                      <span>Raised {ago(c.created_at)}</span>
                      {c.assigned_to && <span>· with {c.assigned_to.name}</span>}
                      {c.status === "awaiting_checker" && makerId === officer?.id && <span className="text-violet-700">· you were maker</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                    <PriorityBadge priority={c.priority} />
                    <CaseStatusBadge status={c.status} />
                    <SlaBadge due={c.sla_due_at} resolved={c.status === "resolved"} />
                    {canClaim ? (
                      <Button size="sm" variant="primary" loading={claiming === c.id} onClick={() => claim(c)}>
                        Claim
                      </Button>
                    ) : (
                      <Link href={`/cases/${c.id}`}>
                        <Button size="sm" variant="secondary">
                          Open <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    )}
                  </div>
                </motion.li>
              );
            })}
          </ul>
        )}
        {data && data.total > 0 && <Pagination page={page} size={size} total={data.total} onPage={setPage} />}
      </Card>
    </div>
  );
}
