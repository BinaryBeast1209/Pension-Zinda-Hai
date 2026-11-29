import Link from "next/link";
import { cn } from "@/lib/utils";

/** Emblem-free service mark: a navy seal with voice bars and a thin tricolour ring. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("h-11 w-11", className)} aria-hidden>
      <defs>
        <linearGradient id="pzh-navy" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1B4F8C" />
          <stop offset="100%" stopColor="#0F2F57" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="23" fill="#fff" />
      <path d="M24 1a23 23 0 0 1 19.9 11.5" stroke="#FF9933" strokeWidth="2.5" fill="none" />
      <path d="M43.9 12.5a23 23 0 0 1 0 23" stroke="#C3CEDB" strokeWidth="2.5" fill="none" />
      <path d="M43.9 35.5A23 23 0 0 1 24 47" stroke="#138808" strokeWidth="2.5" fill="none" />
      <path d="M24 47A23 23 0 0 1 24 1" stroke="#153F72" strokeWidth="2.5" fill="none" />
      <circle cx="24" cy="24" r="18.5" fill="url(#pzh-navy)" />
      {[13.5, 18.75, 24, 29.25, 34.5].map((x, i) => {
        const h = [8, 15, 21, 15, 8][i];
        return <rect key={x} x={x - 1.6} y={24 - h / 2} width="3.2" height={h} rx="1.6" fill="#fff" />;
      })}
    </svg>
  );
}

export function Logo({ name, sub, href = "/" }: { name: string; sub?: string; href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-lg" aria-label={name}>
      <LogoMark className="h-12 w-12 shrink-0 sm:h-14 sm:w-14" />
      <span className="leading-tight">
        <span className="block font-display text-xl font-extrabold tracking-tight text-navy-800 sm:text-2xl">{name}</span>
        {sub && <span className="hidden text-sm font-medium text-ink-soft sm:block">{sub}</span>}
      </span>
    </Link>
  );
}
