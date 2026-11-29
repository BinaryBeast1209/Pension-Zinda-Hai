"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Language, Pensioner } from "@pzh/api-client";
import { translate, type TKey } from "./i18n";
import { TOKEN_KEY } from "./api";

/* ---------------- Language ---------------- */

const LANG_KEY = "pzh_citizen_lang";

interface LangCtx {
  lang: Language;
  setLang: (l: Language) => void;
  t: (key: TKey, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LangCtx | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANG_KEY) as Language | null;
      if (saved && ["en", "hi", "ta", "te", "kn", "ml", "mr", "bn"].includes(saved)) setLangState(saved);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Language) => {
    setLangState(l);
    try {
      window.localStorage.setItem(LANG_KEY, l);
    } catch {
      /* ignore */
    }
  }, []);

  const t = useCallback((key: TKey, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLang must be used inside LanguageProvider");
  return ctx;
}

/** Shorthand: `const t = useT();` */
export function useT() {
  return useLang().t;
}

/* ---------------- Auth ---------------- */

const USER_KEY = "pzh_citizen_user";

interface AuthCtx {
  ready: boolean;
  token: string | null;
  user: Pensioner | null;
  signIn: (token: string, user: Pensioner) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<Pensioner | null>(null);

  useEffect(() => {
    try {
      setToken(window.localStorage.getItem(TOKEN_KEY));
      const raw = window.localStorage.getItem(USER_KEY);
      if (raw) setUser(JSON.parse(raw) as Pensioner);
    } catch {
      /* ignore */
    }
    setReady(true);

    const onUnauthorized = () => {
      setToken(null);
      setUser(null);
      try {
        window.localStorage.removeItem(USER_KEY);
      } catch {
        /* ignore */
      }
    };
    window.addEventListener("pzh:unauthorized", onUnauthorized);
    return () => window.removeEventListener("pzh:unauthorized", onUnauthorized);
  }, []);

  const signIn = useCallback((tk: string, u: Pensioner) => {
    setToken(tk);
    setUser(u);
    try {
      window.localStorage.setItem(TOKEN_KEY, tk);
      window.localStorage.setItem(USER_KEY, JSON.stringify(u));
    } catch {
      /* ignore */
    }
  }, []);

  const signOut = useCallback(() => {
    setToken(null);
    setUser(null);
    try {
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(USER_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo(() => ({ ready, token, user, signIn, signOut }), [ready, token, user, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <LanguageProvider>
      <AuthProvider>{children}</AuthProvider>
    </LanguageProvider>
  );
}
