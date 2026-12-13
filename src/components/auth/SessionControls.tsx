"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, KeyRound, LogIn, LogOut, UserRound } from "lucide-react";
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
  const { user, isLoading, refresh, clearSession } = useSession();
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    onBeforeNavigate();
    setIsLoggingOut(true);
    clearSession();
    await fetch("/api/auth/logout", {
      method: "POST",
      cache: "no-store",
    }).catch(() => undefined);
    window.location.replace("/");
  }

  if (isLoading) {
    return (
      <div
        aria-hidden="true"
        className="skeleton-shimmer h-10 w-28 rounded-full"
      />
    );
  }

  return (
    <>
      {user ? (
        <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2">
          <div className="hidden items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1.5 text-xs text-muted lg:flex">
            <UserRound
              className="h-3.5 w-3.5 shrink-0 text-primary"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span className="max-w-[140px] truncate font-semibold text-ink">
              {user.displayAlias}
            </span>
            <span aria-hidden="true">·</span>
            <span>{ROLE_LABELS[user.role]}</span>
            {user.entityName ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="max-w-[160px] truncate">{user.entityName}</span>
              </>
            ) : null}
          </div>

          {user.mustChangePassword ? (
            <button
              type="button"
              onClick={() => setIsPasswordDialogOpen(true)}
              aria-label="Cambiar clave temporal"
              title="Tienes una contraseña temporal. Recomendamos cambiarla cuando puedas."
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-accent-soft px-2.5 text-xs font-semibold text-ink transition-transform duration-150 ease-confia hover:bg-accent active:scale-[0.97] sm:min-h-11 sm:px-3"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-warning" strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden sm:inline">Clave temporal</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsPasswordDialogOpen(true)}
              aria-label="Cambiar contraseña"
              title="Cambiar contraseña"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-xs font-semibold text-muted transition-colors duration-150 ease-confia hover:border-line-strong hover:text-ink active:scale-[0.97] sm:min-h-11 sm:px-3"
            >
              <KeyRound className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden md:inline">Cambiar contraseña</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-xs font-semibold text-ink transition-colors duration-150 ease-confia hover:border-primary-border hover:bg-primary-soft hover:text-primary-hover active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-11 sm:px-3"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span className="hidden sm:inline">
              {isLoggingOut ? "Cerrando…" : "Cerrar sesión"}
            </span>
          </button>
        </div>
      ) : (
        <Link
          href="/login"
          onClick={onBeforeNavigate}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-semibold text-ink transition-colors duration-150 ease-confia hover:border-primary-border hover:bg-primary-soft hover:text-primary-hover active:scale-[0.97] sm:min-h-11 sm:px-4"
        >
          <LogIn className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} aria-hidden="true" />
          <span>Iniciar sesión</span>
        </Link>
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
