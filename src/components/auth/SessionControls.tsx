"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronDown,
  KeyRound,
  LogIn,
  LogOut,
  UserRound,
} from "lucide-react";
import { ChangePasswordDialog } from "@/components/auth/ChangePasswordDialog";
import { useSession } from "@/components/auth/use-session";
import { cn } from "@/lib/cn";
import type { SessionUser } from "@/lib/auth/contracts";

const ROLE_LABELS: Record<SessionUser["role"], string> = {
  server: "Servidor Público",
  entity_lead: "Líder de Entidad",
  admin: "Alcaldía de Bogotá",
};

const MENU_ITEM_CLASS =
  "flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm font-semibold text-ink transition-colors duration-150 ease-confia hover:bg-surface-muted focus-visible:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60";

interface SessionControlsProps {
  readonly onBeforeNavigate: () => void;
}

export function SessionControls({ onBeforeNavigate }: SessionControlsProps) {
  const { user, isLoading, refresh, clearSession } = useSession();
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  function menuItems(): HTMLElement[] {
    return Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []
    );
  }

  function closeMenu(returnFocus: boolean) {
    setIsMenuOpen(false);
    if (returnFocus) {
      triggerRef.current?.focus();
    }
  }

  // Al abrir, el foco pasa al primer elemento; clic fuera cierra el menú.
  useEffect(() => {
    if (!isMenuOpen) {
      return;
    }
    menuItems()[0]?.focus();

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isMenuOpen]);

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = menuItems();
    const current = items.indexOf(document.activeElement as HTMLElement);

    switch (event.key) {
      case "Escape":
        event.preventDefault();
        closeMenu(true);
        break;
      case "ArrowDown":
        event.preventDefault();
        items[(current + 1) % items.length]?.focus();
        break;
      case "ArrowUp":
        event.preventDefault();
        items[(current - 1 + items.length) % items.length]?.focus();
        break;
      case "Home":
        event.preventDefault();
        items[0]?.focus();
        break;
      case "End":
        event.preventDefault();
        items.at(-1)?.focus();
        break;
      case "Tab":
        setIsMenuOpen(false);
        break;
    }
  }

  function openPasswordDialog() {
    closeMenu(false);
    setIsPasswordDialogOpen(true);
  }

  async function handleLogout() {
    closeMenu(false);
    onBeforeNavigate();
    setIsLoggingOut(true);
    clearSession();
    await fetch("/api/auth/logout", {
      method: "POST",
      cache: "no-store",
    }).catch(() => undefined);
    window.location.replace("/login");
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
        <div ref={containerRef} className="relative">
          <button
            ref={triggerRef}
            type="button"
            aria-haspopup="menu"
            aria-expanded={isMenuOpen}
            aria-controls={isMenuOpen ? menuId : undefined}
            aria-label={`Menú de cuenta de ${user.displayAlias}`}
            onClick={() => setIsMenuOpen((open) => !open)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" && !isMenuOpen) {
                event.preventDefault();
                setIsMenuOpen(true);
              }
            }}
            className={cn(
              "relative inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-semibold text-ink transition-colors duration-150 ease-confia hover:border-line-strong active:scale-[0.97]",
              isMenuOpen && "border-line-strong bg-surface-muted"
            )}
          >
            <UserRound
              className="h-4 w-4 shrink-0 text-primary"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span className="hidden max-w-[140px] truncate sm:inline">
              {user.displayAlias}
            </span>
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 shrink-0 text-muted transition-transform duration-150 ease-confia",
                isMenuOpen && "rotate-180"
              )}
              strokeWidth={1.5}
              aria-hidden="true"
            />
            {user.mustChangePassword ? (
              <span
                aria-hidden="true"
                className="absolute right-1 top-1 h-2 w-2 rounded-full bg-warning ring-2 ring-surface"
              />
            ) : null}
          </button>

          {isMenuOpen ? (
            <div
              ref={menuRef}
              id={menuId}
              role="menu"
              aria-label="Cuenta"
              onKeyDown={handleMenuKeyDown}
              className="absolute right-0 top-full z-50 mt-2 w-72 rounded-md border border-line bg-surface p-1.5 shadow-card"
            >
              <div className="border-b border-line px-3 pb-2.5 pt-1.5">
                <p className="truncate text-sm font-bold text-ink">
                  {user.displayAlias}
                </p>
                <p className="text-xs text-muted">{ROLE_LABELS[user.role]}</p>
                {user.entityName ? (
                  <p className="truncate text-xs text-muted">{user.entityName}</p>
                ) : null}
              </div>

              <div className="pt-1.5">
                <button
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  onClick={openPasswordDialog}
                  className={MENU_ITEM_CLASS}
                >
                  {user.mustChangePassword ? (
                    <AlertTriangle
                      className="h-4 w-4 shrink-0 text-warning"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  ) : (
                    <KeyRound
                      className="h-4 w-4 shrink-0 text-muted"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    Cambiar contraseña
                    {user.mustChangePassword ? (
                      <span className="block text-xs font-normal text-muted">
                        Tienes una clave temporal
                      </span>
                    ) : null}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className={cn(MENU_ITEM_CLASS, "hover:text-primary-hover")}
                >
                  <LogOut
                    className="h-4 w-4 shrink-0 text-muted"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>{isLoggingOut ? "Cerrando…" : "Cerrar sesión"}</span>
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <Link
          href="/login"
          onClick={onBeforeNavigate}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-ink transition-colors duration-150 ease-confia hover:border-primary-border hover:bg-primary-soft hover:text-primary-hover active:scale-[0.97]"
        >
          <LogIn className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} aria-hidden="true" />
          Iniciar sesión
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
