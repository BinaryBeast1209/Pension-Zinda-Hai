import { cn } from "@/lib/cn";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      <div className="relative mb-4">
        <div className="absolute inset-0 -m-3 rounded-full bg-brand-100/50 blur-xl" />
        <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-white text-brand-700 shadow-card">
          {icon}
        </div>
      </div>
      <h4 className="text-[15px] font-semibold text-ink">{title}</h4>
      {description && <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-ink-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="rounded-full bg-rose-50 px-3 py-1 text-[12px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
        Couldn’t load data
      </div>
      <p className="max-w-md text-sm text-ink-muted">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="text-sm font-semibold text-brand-700 hover:text-brand-800">
          Try again
        </button>
      )}
    </div>
  );
}
