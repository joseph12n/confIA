"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Building2, MessageSquareText, ShieldCheck } from "lucide-react";
import { SessionControls } from "@/components/auth/SessionControls";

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

  function cancelSpeechOnRouteChange() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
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

        <nav
          aria-label="Selector de rol"
          className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1"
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
                  className={`hidden text-[11px] md:inline ${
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

      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 pb-3 sm:px-6 lg:px-8">
        <SessionControls onBeforeNavigate={cancelSpeechOnRouteChange} />
      </div>
    </header>
  );
}
