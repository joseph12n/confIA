"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, LogIn, LogOut, UserRound } from "lucide-react";
import { ChangePasswordDialog } from "@/components/auth/ChangePasswordDialog";
import { useSession } from "@/components/auth/use-session";
import type { SessionUser } from "@/lib/auth/contracts";

const ROLE_LABELS: Record<SessionUser["role"], string> = {
  server: "Servidor Público",
  entity_lead: "Líder de Entidad",
  admin: "Alcaldía de Bogotá",
};

interface SessionControlsProps {
  readonly onBeforeNavigate: () => void;
}

export function SessionControls({ onBeforeNavigate }: SessionControlsProps) {
  const { user, isLoading, refresh } = useSession();
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    onBeforeNavigate();
    setIsLoggingOut(true);
    await fetch("/api/auth/logout", {
      method: "POST",
      cache: "no-store",
    }).catch(() => undefined);
    window.location.assign("/");
  }

  if (isLoading) {
    return null;
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2.5 text-xs text-[#475569]">
        {user ? (
          <>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
                <UserRound className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
                {user.displayAlias}
              </span>
              <span aria-hidden="true">·</span>
              <span>{ROLE_LABELS[user.role]}</span>
              {user.entityId && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Entidad {user.entityId}</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPasswordDialogOpen(true)}
                className="rounded-md border border-[#E2E8F0] px-2.5 py-1 font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              >
                Cambiar contraseña
              </button>
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] px-2.5 py-1 font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {isLoggingOut ? "Cerrando..." : "Cerrar sesión"}
              </button>
            </div>
          </>
        ) : (
          <Link
            href="/login"
            onClick={onBeforeNavigate}
            className="inline-flex items-center gap-1.5 font-medium text-[#475569] underline underline-offset-2 hover:text-[#1E3A8A]"
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            Iniciar sesión
          </Link>
        )}
      </div>

      {user?.mustChangePassword && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#D97706]">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="font-semibold">Contraseña temporal</span>
          <span>
            Recomendamos cambiarla cuando puedas. Puedes seguir practicando y
            navegando con normalidad.
          </span>
          <button
            type="button"
            onClick={() => setIsPasswordDialogOpen(true)}
            className="rounded border border-[#FDE68A] bg-white px-2.5 py-1 font-semibold text-[#D97706] hover:border-[#D97706]"
          >
            Cambiar contraseña
          </button>
        </div>
      )}

      <ChangePasswordDialog
        open={isPasswordDialogOpen}
        onClose={() => setIsPasswordDialogOpen(false)}
        onChanged={() => {
          void refresh();
        }}
      />
    </>
  );
}
