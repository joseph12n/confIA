"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Building2,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  MessageSquareText,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";
import { logoutRequest, roleLabel, announceSessionChange } from "@/lib/auth/client";
import { useAuthSession } from "@/lib/auth/use-session";

const ROLE_LINKS = [
  {
    href: "/",
    role: "Servidor Público",
    hint: "Cabina 2 min",
    icon: MessageSquareText,
  },
  {
    href: "/entidades",
    role: "Líder de Entidad",
    hint: "Fábrica de escenarios",
    icon: Building2,
  },
  {
    href: "/impacto",
    role: "Alcaldía de Bogotá",
    hint: "Impacto y brechas",
    icon: BarChart3,
  },
] as const;

export function RoleHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { status, user, refresh, setAnonymous } = useAuthSession();
  const [isPasswordPanelOpen, setIsPasswordPanelOpen] =
    useState<boolean>(false);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);

  function cancelSpeechOnRouteChange() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logoutRequest();
    } catch {
      // Aunque el endpoint falle, la UI vuelve al modo anónimo de respaldo.
    } finally {
      setAnonymous();
      setIsPasswordPanelOpen(false);
      setIsLoggingOut(false);
      announceSessionChange();
      router.refresh();
    }
  }

  const mustChangePassword = status === "authenticated" && user?.mustChangePassword;

  return (
    <header className="border-b border-[#E2E8F0] bg-white">
      <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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

          <div
            role="group"
            aria-label="Cuenta"
            className="flex flex-wrap items-center gap-2 sm:justify-end"
          >
            {status === "loading" ? (
              <span className="sr-only" aria-live="polite">
                Consultando la sesión.
              </span>
            ) : null}

            {status === "anonymous" ? (
              <Link
                href="/login"
                onClick={cancelSpeechOnRouteChange}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Iniciar sesión
              </Link>
            ) : null}

            {status === "authenticated" && user ? (
              <>
                <span className="flex min-w-0 items-center gap-2">
                  <span className="max-w-[14rem] truncate text-sm font-semibold text-[#0F172A]">
                    {user.displayAlias}
                  </span>
                  <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#475569]">
                    {roleLabel(user.role)}
                  </span>
                </span>

                <Link
                  href="/perfil"
                  onClick={cancelSpeechOnRouteChange}
                  aria-current={pathname === "/perfil" ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium ${
                    pathname === "/perfil"
                      ? "border-[#1E3A8A] bg-[#1E3A8A] text-white"
                      : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                  }`}
                >
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                  Mi perfil
                </Link>

                <button
                  type="button"
                  onClick={() => setIsPasswordPanelOpen((open) => !open)}
                  aria-expanded={isPasswordPanelOpen}
                  aria-controls="change-password-panel"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  Cambiar contraseña
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoggingOut ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                  )}
                  Cerrar sesión
                </button>
              </>
            ) : null}
          </div>
        </div>

        <nav
          aria-label="Selector de rol"
          className="mt-2 flex flex-wrap items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1"
        >
          {ROLE_LINKS.map(({ href, role, hint, icon: Icon }) => {
            const isActive =
              href === "/" ? pathname === "/" : pathname.startsWith(href);

            return (
              <Link
                key={href}
                href={href}
                onClick={cancelSpeechOnRouteChange}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium ${
                  isActive
                    ? "bg-[#1E3A8A] text-white"
                    : "text-[#475569] hover:bg-white hover:text-[#0F172A]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{role}</span>
                <span
                  className={`hidden text-[11px] xl:inline ${
                    isActive ? "text-blue-100" : "text-[#64748B]"
                  }`}
                >
                  · {hint}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      {mustChangePassword ? (
        <div className="border-t border-[#FDE68A] bg-[#FFFBEB]">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-2.5 text-sm text-[#0F172A] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p>
              <span className="font-semibold">Estás usando una contraseña temporal.</span>{" "}
              Puedes seguir practicando con normalidad, pero te recomendamos
              cambiarla.
            </p>
            <button
              type="button"
              onClick={() => setIsPasswordPanelOpen(true)}
              aria-expanded={isPasswordPanelOpen}
              aria-controls="change-password-panel"
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md bg-[#1E3A8A] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#1E40AF] sm:self-auto"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Cambiar contraseña
            </button>
          </div>
        </div>
      ) : null}

      {status === "authenticated" && isPasswordPanelOpen ? (
        <section
          id="change-password-panel"
          aria-labelledby="header-change-password-title"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setIsPasswordPanelOpen(false);
            }
          }}
          className="border-t border-[#E2E8F0] bg-[#F8FAFC]"
        >
          <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
            <ChangePasswordForm
              idPrefix="header-change-password"
              onChanged={() => {
                void refresh();
              }}
              onCancel={() => setIsPasswordPanelOpen(false)}
            />
          </div>
        </section>
      ) : null}
    </header>
  );
}
