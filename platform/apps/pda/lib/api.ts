"use client";

import { createApi, type Officer } from "@pzh/api-client";

export const TOKEN_KEY = "pzh_pda_token";
export const USER_KEY = "pzh_pda_user";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): Officer | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as Officer) : null;
  } catch {
    return null;
  }
}

export function storeSession(token: string, user: Officer) {
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    /* storage unavailable */
  }
}

export function clearSession() {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
  } catch {
    /* ignore */
  }
}

export const api = createApi({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000",
  getToken,
  onUnauthorized: () => {
    if (typeof window === "undefined") return;
    clearSession();
    if (!window.location.pathname.startsWith("/login")) {
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
    }
  },
});

export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message || "Something went wrong";
  return "Something went wrong";
}
