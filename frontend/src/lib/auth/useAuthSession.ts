"use client";

import { useCallback, useEffect, useState } from "react";
import { API_URL } from "@/src/lib/config";

// ---------------------------------------------------------------------------
// Shared session hook for every portal. Owns the persisted session, and the
// login / logout lifecycle against the shared /auth API. Registration, recovery
// and password reset live in AuthShell; this hook is what portals keep around.
// ---------------------------------------------------------------------------

export type AuthRole = "VALIDATOR" | "ISSUER" | "USER";

export interface AuthSession {
  token: string;
  username: string;
  role: AuthRole;
  profile: Record<string, string>;
  pramaanId: string; // the account's public PRAMAAN ID — the only identity ever shown to the user
  address: string; // internal on-chain correlation value ONLY — never render/label this in the UI
}

export function useAuthSession(storageKey: string) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey) || sessionStorage.getItem(storageKey);
      if (raw) setSession(JSON.parse(raw));
    } catch {
      /* ignore malformed session */
    }
    setReady(true);
  }, [storageKey]);

  const persist = useCallback(
    (s: AuthSession, remember: boolean) => {
      setSession(s);
      try {
        localStorage.removeItem(storageKey);
        sessionStorage.removeItem(storageKey);
        (remember ? localStorage : sessionStorage).setItem(storageKey, JSON.stringify(s));
      } catch {
        /* storage unavailable */
      }
    },
    [storageKey]
  );

  const signOut = useCallback(async () => {
    if (session) {
      try {
        await fetch(`${API_URL}/auth/logout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: session.token }),
        });
      } catch {
        /* best-effort */
      }
    }
    localStorage.removeItem(storageKey);
    sessionStorage.removeItem(storageKey);
    setSession(null);
  }, [session, storageKey]);

  return { session, ready, onAuthenticated: persist, signOut };
}
