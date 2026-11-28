"use client";

import { createContext, useContext } from "react";
import type { Officer } from "@pzh/api-client";

export interface SessionValue {
  user: Officer;
  signOut: () => void;
}

export const SessionContext = createContext<SessionValue | null>(null);

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside the console layout");
  return ctx;
}
