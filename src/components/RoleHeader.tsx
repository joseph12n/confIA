"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  Flame,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import type { AuthMeResponse, AuthUser, UserRole } from "@/lib/schemas";

function getHomeForRole(role: UserRole): string {
  if (role === "lider_entidad") return "/entidades";
  if (role === "alcaldia") return "/impacto";
  return "/";
}

function formatRoleLabel(role: UserRole): string {
  if (role === "lider_entidad") return "Líder de Entidad";
  if (role === "alcaldia") return "Alcaldía de Bogotá";
  return "Servidor Público";
}

export function RoleHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const isLoginRoute = pathname.startsWith("/login");

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as AuthMeResponse;
      if (!data.authenticated || !data.user) {
        setUser(null);
        if (!isLoginRoute) {
          router.replace("/login");
        }
        return;
      }

      setUser(data.user);
      const expectedPath = getHomeForRole(data.user.role);
      if (isLoginRoute) {
        router.replace(expectedPath);
        return;
      }

      const matchesRoleRoute =
        expectedPath === "/" ? pathname === "/" : pathname.startsWith(expectedPath);
      if (!matchesRoleRoute) {
        router.replace(expectedPath);
      }
    } catch {
      // Mantiene estado actual si falla temporalmente la red
    }
  }, [isLoginRoute, pathname, router]);

  useEffect(() => {
    void loadSession();
    const onAuthUpdated = () => {
      void loadSession();
    };
    window.addEventListener("confia:auth-updated", onAuthUpdated);
    return () => {
      window.removeEventListener("confia:auth-updated", onAuthUpdated);
    };
  }, [loadSession]);

  async function handleLogout() {
    if (isLoggingOut) return;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      router.replace("/login");
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <header className="border-b border-[#E2E8F0] bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#1E3A8A] text-white">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-[#0F172A]">
                ConfIA
              </span>
              <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#475569]">
                Cuidadores de la Confianza
              </span>
            </div>
            <p className="text-xs text-[#475569]">
              Secretaría General · Alcaldía Mayor de Bogotá
            </p>
          </div>
        </div>

        {!isLoginRoute && user && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-[#1E3A8A]/20 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#1E3A8A]">
              {formatRoleLabel(user.role)} · {user.entityName}
            </span>

            <span className="text-xs font-medium text-[#0F172A]">
              {user.displayName}
            </span>

            <span
              title="Puntos de Confianza acumulados"
              className="tabular-nums inline-flex items-center gap-1 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-xs font-bold text-[#D97706]"
            >
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
              {user.points} pts
            </span>

            {user.streakDays > 0 && (
              <span
                title="Racha de días practicando"
                className="tabular-nums inline-flex items-center gap-1 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-1 text-xs font-semibold text-[#059669]"
              >
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                {user.streakDays}d
              </span>
            )}

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Cerrar sesión
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
