import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatDistanceToNowStrict, format, parseISO, differenceInMinutes } from "date-fns";
import type { Language, Role } from "@pzh/api-client";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function safeDate(iso?: string | null): Date | null {
  if (!iso) return null;
  try {
    const d = parseISO(iso);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

export function fmtDate(iso?: string | null, pattern = "d MMM yyyy") {
  const d = safeDate(iso);
  return d ? format(d, pattern) : "—";
}

export function fmtDateTime(iso?: string | null) {
  return fmtDate(iso, "d MMM yyyy, HH:mm");
}

export function ago(iso?: string | null) {
  const d = safeDate(iso);
  return d ? `${formatDistanceToNowStrict(d)} ago` : "—";
}

export function minutesUntil(iso?: string | null) {
  const d = safeDate(iso);
  return d ? differenceInMinutes(d, new Date()) : 0;
}

export function fmtNum(n?: number | null) {
  if (n === undefined || n === null || isNaN(n)) return "—";
  return new Intl.NumberFormat("en-IN").format(n);
}

export function fmtINR(n?: number | null) {
  if (n === undefined || n === null) return "—";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}

export function pct(n?: number | null, digits = 0) {
  if (n === undefined || n === null || isNaN(n)) return "—";
  return `${(n * 100).toFixed(digits)}%`;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export const LANGUAGE_LABEL: Record<Language, string> = {
  hi: "Hindi",
  ta: "Tamil",
  te: "Telugu",
  kn: "Kannada",
  ml: "Malayalam",
  mr: "Marathi",
  bn: "Bengali",
  en: "English",
};

export const LANGUAGE_NATIVE: Record<Language, string> = {
  hi: "हिन्दी",
  ta: "தமிழ்",
  te: "తెలుగు",
  kn: "ಕನ್ನಡ",
  ml: "മലയാളം",
  mr: "मराठी",
  bn: "বাংলা",
  en: "English",
};

/** Call languages in the order shown in pickers. */
export const CALL_LANGUAGES: Language[] = ["hi", "ta", "te", "kn", "ml", "mr", "bn", "en"];

/** Districts in the national pilot, grouped by state (matches the demo data). */
export const STATE_DISTRICTS: Record<string, string[]> = {
  "Tamil Nadu": ["Chennai", "Madurai", "Coimbatore", "Tiruchirappalli", "Salem"],
  Karnataka: ["Bengaluru Urban", "Mysuru", "Belagavi", "Dharwad", "Kalaburagi"],
  Kerala: ["Thiruvananthapuram", "Ernakulam", "Kozhikode", "Thrissur"],
  Maharashtra: ["Pune", "Mumbai Suburban", "Nagpur", "Nashik", "Aurangabad"],
  "West Bengal": ["Kolkata", "Howrah", "Murshidabad", "Darjeeling"],
  "Uttar Pradesh": ["Lucknow", "Varanasi", "Prayagraj", "Agra"],
  Telangana: ["Hyderabad", "Warangal", "Karimnagar"],
  "Andhra Pradesh": ["Visakhapatnam", "Guntur", "Tirupati"],
  Delhi: ["New Delhi", "South Delhi"],
};
export const DISTRICTS: string[] = Object.values(STATE_DISTRICTS).flat();

export const ROLE_LABEL: Record<Role, string> = {
  L1_OPERATOR: "L1 · Operator",
  L2_OFFICER: "L2 · Officer",
  L3_MANAGER: "L3 · Manager",
  PDA_OFFICER: "PDA Officer",
};

export const ROLE_RANK: Record<Role, number> = {
  L1_OPERATOR: 1,
  L2_OFFICER: 2,
  L3_MANAGER: 3,
  PDA_OFFICER: 0,
};

export function hasRole(role: Role | undefined, min: Role) {
  if (!role) return false;
  return ROLE_RANK[role] >= ROLE_RANK[min];
}

export function truncHash(h?: string | null, n = 8) {
  if (!h) return "—";
  return h.length > n * 2 ? `${h.slice(0, n)}…${h.slice(-4)}` : h;
}

export function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
