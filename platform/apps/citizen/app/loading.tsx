import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div role="status" className="flex min-h-[60vh] items-center justify-center">
      <Loader2 className="h-10 w-10 animate-spin text-marigold-600" aria-hidden />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
