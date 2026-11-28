"use client";

import { Timer } from "lucide-react";
import { useNow } from "@/lib/hooks";
import { minutesUntil } from "@/lib/utils";
import { Badge } from "./ui";

export function SlaBadge({ due, resolved }: { due: string; resolved?: boolean }) {
  useNow(30000);
  if (resolved) return <Badge tone="slate">Closed</Badge>;
  const mins = minutesUntil(due);
  const overdue = mins < 0;
  const abs = Math.abs(mins);
  const label = abs >= 60 ? `${Math.floor(abs / 60)}h ${abs % 60}m` : `${abs}m`;
  const tone = overdue || mins < 240 ? "rose" : mins < 720 ? "amber" : "emerald";
  return (
    <Badge tone={tone} dot pulse={tone === "rose"}>
      <Timer className="h-3 w-3" />
      {overdue ? `${label} overdue` : `${label} left`}
    </Badge>
  );
}
