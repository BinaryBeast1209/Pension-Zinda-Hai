import { cn } from "@/lib/cn";
import type { PdaPensionerRow } from "@pzh/api-client";

export type Tone = "emerald" | "amber" | "rose" | "slate" | "sky" | "violet";

const tones: Record<Tone, { box: string; dot: string }> = {
  emerald: { box: "bg-emerald-50 text-emerald-800 ring-emerald-200/70", dot: "bg-emerald-500" },
  amber: { box: "bg-amber-50 text-amber-800 ring-amber-200/80", dot: "bg-amber-500" },
  rose: { box: "bg-rose-50 text-rose-700 ring-rose-200/80", dot: "bg-rose-500" },
  slate: { box: "bg-slate-100 text-slate-700 ring-slate-200", dot: "bg-slate-400" },
  sky: { box: "bg-sky-50 text-sky-800 ring-sky-200/80", dot: "bg-sky-500" },
  violet: { box: "bg-violet-50 text-violet-800 ring-violet-200/80", dot: "bg-violet-500" },
};

export function Badge({
  tone = "slate",
  dot = true,
  className,
  children,
}: {
  tone?: Tone;
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const t = tones[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold ring-1 ring-inset",
        t.box,
        className,
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", t.dot)} />}
      {children}
    </span>
  );
}

export const LIFE_STATUS: Record<
  PdaPensionerRow["life_status"],
  { label: string; tone: Tone; description: string; color: string }
> = {
  valid: { label: "Valid", tone: "emerald", description: "Life certificate valid for this cycle", color: "#10B981" },
  expiring: { label: "Expiring", tone: "amber", description: "Certificate expires within 30 days", color: "#F59E0B" },
  missing: { label: "Missing", tone: "rose", description: "No valid certificate on file", color: "#F43F5E" },
  hold: { label: "On hold", tone: "violet", description: "Disbursement paused by an officer", color: "#8B5CF6" },
  deceased: { label: "Deceased", tone: "slate", description: "Reported deceased", color: "#94A3B8" },
};

export function LifeStatusBadge({ status }: { status: PdaPensionerRow["life_status"] }) {
  const s = LIFE_STATUS[status];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}
