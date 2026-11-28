"use client";

import { CheckCircle2, Clock3, Hourglass, PhoneMissed, RotateCcw } from "lucide-react";
import type { VerificationSession } from "@pzh/api-client";
import { useLang } from "@/lib/providers";
import { cn, formatDateTime } from "@/lib/utils";
import type { TKey } from "@/lib/i18n";

const styles = {
  verified: { icon: CheckCircle2, cls: "bg-leaf-100 text-leaf-700" },
  review: { icon: Hourglass, cls: "bg-calm-100 text-calm-700" },
  retry: { icon: RotateCcw, cls: "bg-marigold-100 text-marigold-800" },
  failed: { icon: PhoneMissed, cls: "bg-stone-200 text-stone-700" },
  progress: { icon: Clock3, cls: "bg-stone-100 text-stone-600" },
} as const;

export function SessionTimeline({ sessions, emptyLabel }: { sessions: VerificationSession[]; emptyLabel: string }) {
  const { t, lang } = useLang();
  if (!sessions.length) return <p className="py-6 text-lg text-ink-mute">{emptyLabel}</p>;

  return (
    <ol className="relative space-y-2">
      {sessions.map((s, i) => {
        const key = (s.decision ?? "progress") as keyof typeof styles;
        const st = styles[key] ?? styles.progress;
        const Icon = st.icon;
        return (
          <li key={s.id} className="relative flex gap-4 py-3">
            {i < sessions.length - 1 && (
              <span className="absolute left-[27px] top-[64px] h-[calc(100%-40px)] w-[2px] bg-marigold-100" aria-hidden />
            )}
            <span className={cn("grid h-14 w-14 shrink-0 place-items-center rounded-2xl", st.cls)}>
              <Icon className="h-7 w-7" aria-hidden />
            </span>
            <div className="min-w-0 pt-1">
              <p className="text-lg font-bold">{t(`decision.${key}` as TKey)}</p>
              <p className="text-base text-ink-mute">
                {formatDateTime(s.started_at, lang)}
                {s.duration_s ? ` · ${t("common.seconds", { n: Math.round(s.duration_s) })}` : ""}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
