"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  AlarmClock,
  ArrowUpRight,
  BadgeCheck,
  CalendarRange,
  CircleSlash,
  HandCoins,
  PauseCircle,
  RefreshCw,
  Users,
  Wallet,
} from "lucide-react";
import type { PdaDashboard, PdaPensionerRow } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, LIFE_STATUS, LifeStatusBadge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/empty";
import { PageHeader } from "@/components/page-header";
import { LiveVerifications } from "@/components/live-verifications";
import { compactINR, daysUntil, formatINR, formatNum, lakhCrore, monthLabel, relative } from "@/lib/format";
import { cn } from "@/lib/cn";

export default function DashboardPage() {
  const { user } = useSession();
  const [data, setData] = useState<PdaDashboard | null>(null);
  const [missing, setMissing] = useState<PdaPensionerRow[]>([]);
  const [expiring, setExpiring] = useState<PdaPensionerRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [d, m, x] = await Promise.all([
        api.pda.dashboard(),
        api.pda.pensioners({ status: "missing", size: 5 }),
        api.pda.pensioners({ status: "expiring", size: 5 }),
      ]);
      setData(d);
      setMissing(m.items);
      setExpiring(x.items);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  }, []);

  const coverage = data && data.pensioners > 0 ? data.valid / data.pensioners : 0;

  return (
    <div>
      <PageHeader
        eyebrow={data?.bank ?? user.org}
        title={`${greeting}, ${user.name.split(" ")[0]}`}
        description="Here’s the life-certificate position of pensioners serviced by your branch network, ahead of the next disbursement."
        actions={
          <>
            <Button variant="secondary" size="md" onClick={load} leftIcon={<RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />}>
              Refresh
            </Button>
            <Link href="/verify">
              <Button leftIcon={<BadgeCheck className="h-4 w-4" />}>Verify certificate</Button>
            </Link>
          </>
        }
      />

      {error && !data ? (
        <Card>
          <ErrorState message={error} onRetry={load} />
        </Card>
      ) : (
        <>
          <KpiRow data={data} loading={loading && !data} />

          <LiveVerifications />

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
            <Card className="overflow-hidden">
              <CardHeader
                icon={<Users className="h-4 w-4" />}
                title="Life-status mix"
                subtitle="Share of pensioners by certificate status"
              />
              <div className="grid items-center gap-6 p-5 sm:grid-cols-[220px_1fr]">
                {data ? (
                  <StatusDonut data={data} coverage={coverage} />
                ) : (
                  <Skeleton className="mx-auto h-[200px] w-[200px] rounded-full" />
                )}
                <div className="space-y-3">
                  {data ? (
                    <>
                      <StackedBar data={data} />
                      <ul className="mt-4 divide-y divide-line-soft">
                        {mix(data).map((s) => (
                          <li key={s.key} className="flex items-center justify-between py-2.5">
                            <span className="flex items-center gap-2.5">
                              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color }} />
                              <span className="text-[13.5px] font-semibold text-ink">{s.label}</span>
                              <span className="hidden text-[12px] text-ink-faint sm:inline">{s.description}</span>
                            </span>
                            <span className="tnum font-mono text-[13px] text-ink-soft">
                              {formatNum(s.value)}
                              <span className="ml-2 text-ink-faint">{pct(s.value, data.pensioners)}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-5" />)
                  )}
                </div>
              </div>
            </Card>

            <LastRunCard data={data} loading={loading && !data} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <ActionList
              title="Missing certificates"
              subtitle="No valid life certificate on file — reach out before the run"
              icon={<CircleSlash className="h-4 w-4" />}
              rows={missing}
              loading={loading && !data}
              href="/pensioners?status=missing"
              emptyText="Every pensioner has a certificate on file."
            />
            <ActionList
              title="Expiring within 30 days"
              subtitle="Pensioners due for their next voice verification"
              icon={<AlarmClock className="h-4 w-4" />}
              rows={expiring}
              loading={loading && !data}
              href="/pensioners?status=expiring"
              emptyText="Nothing expiring in the next 30 days."
            />
          </div>
        </>
      )}
    </div>
  );
}

function mix(d: PdaDashboard) {
  return [
    { key: "valid", value: d.valid, ...LIFE_STATUS.valid },
    { key: "expiring", value: d.expiring_30d, ...LIFE_STATUS.expiring },
    { key: "missing", value: d.missing, ...LIFE_STATUS.missing },
    { key: "hold", value: d.on_hold, ...LIFE_STATUS.hold },
  ];
}

function pct(v: number, total: number) {
  if (!total) return "0%";
  const p = (v / total) * 100;
  return `${p < 1 && p > 0 ? p.toFixed(1) : Math.round(p)}%`;
}

function KpiRow({ data, loading }: { data: PdaDashboard | null; loading: boolean }) {
  const outflow = data ? lakhCrore(data.monthly_outflow) : null;
  const items = [
    { label: "Pensioners serviced", value: data ? formatNum(data.pensioners) : "", icon: <Users className="h-4 w-4" />, tone: "ink" },
    { label: "Valid certificates", value: data ? formatNum(data.valid) : "", icon: <BadgeCheck className="h-4 w-4" />, tone: "emerald", foot: data ? `${pct(data.valid, data.pensioners)} coverage` : "" },
    { label: "Expiring in 30 days", value: data ? formatNum(data.expiring_30d) : "", icon: <AlarmClock className="h-4 w-4" />, tone: "amber" },
    { label: "Missing", value: data ? formatNum(data.missing) : "", icon: <CircleSlash className="h-4 w-4" />, tone: "rose" },
    { label: "On hold", value: data ? formatNum(data.on_hold) : "", icon: <PauseCircle className="h-4 w-4" />, tone: "violet" },
  ] as const;

  const toneCls: Record<string, string> = {
    ink: "bg-slate-100 text-ink-soft ring-line",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    amber: "bg-amber-50 text-amber-700 ring-amber-100",
    rose: "bg-rose-50 text-rose-600 ring-rose-100",
    violet: "bg-violet-50 text-violet-700 ring-violet-100",
  };

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {/* Hero outflow card */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative col-span-2 overflow-hidden rounded-xl2 bg-gradient-to-br from-brand-800 via-brand-700 to-brand-teal p-5 text-white shadow-lift md:col-span-3 xl:col-span-2"
      >
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-10 h-40 w-40 rounded-full bg-emerald-300/20 blur-2xl" />
        <div className="relative flex items-center justify-between">
          <span className="flex items-center gap-2 text-[12.5px] font-semibold text-emerald-50/90">
            <HandCoins className="h-4 w-4" /> Monthly outflow
          </span>
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white/90 ring-1 ring-inset ring-white/20">
            Next run
          </span>
        </div>
        {loading || !outflow || !data ? (
          <div className="relative mt-5 h-10 w-40 rounded-md bg-white/15" />
        ) : (
          <div className="relative mt-4">
            <p className="tnum flex items-baseline gap-1.5 font-mono text-[38px] font-semibold leading-none tracking-[-0.03em]">
              <span className="text-[24px] text-emerald-100/90">₹</span>
              {outflow.amount}
              {outflow.unit && <span className="text-[18px] font-medium text-emerald-100/90">{outflow.unit}</span>}
            </p>
            <p className="tnum mt-2 font-mono text-[12.5px] text-emerald-50/80">{formatINR(data.monthly_outflow)} across all eligible accounts</p>
          </div>
        )}
      </motion.div>

      {items.map((k, i) => (
        <motion.div
          key={k.label}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.04 * (i + 1) }}
          className="rounded-xl2 border border-line bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-lift"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-ink-muted">{k.label}</span>
            <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg ring-1 ring-inset", toneCls[k.tone])}>{k.icon}</span>
          </div>
          {loading ? (
            <Skeleton className="mt-4 h-7 w-20" />
          ) : (
            <p className="tnum mt-3 font-mono text-[26px] font-semibold leading-none tracking-[-0.02em] text-ink">{k.value}</p>
          )}
          {"foot" in k && k.foot && !loading && <p className="mt-2 text-[12px] font-medium text-emerald-700">{k.foot}</p>}
        </motion.div>
      ))}
    </div>
  );
}

function StatusDonut({ data, coverage }: { data: PdaDashboard; coverage: number }) {
  const rows = mix(data).filter((r) => r.value > 0);
  const chartData = rows.length ? rows : [{ key: "none", label: "No data", value: 1, color: "#E2E8F0", description: "", tone: "slate" as const }];
  return (
    <div className="relative mx-auto h-[210px] w-[210px]">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={chartData}
            dataKey="value"
            nameKey="label"
            innerRadius={70}
            outerRadius={98}
            paddingAngle={rows.length > 1 ? 2.5 : 0}
            cornerRadius={6}
            stroke="none"
            startAngle={90}
            endAngle={-270}
            isAnimationActive
          >
            {chartData.map((r) => (
              <Cell key={r.key} fill={r.color} />
            ))}
          </Pie>
          <Tooltip
            cursor={false}
            contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", boxShadow: "0 12px 32px -12px rgba(15,23,42,.25)", fontSize: 12 }}
            formatter={(v) => formatNum(Number(v))}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="tnum font-mono text-[30px] font-semibold tracking-[-0.03em] text-ink">{Math.round(coverage * 100)}%</span>
        <span className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-ink-faint">ready to pay</span>
      </div>
    </div>
  );
}

function StackedBar({ data }: { data: PdaDashboard }) {
  const total = data.pensioners || 1;
  return (
    <div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
        {mix(data).map((s, i) => (
          <motion.div
            key={s.key}
            initial={{ width: 0 }}
            animate={{ width: `${(s.value / total) * 100}%` }}
            transition={{ duration: 0.8, delay: 0.1 * i, ease: [0.22, 1, 0.36, 1] }}
            style={{ background: s.color }}
            className="h-full first:rounded-l-full last:rounded-r-full"
          />
        ))}
      </div>
    </div>
  );
}

function LastRunCard({ data, loading }: { data: PdaDashboard | null; loading: boolean }) {
  const run = data?.last_run ?? null;
  return (
    <Card className="flex flex-col">
      <CardHeader
        icon={<Wallet className="h-4 w-4" />}
        title="Last disbursement run"
        subtitle="Eligible list is built only from valid certificates"
        action={
          <Link href="/disbursement" className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand-700 hover:text-brand-800">
            All runs <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      {loading ? (
        <div className="space-y-3 p-5">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-16" />
          <Skeleton className="h-10" />
        </div>
      ) : !run ? (
        <EmptyState
          icon={<CalendarRange className="h-5 w-5" />}
          title="No runs yet"
          description="Create the first monthly run to generate the list of pensioners eligible for payment."
          action={
            <Link href="/disbursement">
              <Button size="sm">Create a run</Button>
            </Link>
          }
        />
      ) : (
        <div className="flex flex-1 flex-col p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[20px] font-extrabold tracking-[-0.02em] text-ink">{monthLabel(run.month)}</p>
              <p className="text-[12.5px] text-ink-muted">
                Created {relative(run.created_at)} by {run.created_by}
              </p>
            </div>
            {run.status === "approved" ? <Badge tone="emerald">Approved</Badge> : <Badge tone="amber">Draft</Badge>}
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3">
            <Metric label="Eligible" value={formatNum(run.eligible_count)} />
            <Metric label="Held back" value={formatNum(run.held_count)} />
            <Metric label="Total" value={compactINR(run.total_amount)} />
          </div>
          <div className="mt-auto pt-5">
            <div className="rounded-xl border border-line-soft bg-slate-50/70 p-3 text-[12.5px] leading-relaxed text-ink-muted">
              Held accounts are excluded from the payment file but remain active — an officer releases them once a valid
              certificate is on record.
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-white p-3">
      <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-ink-faint">{label}</p>
      <p className="tnum mt-1 font-mono text-[18px] font-semibold text-ink">{value}</p>
    </div>
  );
}

function ActionList({
  title,
  subtitle,
  icon,
  rows,
  loading,
  href,
  emptyText,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  rows: PdaPensionerRow[];
  loading: boolean;
  href: string;
  emptyText: string;
}) {
  return (
    <Card>
      <CardHeader
        icon={icon}
        title={title}
        subtitle={subtitle}
        action={
          <Link href={href} className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand-700 hover:text-brand-800">
            View all <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      {loading ? (
        <div className="space-y-4 p-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-9" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState icon={<BadgeCheck className="h-5 w-5" />} title="All clear" description={emptyText} className="py-10" />
      ) : (
        <ul className="divide-y divide-line-soft">
          {rows.map((r) => {
            const d = daysUntil(r.certificate_valid_until);
            return (
              <li key={r.id} className="flex items-center gap-3 px-5 py-3 transition hover:bg-slate-50/70">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[12px] font-bold text-ink-soft">
                  {r.full_name
                    .split(" ")
                    .slice(0, 2)
                    .map((p) => p[0])
                    .join("")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold text-ink">{r.full_name}</p>
                  <p className="tnum truncate font-mono text-[11.5px] text-ink-muted">
                    PPO {r.ppo_number} · {r.district} · {r.age} yrs
                  </p>
                </div>
                <div className="text-right">
                  <LifeStatusBadge status={r.life_status} />
                  <p className="tnum mt-1 font-mono text-[11.5px] text-ink-faint">
                    {r.life_status === "expiring" && d !== null ? `in ${d} day${d === 1 ? "" : "s"}` : formatINR(r.monthly_amount)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

