import { cn } from "@/lib/utils";

/** Original abstract mark: a 24-spoke wheel whose spokes become a voice waveform. */
export function Emblem({ size = 36, className }: { size?: number; className?: string }) {
  const spokes = Array.from({ length: 24 });
  const heights = [5, 8, 11, 7, 13, 9, 6, 12, 8, 10, 5, 9, 12, 7, 11, 6, 9, 13, 8, 6, 10, 12, 7, 9];
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={cn("shrink-0", className)} aria-hidden>
      <defs>
        <linearGradient id="em-g" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F79BE" />
          <stop offset="0.55" stopColor="#3F6FB5" />
          <stop offset="1" stopColor="#E07B24" />
        </linearGradient>
        <radialGradient id="em-r" cx="32" cy="32" r="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1F4E9A" stopOpacity="0.35" />
          <stop offset="1" stopColor="#1F4E9A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="31" fill="url(#em-r)" />
      <circle cx="32" cy="32" r="29" fill="none" stroke="url(#em-g)" strokeWidth="1.5" strokeOpacity="0.9" />
      <circle cx="32" cy="32" r="8" fill="none" stroke="url(#em-g)" strokeWidth="1.6" />
      <circle cx="32" cy="32" r="2.6" fill="#1F4E9A" />
      {spokes.map((_, i) => {
        const a = (i / spokes.length) * Math.PI * 2;
        const inner = 11;
        const outer = inner + heights[i];
        return (
          <line
            key={i}
            x1={32 + Math.cos(a) * inner}
            y1={32 + Math.sin(a) * inner}
            x2={32 + Math.cos(a) * outer}
            y2={32 + Math.sin(a) * outer}
            stroke="url(#em-g)"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}

export function BrandLockup({ collapsed }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <Emblem size={36} />
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <p className="truncate font-display text-[15px] font-semibold tracking-tight text-slate-900">Pension Zinda Hai</p>
          <p className="truncate text-[10.5px] uppercase tracking-[0.16em] text-slate-500">Pension Department · National pilot</p>
        </div>
      )}
    </div>
  );
}
