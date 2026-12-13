"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ExternalLink,
  FlaskConical,
  LayoutDashboard,
  Lightbulb,
  Table2,
  TrendingUp,
} from "lucide-react";
import { PracticePilotSection } from "@/components/impact/PracticePilotSection";
import {
  CohortTable,
  EntityRanking,
  FollowUpFindings,
  FollowUpKpis,
  MonthlyPeopleChart,
  OpportunityCard,
} from "@/components/impact/RealFollowUpPanel";
import { Alert, Card, Skeleton } from "@/components/ui";
import { cn } from "@/lib/cn";
import { isPilotReady } from "@/lib/dashboard";
import type { DashboardResponse } from "@/lib/schemas";
import type { SeguimientoData, SeguimientoResponse } from "@/lib/seguimiento";

/**
 * /impacto — tablero de la Alcaldía, en lectura en Z:
 * ① título · ② periodo y fuente → KPIs → ③ evolución · ④ oportunidad (acción)
 * → retención y entidades → hallazgos → piloto ConfIA (solo con uso real).
 *
 * Fuentes: el seguimiento oficial 2026 (`/api/seguimiento`) y las prácticas
 * reales de ConfIA (`/api/dashboard?scope=real`). No se muestran datos semilla
 * ni sintéticos. Dueño: Juan Felipe.
 */

const SECTIONS = [
  { id: "resumen", label: "Resumen", icon: LayoutDashboard },
  { id: "evolucion", label: "Evolución", icon: TrendingUp },
  { id: "entidades", label: "Entidades", icon: Table2 },
  { id: "hallazgos", label: "Hallazgos", icon: Lightbulb },
  { id: "piloto", label: "Piloto ConfIA", icon: FlaskConical },
] as const;

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; seguimiento: SeguimientoData; pilot: DashboardResponse | null };

function resolvePowerBiUrl(): string | null {
  const candidate = process.env.NEXT_PUBLIC_POWERBI_URL?.trim() ?? "";
  return candidate.startsWith("https://") ? candidate : null;
}

function formatPeriod(from: string, to: string): string {
  const format = (value: string) => {
    const parsed = new Date(`${value}T12:00:00`);
    return Number.isNaN(parsed.getTime())
      ? value
      : parsed.toLocaleDateString("es-CO", { day: "numeric", month: "short" });
  };
  return `${format(from)} – ${format(to)} ${to.slice(0, 4)}`;
}

/** Redirige si la sesión no alcanza; devuelve true si lo hizo. */
function redirectOnAuthError(status: number): boolean {
  if (status === 401) {
    window.location.replace("/login?next=/impacto");
    return true;
  }
  if (status === 403) {
    window.location.replace("/");
    return true;
  }
  return false;
}

async function fetchPilot(): Promise<DashboardResponse | null> {
  try {
    const res = await fetch("/api/dashboard?scope=real", { cache: "no-store" });
    if (!res.ok) return null;
    const json = (await res.json()) as DashboardResponse;
    return json.source === "database" && isPilotReady(json.kpis) ? json : null;
  } catch {
    return null;
  }
}

export default function ImpactoPage() {
  const powerBiUrl = resolvePowerBiUrl();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [activeSection, setActiveSection] = useState<string>(SECTIONS[0].id);

  const load = useCallback(async () => {
    try {
      const [res, pilot] = await Promise.all([
        fetch("/api/seguimiento", { cache: "no-store" }),
        fetchPilot(),
      ]);
      if (redirectOnAuthError(res.status)) return;
      if (!res.ok) throw new Error("seguimiento");
      const json = (await res.json()) as SeguimientoResponse;
      setState(json.available ? { status: "ready", seguimiento: json, pilot } : { status: "error" });
    } catch {
      setState({ status: "error" });
    }
  }, []);

  useEffect(() => {
    void load();

    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        setState({ status: "loading" });
        void load();
      }
    }

    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [load]);

  const ready = state.status === "ready" ? state : null;
  const visibleSections = SECTIONS.filter((section) => section.id !== "piloto" || ready?.pilot);

  // Marca la sección visible en el índice lateral.
  useEffect(() => {
    if (!ready) return;
    const elements = SECTIONS.map((section) => document.getElementById(section.id)).filter(
      (element): element is HTMLElement => element !== null
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-15% 0px -60% 0px", threshold: 0.1 }
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [ready]);

  return (
    <div className="niebla-roja flex min-h-[calc(100dvh-4rem)] w-full flex-col lg:flex-row">
      <aside className="glass-surface sticky top-14 z-30 border-b border-primary-border/50 px-4 py-2.5 backdrop-blur-md sm:top-16 lg:z-10 lg:h-[calc(100dvh-4rem)] lg:w-60 lg:shrink-0 lg:self-start lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-4">
        <p className="hidden px-3.5 pb-2 text-xs font-bold uppercase tracking-[0.12em] text-muted lg:block">
          Tablero
        </p>
        <nav
          aria-label="Secciones del tablero"
          className="no-scrollbar flex gap-1 overflow-x-auto lg:flex-col"
        >
          {visibleSections.map(({ id, label, icon: Icon }) => {
            const isActive = activeSection === id;
            return (
              <a
                key={id}
                href={`#${id}`}
                aria-current={isActive ? "true" : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  setActiveSection(id);
                  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className={cn(
                  "flex min-h-11 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-semibold transition-colors duration-150 ease-confia active:scale-[0.97]",
                  isActive
                    ? "bg-primary text-on-color"
                    : "text-muted hover:bg-primary-soft hover:text-ink"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                {label}
              </a>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* ① Título (izquierda) · ② periodo y fuente (derecha) */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-interactive">
              Alcaldía de Bogotá · Secretaría General
            </p>
            <h1 className="mt-1 font-display text-3xl font-black tracking-tight text-ink sm:text-4xl">
              Cuidadores de la Confianza 2026
            </h1>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
            {ready ? (
              <span className="tabular-nums text-sm text-muted">
                {formatPeriod(ready.seguimiento.period.from, ready.seguimiento.period.to)}
              </span>
            ) : null}
            {powerBiUrl ? (
              <a
                href={powerBiUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-interactive/30 bg-interactive-soft px-3 text-xs font-semibold text-interactive transition-colors hover:bg-interactive hover:text-on-color"
              >
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                Power BI oficial
              </a>
            ) : null}
          </div>
        </header>

        {state.status === "loading" ? (
          <div className="flex flex-col gap-6">
            <Skeleton className="h-28 w-full" />
            <div className="grid gap-4 lg:grid-cols-12">
              <Skeleton className="h-96 w-full lg:col-span-8" />
              <Skeleton className="h-96 w-full lg:col-span-4" />
            </div>
            <Skeleton className="h-72 w-full" />
          </div>
        ) : ready ? (
          <>
            <section id="resumen" className="scroll-mt-24">
              <FollowUpKpis data={ready.seguimiento} />
            </section>

            {/* ③ Evolución (izquierda) · ④ oportunidad y acción (derecha) */}
            <section id="evolucion" className="grid scroll-mt-24 gap-4 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-8">
                <MonthlyPeopleChart data={ready.seguimiento} />
              </div>
              <div className="flex min-w-0 lg:col-span-4">
                <OpportunityCard data={ready.seguimiento} />
              </div>
            </section>

            <section id="entidades" className="grid scroll-mt-24 gap-4 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-5">
                <CohortTable data={ready.seguimiento} />
              </div>
              <div className="flex min-w-0 lg:col-span-7">
                <EntityRanking data={ready.seguimiento} />
              </div>
            </section>

            <section id="hallazgos" className="scroll-mt-24">
              <FollowUpFindings data={ready.seguimiento} />
            </section>

            {ready.pilot ? (
              <section id="piloto" className="scroll-mt-24">
                <PracticePilotSection data={ready.pilot} />
              </section>
            ) : null}

            <p className="text-xs text-muted">
              Fuente: seguimiento 2026 de Cuidadores de la Confianza, Secretaría General. Datos
              agregados, sin información personal (Ley 1581 de 2012).
            </p>
          </>
        ) : (
          <Card>
            <Alert tone="critical" role="alert" title="No hay datos disponibles">
              No fue posible cargar el seguimiento del programa.
            </Alert>
          </Card>
        )}
      </div>
    </div>
  );
}
