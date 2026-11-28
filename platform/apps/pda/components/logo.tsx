import { cn } from "@/lib/cn";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex h-8 w-8 items-center justify-center overflow-hidden rounded-[10px] bg-gradient-to-br from-brand-700 to-brand-teal shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_4px_10px_-4px_rgba(4,120,87,0.6)]",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" aria-hidden>
        <path
          d="M12 2.8l2.1 1.5 2.6-.2 1 2.4 2.2 1.4-.6 2.5.9 2.4-1.9 1.8-.3 2.6-2.6.6-1.6 2.1-2.5-.9-2.5.9-1.6-2.1-2.6-.6-.3-2.6L2.4 13l.9-2.4-.6-2.5 2.2-1.4 1-2.4 2.6.2L12 2.8z"
          fill="rgba(255,255,255,0.18)"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="0.8"
        />
        <path d="M8.2 12.3l2.5 2.5 5-5.2" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="leading-none">
        <span className="block text-[14px] font-extrabold tracking-[-0.02em] text-ink">Pension Zinda Hai</span>
        <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
          Disbursing Agency
        </span>
      </span>
    </span>
  );
}
