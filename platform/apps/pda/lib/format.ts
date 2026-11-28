import { format, formatDistanceToNowStrict, isValid, parseISO } from "date-fns";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("en-IN");

/** ₹12,34,567 */
export function formatINR(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return inr.format(value);
}

/** 12,34,567 */
export function formatNum(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return num.format(value);
}

/** ₹4.52 Cr · ₹18.3 L · ₹9,500 */
export function compactINR(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const abs = Math.abs(value);
  if (abs >= 1e7) return `₹${trim(value / 1e7)} Cr`;
  if (abs >= 1e5) return `₹${trim(value / 1e5)} L`;
  return formatINR(value);
}

export function lakhCrore(value: number): { amount: string; unit: string } {
  const abs = Math.abs(value);
  if (abs >= 1e7) return { amount: trim(value / 1e7), unit: "Cr" };
  if (abs >= 1e5) return { amount: trim(value / 1e5), unit: "L" };
  return { amount: num.format(value), unit: "" };
}

function trim(n: number) {
  return n.toFixed(n >= 100 ? 1 : 2).replace(/\.?0+$/, "");
}

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const d = typeof value === "string" ? parseISO(value) : value;
  return isValid(d) ? d : null;
}

export function formatDate(value: string | Date | null | undefined, pattern = "d MMM yyyy"): string {
  const d = toDate(value);
  return d ? format(d, pattern) : "—";
}

export function formatDateTime(value: string | Date | null | undefined): string {
  return formatDate(value, "d MMM yyyy, h:mm a");
}

export function relative(value: string | Date | null | undefined): string {
  const d = toDate(value);
  return d ? `${formatDistanceToNowStrict(d)} ${d.getTime() > Date.now() ? "from now" : "ago"}` : "—";
}

export function daysUntil(value: string | null | undefined): number | null {
  const d = toDate(value);
  if (!d) return null;
  return Math.ceil((d.getTime() - Date.now()) / 86_400_000);
}

export function monthLabel(month: string): string {
  // "2026-12" -> "December 2026"
  const d = toDate(`${month}-01`);
  return d ? format(d, "MMMM yyyy") : month;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
