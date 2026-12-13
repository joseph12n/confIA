"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { SessionUser } from "@/lib/auth/contracts";

export interface UseSessionResult {
  user: SessionUser | null;
  isLoading: boolean;
  refresh: () => Promise<void>;
  clearSession: () => void;
}

function isSessionUser(value: unknown): value is SessionUser {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.id === "string" &&
    typeof candidate.displayAlias === "string" &&
    (candidate.entityId === null || typeof candidate.entityId === "string") &&
    (candidate.entityName === null || typeof candidate.entityName === "string") &&
    (candidate.role === "server" ||
      candidate.role === "entity_lead" ||
      candidate.role === "admin") &&
    typeof candidate.mustChangePassword === "boolean"
  );
}

export function readApiErrorMessage(payload: unknown): string | null {
  if (typeof payload !== "object" || payload === null) {
    return null;
  }

  const candidate = payload as Record<string, unknown>;

  return typeof candidate.error === "string" && candidate.error.length > 0
    ? candidate.error
    : null;
}

export async function readApiError(response: Response): Promise<string | null> {
  try {
    return readApiErrorMessage(await response.json());
  } catch {
    return null;
  }
}

const SessionContext = createContext<UseSessionResult | null>(null);

/**
 * Una sola lectura de `/api/auth/me` para todo el árbol: el header, el panel
 * personal y cualquier vista comparten la misma sesión y se refrescan juntos.
 */
export function SessionProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const isActiveRef = useRef<boolean>(true);

  useEffect(() => {
    isActiveRef.current = true;
    return () => {
      isActiveRef.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/me", { cache: "no-store" });
      if (!response.ok) {
        if (isActiveRef.current) {
          setUser(null);
        }
        return;
      }

      const payload: unknown = await response.json();
      if (isActiveRef.current) {
        setUser(isSessionUser(payload) ? payload : null);
      }
    } catch {
      if (isActiveRef.current) {
        setUser(null);
      }
    } finally {
      if (isActiveRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  const clearSession = useCallback(() => {
    setUser(null);
  }, []);

  useEffect(() => {
    void refresh();

    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        void refresh();
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    }

    window.addEventListener("pageshow", handlePageShow);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [refresh]);

  const value = useMemo<UseSessionResult>(
    () => ({ user, isLoading, refresh, clearSession }),
    [user, isLoading, refresh, clearSession]
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): UseSessionResult {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error("useSession debe usarse dentro de <SessionProvider>.");
  }
  return value;
}
