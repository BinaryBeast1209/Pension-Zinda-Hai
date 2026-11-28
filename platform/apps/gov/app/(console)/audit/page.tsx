"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link2, Search, ShieldAlert, ShieldCheck, Bot, User, Building2, Landmark } from "lucide-react";
import type { AuditEntry, AuditVerifyResult, Paged } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { useDebounced, useQuery } from "@/lib/hooks";
import { cn, fmtDateTime, fmtNum, truncHash } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, ErrorState, Input, Modal, PageHeader, Pagination, TableSkeleton, tableCls } from "@/components/ui";
import { useToast } from "@/components/toast";

const ACTOR_ICON = { officer: User, pensioner: User, system: Bot, pda: Landmark } as const;

export default function AuditPage() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const da = useDebounced(action, 300);
  const size = 20;
  const { data, error, loading, reload } = useQuery<Paged<AuditEntry>>(() => api.gov.audit({ page, size, action: da || undefined }), [page, da]);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<AuditVerifyResult | null>(null);
  const [detail, setDetail] = useState<AuditEntry | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);

  const verify = async () => {
    setVerifying(true);
    setResult(null);
    try {
      const [r] = await Promise.all([api.gov.verifyAudit(), new Promise((res) => setTimeout(res, 1400))]);
      setResult(r);
    } catch (e) {
      toast({ tone: "error", title: "Verification failed", description: errorMessage(e) });
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Assurance"
        title="Tamper-evident audit trail"
        description="Every action is appended to a SHA-256 hash chain. Changing or deleting any past entry breaks every hash after it."
      />

      <div className="mb-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="glass relative overflow-hidden p-6">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(500px_200px_at_20%_0%,rgba(99,102,241,0.18),transparent)]" />
          <div className="relative flex items-center gap-4 overflow-x-auto pb-1">
            {(data?.items.slice(0, 5) ?? []).map((e, i) => (
              <div key={e.id} className="flex shrink-0 items-center gap-4">
                <div className="w-44 rounded-xl border border-white/10 bg-ink-900/60 p-3">
                  <p className="label text-[10px]">Block #{e.id}</p>
                  <p className="mt-1 truncate text-[12px] text-white">{e.action}</p>
                  <p className="mt-2 font-mono text-[10.5px] text-cyan-300/80">{truncHash(e.hash, 6)}</p>
                  <p className="font-mono text-[10.5px] text-slate-600">← {truncHash(e.prev_hash, 6)}</p>
                </div>
                {i < 4 && <Link2 className="h-4 w-4 shrink-0 text-indigo-300/60" />}
              </div>
            ))}
            {!data && <p className="text-sm text-slate-500">Loading chain…</p>}
          </div>
        </div>

        <div className="glass relative flex flex-col items-center justify-center overflow-hidden p-6 text-center">
          <AnimatePresence mode="wait">
            {verifying ? (
              <motion.div key="v" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center">
                <div className="relative h-20 w-20">
                  <motion.span className="absolute inset-0 rounded-full border-2 border-indigo-400/30 border-t-cyan-300" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }} />
                  <ShieldCheck className="absolute inset-0 m-auto h-8 w-8 text-indigo-200" />
                </div>
                <p className="mt-4 text-sm text-slate-300">Recomputing every hash…</p>
              </motion.div>
            ) : result ? (
              <motion.div key="r" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} className="flex flex-col items-center">
                <div className={cn("grid h-20 w-20 place-items-center rounded-full", result.valid ? "bg-emerald-500/20 text-emerald-300 shadow-[0_0_60px_-10px_rgba(16,185,129,0.8)]" : "bg-rose-500/20 text-rose-300 shadow-[0_0_60px_-10px_rgba(244,63,94,0.8)]")}>
                  {result.valid ? <ShieldCheck className="h-10 w-10" /> : <ShieldAlert className="h-10 w-10" />}
                </div>
                <p className={cn("mt-4 font-display text-xl font-semibold", result.valid ? "text-emerald-200" : "text-rose-200")}>{result.valid ? "Chain intact" : "Tampering detected"}</p>
                <p className="mt-1 text-sm text-slate-400">
                  {fmtNum(result.entries_checked)} entries verified
                  {!result.valid && result.broken_at ? ` · broken at #${result.broken_at}` : ""}
                </p>
                <Button size="sm" variant="ghost" className="mt-3" onClick={verify}>
                  Verify again
                </Button>
              </motion.div>
            ) : (
              <motion.div key="i" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center">
                <div className="grid h-20 w-20 place-items-center rounded-full border border-white/10 bg-white/[0.03] text-indigo-300">
                  <ShieldCheck className="h-9 w-9" />
                </div>
                <p className="mt-4 text-sm text-slate-400">Prove nobody has edited history.</p>
                <Button variant="primary" className="mt-4" onClick={verify}>
                  Verify chain integrity
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <Card bodyClassName="p-0">
        <div className="flex items-center gap-3 border-b border-white/[0.06] p-4">
          <Input
            className="max-w-sm"
            placeholder="Filter by action, e.g. case.decision"
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
            leading={<Search className="h-4 w-4" />}
          />
        </div>
        {error && !data ? (
          <div className="p-5">
            <ErrorState message={error} onRetry={reload} />
          </div>
        ) : loading && !data ? (
          <TableSkeleton rows={10} cols={6} />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No audit entries" />
        ) : (
          <div className={tableCls.wrap}>
            <table className={tableCls.table}>
              <thead>
                <tr>
                  <th className={tableCls.th}>#</th>
                  <th className={tableCls.th}>Time</th>
                  <th className={tableCls.th}>Actor</th>
                  <th className={tableCls.th}>Action</th>
                  <th className={tableCls.th}>Resource</th>
                  <th className={tableCls.th}>Hash</th>
                  <th className={tableCls.th}>Prev</th>
                </tr>
              </thead>
              <tbody>
                {data?.items.map((e) => {
                  const Icon = ACTOR_ICON[e.actor_type] ?? Building2;
                  return (
                    <tr key={e.id} className={cn(tableCls.tr, "cursor-pointer", highlight === e.hash && "bg-indigo-500/10")} onClick={() => setDetail(e)}>
                      <td className={`${tableCls.td} num text-slate-500`}>{e.id}</td>
                      <td className={`${tableCls.td} whitespace-nowrap text-xs`}>{fmtDateTime(e.at)}</td>
                      <td className={tableCls.td}>
                        <span className="flex items-center gap-2 text-[13px]">
                          <Icon className="h-3.5 w-3.5 text-slate-500" />
                          {e.actor_name ?? e.actor_type}
                        </span>
                      </td>
                      <td className={tableCls.td}>
                        <Badge tone="indigo" className="font-mono">
                          {e.action}
                        </Badge>
                      </td>
                      <td className={`${tableCls.td} text-xs`}>
                        {e.resource_type}
                        {e.resource_id && <span className="font-mono text-slate-500"> · {e.resource_id.slice(0, 8)}</span>}
                      </td>
                      <td className={`${tableCls.td} font-mono text-[11.5px] text-cyan-300/80`}>{truncHash(e.hash)}</td>
                      <td className={tableCls.td}>
                        <button
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setHighlight(e.prev_hash);
                          }}
                          className="font-mono text-[11.5px] text-slate-500 underline-offset-2 hover:text-indigo-200 hover:underline"
                          title="Highlight previous block"
                        >
                          {truncHash(e.prev_hash)}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data && data.total > 0 && <Pagination page={page} size={size} total={data.total} onPage={setPage} />}
      </Card>

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail ? `Block #${detail.id}` : ""} subtitle={detail?.action} size="lg">
        {detail && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <KV k="Time" v={fmtDateTime(detail.at)} />
              <KV k="Actor" v={`${detail.actor_name ?? "—"} (${detail.actor_type})`} />
              <KV k="Resource" v={`${detail.resource_type} ${detail.resource_id ?? ""}`} mono />
              <KV k="IP" v={detail.ip ?? "—"} mono />
            </div>
            <KV k="Hash" v={detail.hash} mono />
            <KV k="Previous hash" v={detail.prev_hash} mono />
            <div>
              <p className="label mb-2">Detail</p>
              <pre className="max-h-72 overflow-auto rounded-xl border border-white/10 bg-ink-950/70 p-4 font-mono text-[12px] leading-relaxed text-slate-300">
                {JSON.stringify(detail.detail, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function KV({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
      <p className="label text-[10px]">{k}</p>
      <p className={cn("mt-1 break-all text-[13px] text-slate-200", mono && "font-mono text-[12px]")}>{v}</p>
    </div>
  );
}
