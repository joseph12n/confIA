"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SessionUser } from "@/lib/auth/contracts";

export interface UseSessionResult {
  user: SessionUser | null;
  isLoading: boolean;
  refresh: () => Promise<void>;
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

export function useSession(): UseSessionResult {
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

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { user, isLoading, refresh };
}
