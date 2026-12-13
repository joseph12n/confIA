"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SessionUser } from "@/lib/auth/contracts";
import { SESSION_CHANGED_EVENT, fetchSession } from "@/lib/auth/client";

export type SessionStatus = "loading" | "anonymous" | "authenticated";

export interface AuthSessionState {
  status: SessionStatus;
  user: SessionUser | null;
}

export function useAuthSession(): AuthSessionState & {
  refresh: () => Promise<void>;
  setAnonymous: () => void;
} {
  const [state, setState] = useState<AuthSessionState>({
    status: "loading",
    user: null,
  });
  const isMounted = useRef<boolean>(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    try {
      const user = await fetchSession();
      if (!isMounted.current) return;
      setState(
        user
          ? { status: "authenticated", user }
          : { status: "anonymous", user: null }
      );
    } catch {
      if (!isMounted.current) return;
      // La sesión es un extra sobre el respaldo anónimo: si la consulta falla,
      // la práctica sigue disponible sin sesión.
      setState({ status: "anonymous", user: null });
    }
  }, []);

  const setAnonymous = useCallback(() => {
    setState({ status: "anonymous", user: null });
  }, []);

  useEffect(() => {
    void refresh();

    function handleSessionChange() {
      void refresh();
    }

    window.addEventListener(SESSION_CHANGED_EVENT, handleSessionChange);
    return () => {
      window.removeEventListener(SESSION_CHANGED_EVENT, handleSessionChange);
    };
  }, [refresh]);

  return { ...state, refresh, setAnonymous };
}
