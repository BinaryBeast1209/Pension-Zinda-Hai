"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, ArrowUpRight, BadgeCheck, Clock, Gauge, Mic2, Users, ClipboardList, Radio } from "lucide-react";
import { REASON_LABELS, type DashboardStats } from "@pzh/api-client";
import { api } from "@/lib/api";
import { useCountUp, useQuery } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { ago, cn, fmtDate, fmtNum, LANGUAGE_LABEL } from "@/lib/utils";
import { Badge, Card, ErrorState, PageHeader, ProgressBar, Skeleton, StatusDot, Button } from "@/components/ui";
import { DecisionBadge } from "@/components/status";
import { useToast } from "@/components/toast";

const LANG_COLORS = ["#1F4E9A", "#E07B24", "#6E8FC9", "#138A4F"];

function Kpi({
  label,
  value,
  format = (n) => fmtNum(Math.round(n)),
  icon: Icon,
  hint,
  accent = "indigo",
  delay = 0,
}: {
  label: string;
  value: number;
  format?: (n: number) => string;
  icon: typeof Users;
  hint?: string;
  accent?: "indigo" | "cyan" | "emerald" | "amber" | "violet" | "rose";
  delay?: number;
}) {
  const v = useCountUp(value);
  const glow: Record<string, string> = {
    indigo: "from-indigo-500/25",
    cyan: "from-cyan-500/25",
    emerald: "from-emerald-500/25",
    amber: "from-amber-500/25",
    violet: "from-violet-500/25",
    rose: "from-rose-500/25",
  };
  const ic: Record<string, string> = {
    indigo: "text-indigo-700",
    cyan: "text-cyan-700",
    emerald: "text-emerald-700",
    amber: "text-amber-700",
    violet: "text-violet-700",
    rose: "text-rose-700",
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.45 }}
      className="glass group relative overflow-hidden p-5"
    >
      <div className={cn("pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br to-transparent blur-2xl transition group-hover:scale-125", glow[accent])} />
      <div className="relative flex items-start justify-between">
        <p className="label">{label}</p>
        <Icon className={cn("h-4 w-4", ic[accent])} />
      </div>
      <p className="num relative mt-4 text-[34px] font-semibold leading-none text-slate-900">{format(v)}</p>
      {hint && <p className="relative mt-2 text-xs text-slate-500">{hint}</p>}
    </motion.div>
  );
}

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-strong px-3 py-2 text-xs">
      {label && <p className="mb-1 font-medium text-slate-900">{label}</p>}
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-slate-700">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span className="capitalize">{p.name}</span>
          <span className="num ml-auto pl-4 text-slate-900">{fmtNum(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const { officer } = useAuth();
  const { data, error, loading, reload } = useQuery<DashboardStats>(() => api.gov.dashboard(), [], { interval: 10000 });
  const toast = useToast();
  const [wsLive, setWsLive] = useState(false);
  const [lastEvent, setLastEvent] = useState<string | null>(null);

  useEffect(() => {
    const base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/^http/, "ws");
    let ws: WebSocket | null = null;
    let alive = true;
    try {
      const token = typeof window !== "undefined" ? window.localStorage.getItem("pzh_gov_token") ?? "" : "";
      ws = new WebSocket(`${base}/api/v1/events/ws?token=${encodeURIComponent(token)}`);
      ws.onopen = () => alive && setWsLive(true);
      ws.onclose = () => alive && setWsLive(false);
      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data);
          if (parsed?.type) setLastEvent(parsed.type);
          const d = parsed?.data ?? {};
          if (parsed?.type === "session.completed") {
            const tone = d.decision === "verified" ? "success" : d.decision === "review" ? "warning" : "info";
            toast({
              tone,
              title: d.decision === "verified" ? "Pensioner verified" : d.decision === "review" ? "Sent to human review" : "Call will be retried",
              description: d.certificate_number ? `Certificate ${d.certificate_number} issued just now` : "A verification call just finished",
            });
          } else if (parsed?.type === "session.started") {
            toast({ tone: "info", title: "Live call started", description: `Channel: ${String(d.channel ?? "phone").replace("_", " ")}` });
          } else if (parsed?.type === "case.opened") {
            toast({ tone: "warning", title: "New case in the review queue", description: d.priority === "high" ? "High priority" : "Normal priority" });
          }
        } catch {
          /* ignore */
        }
        reload();
      };
    } catch {
      setWsLive(false);
    }
    return () => {
      alive = false;
      ws?.close();
    };
  }, [reload, toast]);

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  const d = data;
  const daily = (d?.daily ?? []).map((x) => ({ ...x, label: fmtDate(x.date, "d MMM") }));
  const reasons = (d?.reason_breakdown ?? []).slice(0, 7).map((r) => ({ name: REASON_LABELS[r.code] ?? r.code, count: r.count }));
  const coverage = d && d.total_pensioners ? d.verified_this_cycle / d.total_pensioners : 0;

  return (
    <div>
      <PageHeader
        eyebrow={d ? `Cycle ${d.cycle}` : "Overview"}
        title={
          <>
            {greet}, <span className="text-gradient">{officer?.name.split(" ")[0]}</span>
          </>
        }
        description="Live view of voice-based life certificate verification across the pilot."
        actions={
          <>
            <Badge tone="emerald" dot pulse>
              {wsLive ? (lastEvent ? `Live · ${lastEvent}` : "Live · WebSocket connected") : "Live · refreshing"}
            </Badge>
            <Link href="/calls">
              <Button variant="primary" icon={<Radio className="h-4 w-4" />}>
                Open call console
              </Button>
            </Link>
          </>
        }
      />

      {loading && !d ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="glass h-[132px] p-5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-6 h-9 w-28" />
            </div>
          ))}
        </div>
      ) : d ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
          <Kpi label="Pensioners" value={d.total_pensioners} icon={Users} hint="In pilot registry" delay={0} />
          <Kpi label="Voice enrolled" value={d.enrolled} icon={Mic2} accent="violet" hint={`${Math.round((d.enrolled / Math.max(1, d.total_pensioners)) * 100)}% of registry`} delay={0.04} />
          <Kpi label="Verified this cycle" value={d.verified_this_cycle} icon={BadgeCheck} accent="emerald" hint={`${(coverage * 100).toFixed(1)}% coverage`} delay={0.08} />
          <Kpi label="Pending review" value={d.pending_review} icon={ClipboardList} accent="amber" hint={`${fmtNum(d.attention)} need attention`} delay={0.12} />
          <Kpi label="Auto-verify rate" value={d.auto_verify_rate * 100} format={(n) => `${n.toFixed(1)}%`} icon={Gauge} accent="cyan" hint="Target ≥ 85%" delay={0.16} />
          <Kpi label="Avg call" value={d.avg_call_seconds} format={(n) => `${Math.round(n)}s`} icon={Clock} accent="indigo" hint="Target < 180s" delay={0.2} />
        </div>
      ) : null}

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card
          className="xl:col-span-2"
          title="Verification throughput"
          subtitle="Daily outcomes over the current cycle"
          icon={<Activity className="h-4 w-4" />}
          action={
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-400" />Verified</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" />Review</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-400" />Failed</span>
            </div>
          }
        >
          <div className="h-[300px]">
            {d ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={daily} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gV" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#138A4F" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="#138A4F" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gR" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#C98A0B" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#C98A0B" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gF" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#C8323F" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#C8323F" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(15, 23, 42, 0.05)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: "#64748B", fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={20} />
                  <YAxis tick={{ fill: "#64748B", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} cursor={{ stroke: "rgba(15, 23, 42, 0.15)" }} />
                  <Area type="monotone" dataKey="verified" stroke="#138A4F" strokeWidth={2} fill="url(#gV)" />
                  <Area type="monotone" dataKey="review" stroke="#C98A0B" strokeWidth={2} fill="url(#gR)" />
                  <Area type="monotone" dataKey="failed" stroke="#C8323F" strokeWidth={2} fill="url(#gF)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <Skeleton className="h-full" />
            )}
          </div>
        </Card>

        <Card title="Language mix" subtitle="Enrolled vs verified by language" icon={<Mic2 className="h-4 w-4" />}>
          {d ? (
            <div className="flex flex-col items-center">
              <div className="relative h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={d.by_language} dataKey="count" nameKey="language" innerRadius={62} outerRadius={86} paddingAngle={3} stroke="none">
                      {d.by_language.map((_, i) => (
                        <Cell key={i} fill={LANG_COLORS[i % LANG_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                  <div>
                    <p className="num text-2xl font-semibold text-slate-900">{d.by_language.length}</p>
                    <p className="label">languages</p>
                  </div>
                </div>
              </div>
              <div className="mt-3 w-full space-y-3">
                {d.by_language.map((l, i) => (
                  <div key={l.language} className="flex items-center gap-3">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: LANG_COLORS[i % LANG_COLORS.length] }} />
                    <span className="w-20 text-[13px] text-slate-700">{LANGUAGE_LABEL[l.language]}</span>
                    <ProgressBar value={l.count ? l.verified / l.count : 0} className="flex-1" />
                    <span className="num w-20 text-right text-xs text-slate-600">
                      {fmtNum(l.verified)}/{fmtNum(l.count)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <Skeleton className="h-[300px]" />
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card title="District coverage" subtitle="Share of pensioners verified this cycle">
          {d ? (
            <div className="space-y-4">
              {d.by_district.slice(0, 8).map((x) => {
                const r = x.total ? x.verified / x.total : 0;
                return (
                  <div key={x.district}>
                    <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
                      <span className="text-slate-800">{x.district}</span>
                      <span className="num text-slate-600">
                        {(r * 100).toFixed(0)}% <span className="text-slate-400">· {fmtNum(x.total)}</span>
                      </span>
                    </div>
                    <ProgressBar value={r} tone={r > 0.7 ? "emerald" : r > 0.4 ? "brand" : "amber"} />
                  </div>
                );
              })}
              {d.by_district.length === 0 && <p className="text-sm text-slate-500">No district data yet.</p>}
            </div>
          ) : (
            <Skeleton className="h-64" />
          )}
        </Card>

        <Card title="Why calls go to review" subtitle="Top reason codes this cycle">
          <div className="h-[290px]">
            {d ? (
              reasons.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reasons} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gBar" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#1F4E9A" />
                        <stop offset="100%" stopColor="#E07B24" />
                      </linearGradient>
                    </defs>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="name" width={150} tick={{ fill: "#94A3B8", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(15, 23, 42, 0.03)" }} />
                    <Bar dataKey="count" fill="url(#gBar)" radius={[0, 6, 6, 0]} barSize={14} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-slate-500">No flagged calls yet — great start.</p>
              )
            ) : (
              <Skeleton className="h-full" />
            )}
          </div>
        </Card>

        <Card
          title="Live verifications"
          subtitle="Most recent calls"
          action={
            <Link href="/calls" className="flex items-center gap-1 text-xs text-indigo-700 hover:text-indigo-800">
              All <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          }
          bodyClassName="p-0"
        >
          <ul className="max-h-[330px] divide-y divide-slate-200 overflow-y-auto">
            {(d?.recent ?? []).map((s, i) => (
              <motion.li
                key={s.id}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.03 }}
                className="flex items-center gap-3 px-5 py-3"
              >
                <StatusDot
                  tone={s.status === "in_progress" ? "cyan" : s.decision === "verified" ? "emerald" : s.decision === "review" ? "amber" : "rose"}
                  pulse={s.status === "in_progress"}
                />
                <div className="min-w-0 flex-1">
                  <Link href={`/pensioners/${s.pensioner_id}`} className="block truncate text-[13px] font-medium text-slate-900 hover:text-indigo-800">
                    {s.pensioner_name}
                  </Link>
                  <p className="text-[11.5px] text-slate-500">
                    {ago(s.started_at)} · {s.duration_s ? `${Math.round(s.duration_s)}s` : "live"} · <span className="uppercase">{s.language}</span>
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <DecisionBadge decision={s.decision} />
                  {s.scores.combined !== null && <span className="num text-[11px] text-slate-500">score {(s.scores.combined * 100).toFixed(0)}</span>}
                </div>
              </motion.li>
            ))}
            {d && d.recent.length === 0 && <li className="px-5 py-10 text-center text-sm text-slate-500">No calls yet this cycle.</li>}
            {!d && (
              <li className="space-y-3 p-5">
                <Skeleton />
                <Skeleton />
                <Skeleton />
              </li>
            )}
          </ul>
        </Card>
      </div>

    </div>
  );
}
