"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Officer } from "@pzh/api-client";
import { api, OFFICER_KEY, TOKEN_KEY } from "./api";

interface AuthCtx {
  officer: Officer | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<Officer>;
  logout: () => void;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [officer, setOfficer] = useState<Officer | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = window.localStorage.getItem(TOKEN_KEY);
    const cached = window.localStorage.getItem(OFFICER_KEY);
    if (cached) {
      try {
        setOfficer(JSON.parse(cached) as Officer);
      } catch {
        /* ignore */
      }
    }
    if (!token) {
      setReady(true);
      return;
    }
    api.auth
      .me()
      .then((o) => {
        setOfficer(o);
        window.localStorage.setItem(OFFICER_KEY, JSON.stringify(o));
      })
      .catch(() => {
        window.localStorage.removeItem(TOKEN_KEY);
        window.localStorage.removeItem(OFFICER_KEY);
        setOfficer(null);
      })
      .finally(() => setReady(true));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.auth.officerLogin(email, password);
    if (res.user.role === "PDA_OFFICER") {
      throw new Error("This account belongs to a disbursing agency. Please use the PDA portal.");
    }
    window.localStorage.setItem(TOKEN_KEY, res.access_token);
    window.localStorage.setItem(OFFICER_KEY, JSON.stringify(res.user));
    setOfficer(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(OFFICER_KEY);
    setOfficer(null);
    window.location.href = "/login";
  }, []);

  const value = useMemo(() => ({ officer, ready, login, logout }), [officer, ready, login, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used within AuthProvider");
  return c;
}
