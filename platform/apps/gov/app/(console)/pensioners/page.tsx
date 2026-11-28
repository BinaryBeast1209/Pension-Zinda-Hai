"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Filter, Mic2, Search, UserPlus, Users } from "lucide-react";
import type { Paged, Pensioner, PensionerStatus } from "@pzh/api-client";
import { api } from "@/lib/api";
import { useDebounced, useQuery } from "@/lib/hooks";
import { ago, fmtDate, fmtINR } from "@/lib/utils";
import { Avatar, Button, Card, EmptyState, ErrorState, Input, PageHeader, Pagination, Select, TableSkeleton, Tabs, tableCls } from "@/components/ui";
import { LanguageBadge, PensionerStatusBadge } from "@/components/status";

const STATUS_TABS: { value: PensionerStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "registered", label: "Registered" },
  { value: "enrolled", label: "Enrolled" },
  { value: "verified", label: "Verified" },
  { value: "review", label: "In review" },
  { value: "attention", label: "Attention" },
];

const DISTRICTS = ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Tirunelveli", "Vellore", "Erode", "Thanjavur"];

export default function PensionersPage() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 300);
  const [status, setStatus] = useState<PensionerStatus | "all">("all");
  const [district, setDistrict] = useState("");
  const [page, setPage] = useState(1);
  const size = 15;

  const { data, error, loading, reload } = useQuery<Paged<Pensioner>>(
    () => api.gov.pensioners({ q: dq || undefined, status: status === "all" ? undefined : status, district: district || undefined, page, size }),
    [dq, status, district, page]
  );

  return (
    <div>
      <PageHeader
        eyebrow="Registry"
        title="Pensioners"
        description="Every pensioner in the pilot registry, their enrolment state and certificate validity."
        actions={
          <Link href="/pensioners/new">
            <Button variant="primary" icon={<UserPlus className="h-4 w-4" />}>
              Register pensioner
            </Button>
          </Link>
        }
      />

      <Card bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 lg:flex-row lg:items-center">
          <Tabs
            layoutId="pens-tabs"
            tabs={STATUS_TABS}
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
          />
          <div className="flex flex-1 items-center gap-3 lg:justify-end">
            <Input
              className="lg:w-80"
              placeholder="Name, PPO number or phone"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              leading={<Search className="h-4 w-4" />}
            />
            <div className="relative">
              <Filter className="pointer-events-none absolute left-3 top-1/2 z-[1] h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Select
                className="w-48 pl-9"
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All districts</option>
                {DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>

        {error && !data ? (
          <div className="p-5">
            <ErrorState message={error} onRetry={reload} />
          </div>
        ) : loading && !data ? (
          <TableSkeleton rows={8} cols={6} />
        ) : data && data.items.length === 0 ? (
          <EmptyState
            title="No pensioners found"
            description="Try a different search or filter, or register a new pensioner."
            icon={<Users className="h-3.5 w-3.5" />}
            action={
              <Link href="/pensioners/new">
                <Button variant="primary" size="sm" icon={<UserPlus className="h-4 w-4" />}>
                  Register pensioner
                </Button>
              </Link>
            }
          />
        ) : (
          <div className={tableCls.wrap}>
            <table className={tableCls.table}>
              <thead>
                <tr>
                  <th className={tableCls.th}>Pensioner</th>
                  <th className={tableCls.th}>PPO</th>
                  <th className={tableCls.th}>Language</th>
                  <th className={tableCls.th}>District</th>
                  <th className={tableCls.th}>Monthly</th>
                  <th className={tableCls.th}>Status</th>
                  <th className={tableCls.th}>Certificate</th>
                </tr>
              </thead>
              <tbody className={loading ? "opacity-60 transition" : "transition"}>
                {data?.items.map((p) => (
                  <tr key={p.id} className={`${tableCls.tr} cursor-pointer`} onClick={() => router.push(`/pensioners/${p.id}`)}>
                    <td className={tableCls.td}>
                      <div className="flex items-center gap-3">
                        <Avatar name={p.full_name} size={34} />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-white group-hover:text-indigo-200">{p.full_name}</p>
                          <p className="truncate text-xs text-slate-500">
                            {p.full_name_native ? `${p.full_name_native} · ` : ""}
                            {p.age} yrs · {p.gender}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className={`${tableCls.td} font-mono text-xs`}>{p.ppo_number}</td>
                    <td className={tableCls.td}>
                      <LanguageBadge language={p.language} />
                    </td>
                    <td className={tableCls.td}>{p.district}</td>
                    <td className={`${tableCls.td} num`}>{fmtINR(p.monthly_amount)}</td>
                    <td className={tableCls.td}>
                      <div className="flex items-center gap-2">
                        <PensionerStatusBadge status={p.status} />
                        {p.voiceprint_active && <Mic2 className="h-3.5 w-3.5 text-violet-300" aria-label="Voiceprint active" />}
                      </div>
                    </td>
                    <td className={tableCls.td}>
                      {p.certificate_valid_until ? (
                        <div>
                          <p className="text-[13px] text-slate-200">Valid to {fmtDate(p.certificate_valid_until)}</p>
                          <p className="text-[11.5px] text-slate-500">Verified {ago(p.last_verified_at)}</p>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-600">None this cycle</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && data.total > 0 && <Pagination page={page} size={size} total={data.total} onPage={setPage} />}
      </Card>
    </div>
  );
}
