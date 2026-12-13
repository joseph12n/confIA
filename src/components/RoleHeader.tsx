"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { BarChartIcon, ChatBubbleIcon, Component1Icon } from "@radix-ui/react-icons";
import { BrandMark } from "@/components/BrandMark";
import { cn } from "@/lib/cn";
import { SessionControls } from "@/components/auth/SessionControls";
import { useSession } from "@/components/auth/use-session";
import { canAccess } from "@/lib/auth/roles";

const ROLE_LINKS = [
  {
    href: "/",
    role: "Servidor Público",
    short: "Servidor",
    hint: "Cabina 2 min",
    icon: ChatBubbleIcon,
  },
  {
    href: "/entidades",
    role: "Líder de Entidad",
    short: "Entidad",
    hint: "Fábrica de escenarios",
    icon: Component1Icon,
  },
  {
    href: "/impacto",
    role: "Alcaldía de Bogotá",
    short: "Alcaldía",
    hint: "Impacto y brechas",
    icon: BarChartIcon,
  },
] as const;

export function RoleHeader() {
  const pathname = usePathname();
  const { user } = useSession();
  const visibleLinks = ROLE_LINKS.filter(({ href }) => {
    if (canAccess(user?.role ?? null, href)) {
      return true;
    }
    // Mientras llega la sesión, la vista actual no desaparece de la nav.
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  });

  /** Invariante anti-eco: al cambiar de vista se cancela cualquier locución en curso. */
  function cancelSpeechOnRouteChange() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-primary-hover bg-primary">
      <div className="flex w-full items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          onClick={cancelSpeechOnRouteChange}
          className="flex min-w-0 shrink-0 items-center gap-3 rounded-xs"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-accent text-ink">
            <BrandMark className="h-6 w-6" />
          </span>
          <span className="min-w-0">
            <span className="block font-display text-xl font-semibold leading-none text-on-color">
              ConfIA
            </span>
            <span className="mt-1 hidden truncate text-xs text-on-color lg:block">
              Cuidadores de la Confianza · Alcaldía de Bogotá
            </span>
          </span>
        </Link>

        <nav
          aria-label="Navegación por rol"
          className="no-scrollbar ml-auto flex min-w-0 max-w-full items-center gap-1 overflow-x-auto"
        >
          {visibleLinks.map(({ href, role, short, hint, icon: Icon }) => {
            const isActive =
              href === "/" ? pathname === "/" : pathname.startsWith(href);

            return (
              <Link
                key={href}
                href={href}
                onClick={cancelSpeechOnRouteChange}
                aria-current={isActive ? "page" : undefined}
                aria-label={role}
                className={cn(
                  "relative isolate flex min-h-11 shrink-0 items-center gap-2 rounded-sm px-3 text-sm font-semibold transition-colors duration-150 ease-confia",
                  isActive
                    ? "text-ink"
                    : "text-on-color hover:bg-primary-hover hover:text-on-color",
                )}
              >
                {isActive ? (
                  <motion.span
                    layoutId="role-active-indicator"
                    className="absolute inset-0 -z-10 rounded-sm bg-accent"
                    transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
                  />
                ) : null}
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span aria-hidden="true" className="sm:hidden">
                  {short}
                </span>
                <span aria-hidden="true" className="hidden sm:inline">
                  {role}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "hidden text-xs font-normal xl:inline",
                    isActive ? "text-ink/70" : "text-on-color",
                  )}
                >
                  · {hint}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="w-full border-t border-primary-hover bg-surface px-4 pb-3 pt-2 sm:px-6 lg:px-8">
        <SessionControls onBeforeNavigate={cancelSpeechOnRouteChange} />
      </div>
    </header>
  );
}
