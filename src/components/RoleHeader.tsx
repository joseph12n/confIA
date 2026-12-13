"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { BarChart3, Layers, MessageSquare } from "lucide-react";
import { cn } from "@/lib/cn";
import { SessionControls } from "@/components/auth/SessionControls";
import { useSession } from "@/components/auth/use-session";
import { canAccess } from "@/lib/auth/roles";

const ROLE_LINKS = [
  {
    href: "/",
    role: "Servidor Público",
    short: "Servidor",
    icon: MessageSquare,
  },
  {
    href: "/entidades",
    role: "Líder de Entidad",
    short: "Entidad",
    icon: Layers,
  },
  {
    href: "/impacto",
    role: "Alcaldía de Bogotá",
    short: "Alcaldía",
    icon: BarChart3,
  },
] as const;

export function RoleHeader() {
  const pathname = usePathname();
  const { user } = useSession();
  const visibleLinks = ROLE_LINKS.filter(({ href }) => {
    if (canAccess(user?.role ?? null, href)) {
      return true;
    }
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  });

  /** Invariante anti-eco: al cambiar de vista se cancela cualquier locución en curso. */
  function cancelSpeechOnRouteChange() {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("confia:cancel-speech"));
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    }
  }

  return (
    <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur-md shadow-[0_1px_2px_rgba(187,2,38,0.06),0_4px_12px_rgba(187,2,38,0.05)]">
      <div className="mx-auto flex min-h-14 w-full max-w-[1440px] flex-nowrap items-center justify-between gap-2 px-3 py-1.5 sm:min-h-16 sm:gap-3 sm:px-6 sm:py-2 lg:px-8">
        <Link
          href="/"
          onClick={cancelSpeechOnRouteChange}
          className="flex min-w-0 shrink-0 items-center gap-3 rounded-full py-1 pr-2"
        >
          {/* Lockup oficial Marca Ciudad Bogotá sobre blanco con ancho >= 100 px (§4.3). */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/bogota-marca-ciudad.svg"
            alt="Bogotá"
            width={100}
            height={51}
            className="hidden h-8 w-auto min-w-[100px] sm:block"
          />
          <span
            aria-hidden="true"
            className="hidden h-6 w-px bg-line sm:block"
          />
          <span className="font-display text-2xl font-black leading-none tracking-tight text-ink">
            Conf<span className="text-primary">IA</span>
          </span>
        </Link>

        {visibleLinks.length === 1 ? (
          (() => {
            const singleLink = visibleLinks[0];
            const SingleIcon = singleLink.icon;
            return (
              <span className="hidden items-center gap-1.5 rounded-full border border-line bg-surface-muted px-3 py-1 text-xs font-semibold text-muted sm:inline-flex">
                <SingleIcon
                  className="h-3.5 w-3.5 shrink-0 text-primary"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>{singleLink.role}</span>
              </span>
            );
          })()
        ) : (
          <nav
            aria-label="Navegación por rol"
            className="no-scrollbar glass-surface flex min-w-0 max-w-full items-center gap-1 overflow-x-auto rounded-full p-1 shadow-[0_1px_2px_rgba(187,2,38,0.05)]"
          >
            {visibleLinks.map(({ href, role, short, icon: Icon }) => {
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
                    "relative isolate flex min-h-11 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-semibold transition-colors duration-150 ease-confia active:scale-[0.97]",
                    isActive
                      ? "text-on-color"
                      : "text-muted hover:text-ink"
                  )}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="role-active-indicator"
                      className="absolute inset-0 -z-10 rounded-full bg-primary"
                      transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
                    />
                  ) : null}
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span aria-hidden="true" className="sm:hidden">
                    {short}
                  </span>
                  <span aria-hidden="true" className="hidden sm:inline">
                    {role}
                  </span>
                </Link>
              );
            })}
          </nav>
        )}

        <div className="flex shrink-0 items-center">
          <SessionControls onBeforeNavigate={cancelSpeechOnRouteChange} />
        </div>
      </div>
    </header>
  );
}
