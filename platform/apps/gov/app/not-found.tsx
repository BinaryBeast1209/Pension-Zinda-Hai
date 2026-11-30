import Link from "next/link";
import { Emblem } from "@/components/emblem";

export default function NotFound() {
  return (
    <div className="relative z-10 grid min-h-screen place-items-center px-6">
      <div className="text-center">
        <Emblem size={64} className="mx-auto" />
        <p className="label mt-6">404</p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-slate-900">This page isn’t in the registry</h1>
        <Link href="/dashboard" className="mt-6 inline-block text-sm text-indigo-700 hover:text-indigo-800">
          Back to the command centre →
        </Link>
      </div>
    </div>
  );
}
