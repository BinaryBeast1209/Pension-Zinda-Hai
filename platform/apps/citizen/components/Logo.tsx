import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("h-11 w-11", className)} aria-hidden>
      <defs>
        <linearGradient id="pzh-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FBB424" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill="url(#pzh-g)" />
      {[10, 16, 22, 28, 34].map((x, i) => {
        const h = [10, 20, 28, 18, 12][i];
        return <rect key={x} x={x + 1} y={24 - h / 2} width="3.5" height={h} rx="1.75" fill="white" opacity={i === 2 ? 1 : 0.9} />;
      })}
    </svg>
  );
}

export function Logo({ name, href = "/" }: { name: string; href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-2xl" aria-label={name}>
      <LogoMark />
      <span className="text-xl font-extrabold tracking-tight text-ink">{name}</span>
    </Link>
  );
}
