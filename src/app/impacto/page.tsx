"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ExternalLink,
  GraduationCap,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import { AppUsageView } from "@/components/impact/AppUsageView";
import {
  FollowUpFiltersBar,
  INITIAL_FOLLOW_UP_FILTERS,
  toFollowUpQuery,
  type FollowUpFiltersState,
} from "@/components/impact/FollowUpFiltersBar";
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
import type {
  SeguimientoData,
  SeguimientoFilterOptions,
  SeguimientoResponse,
} from "@/lib/seguimiento";
import type { UsageResponse } from "@/lib/uso";

/**
 * /impacto — tablero de la Alcaldía con dos vistas (píldora arriba a la derecha):
 *
 * - «Capacitaciones»: seguimiento oficial 2026 (`/api/seguimiento`), en Z:
 *   título · periodo → KPIs → evolución · oportunidad → retención · entidades → hallazgos.
 * - «Uso de ConfIA»: prácticas reales en la app (`/api/uso`): adopción,
 *   actividad y desempeño por competencia.
 *
 * No se muestran datos semilla ni sintéticos. Dueño: Juan Felipe.
 */

type View = "capacitaciones" | "uso";

const VIEWS: readonly { value: View; label: string; icon: LucideIcon }[] = [
  { value: "capacitaciones", label: "Capacitaciones", icon: GraduationCap },
  { value: "uso", label: "Uso de ConfIA", icon: Smartphone },
];

const SECTIONS: Record<View, readonly { id: string; label: string }[]> = {
  capacitaciones: [
    { id: "resumen", label: "Resumen" },
    { id: "evolucion", label: "Evolución" },
    { id: "entidades", label: "Entidades" },
    { id: "hallazgos", label: "Hallazgos" },
  ],
  uso: [
    { id: "uso-resumen", label: "Resumen" },
    { id: "uso-actividad", label: "Actividad" },
    { id: "uso-desempeno", label: "Desempeño" },
  ],
};

type FollowUpState =
  | { status: "loading" }
  | { status: "error" }
  /** El filtro elegido no deja datos mostrables (vacío o menos de 5 personas). */
  | { status: "empty"; reason: string }
  | { status: "ready"; seguimiento: SeguimientoData };

type UsageState = { status: "loading" } | { status: "error" } | { status: "ready"; data: UsageResponse };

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

function readInitialView(): View {
  if (typeof window === "undefined") return "capacitaciones";
  return new URLSearchParams(window.location.search).get("vista") === "uso" ? "uso" : "capacitaciones";
}

function LoadingSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-28 w-full" />
      <div className="grid gap-4 lg:grid-cols-12">
        <Skeleton className="h-96 w-full lg:col-span-8" />
        <Skeleton className="h-96 w-full lg:col-span-4" />
      </div>
      <Skeleton className="h-72 w-full" />
    </div>
  );
}

/** Píldora de vista: protagonista de la barra lateral (vertical en escritorio). */
function ViewSwitch({ value, onChange }: Readonly<{ value: View; onChange: (view: View) => void }>) {
  return (
    <div
      role="radiogroup"
      aria-label="Vista del tablero"
      className="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface p-1 shadow-card lg:grid-cols-1 lg:rounded-[1.75rem]"
    >
      {VIEWS.map(({ value: option, label, icon: Icon }) => {
        const isActive = option === value;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onChange(option)}
            className={cn(
              "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-bold transition-colors duration-150 ease-confia active:scale-[0.97] lg:justify-start",
              isActive ? "bg-primary text-on-color shadow-raised" : "text-muted hover:bg-primary-soft hover:text-ink"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </div>
  );
}

export default function ImpactoPage() {
  const powerBiUrl = resolvePowerBiUrl();
  const [view, setView] = useState<View>("capacitaciones");
  const [followUp, setFollowUp] = useState<FollowUpState>({ status: "loading" });
  const [usage, setUsage] = useState<UsageState>({ status: "loading" });
  const [filters, setFilters] = useState<FollowUpFiltersState>(INITIAL_FOLLOW_UP_FILTERS);
  const [filterOptions, setFilterOptions] = useState<SeguimientoFilterOptions | null>(null);
  const [isFiltering, setIsFiltering] = useState<boolean>(false);
  const [activeSection, setActiveSection] = useState<string>(SECTIONS.capacitaciones[0].id);

  const loadFollowUp = useCallback(async (active: FollowUpFiltersState) => {
    try {
      const res = await fetch(`/api/seguimiento${toFollowUpQuery(active)}`, { cache: "no-store" });
      if (redirectOnAuthError(res.status)) return;
      if (!res.ok) throw new Error("seguimiento");
      const json = (await res.json()) as SeguimientoResponse;
      if (json.filterOptions) setFilterOptions(json.filterOptions);
      if (json.available) {
        setFollowUp({ status: "ready", seguimiento: json });
      } else {
        setFollowUp(json.filterOptions ? { status: "empty", reason: json.reason } : { status: "error" });
      }
    } catch {
      setFollowUp({ status: "error" });
    } finally {
      setIsFiltering(false);
    }
  }, []);

  const loadUsage = useCallback(async () => {
    try {
      const res = await fetch("/api/uso", { cache: "no-store" });
      if (redirectOnAuthError(res.status)) return;
      if (!res.ok) throw new Error("uso");
      setUsage({ status: "ready", data: (await res.json()) as UsageResponse });
    } catch {
      setUsage({ status: "error" });
    }
  }, []);

  function handleFiltersChange(next: FollowUpFiltersState) {
    setFilters(next);
    setIsFiltering(true);
    void loadFollowUp(next);
  }

  function handleViewChange(next: View) {
    setView(next);
    setActiveSection(SECTIONS[next][0].id);
    const url = new URL(window.location.href);
    if (next === "uso") url.searchParams.set("vista", "uso");
    else url.searchParams.delete("vista");
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  useEffect(() => {
    const initial = readInitialView();
    setView(initial);
    setActiveSection(SECTIONS[initial][0].id);
    void loadFollowUp(INITIAL_FOLLOW_UP_FILTERS);
    void loadUsage();

    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        setFollowUp({ status: "loading" });
        setUsage({ status: "loading" });
        setFilters(INITIAL_FOLLOW_UP_FILTERS);
        void loadFollowUp(INITIAL_FOLLOW_UP_FILTERS);
        void loadUsage();
      }
    }

    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [loadFollowUp, loadUsage]);

  const ready = followUp.status === "ready" ? followUp : null;
  const entityFiltered = filters.entity !== "all";
  const sections = SECTIONS[view];
  const viewReady = view === "capacitaciones" ? ready !== null : usage.status === "ready";

  // Marca la sección visible en el índice lateral.
  useEffect(() => {
    if (!viewReady) return;
    const elements = SECTIONS[view]
      .map((section) => document.getElementById(section.id))
      .filter((element): element is HTMLElement => element !== null);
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
  }, [view, viewReady, ready, usage]);

  return (
    <div className="niebla-roja flex min-h-[calc(100dvh-4rem)] w-full flex-col lg:flex-row">
      <aside className="glass-surface sticky top-14 z-30 flex flex-col gap-2 border-b border-primary-border/50 px-4 py-2.5 backdrop-blur-md sm:top-16 lg:z-10 lg:h-[calc(100dvh-4rem)] lg:w-60 lg:shrink-0 lg:self-start lg:gap-4 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-4">
        <ViewSwitch value={view} onChange={handleViewChange} />

        {/* Subnivel de la vista activa */}
        <nav
          aria-label="Secciones de la vista"
          className="no-scrollbar flex gap-1 overflow-x-auto lg:ml-5 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:border-l lg:border-line lg:pl-3"
        >
          {sections.map(({ id, label }) => {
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
                  "relative flex min-h-9 shrink-0 items-center rounded-full px-3 text-[13px] transition-colors duration-150 ease-confia lg:rounded-sm lg:px-2",
                  isActive
                    ? "font-semibold text-primary lg:before:absolute lg:before:-left-[13px] lg:before:top-1.5 lg:before:bottom-1.5 lg:before:w-0.5 lg:before:rounded-full lg:before:bg-primary"
                    : "text-muted hover:text-ink"
                )}
              >
                {label}
              </a>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* ① Título (izquierda) · ② vista, periodo y fuente (derecha) */}
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-interactive">
              Alcaldía de Bogotá · Secretaría General
            </p>
            <h1 className="mt-1 font-display text-3xl font-black tracking-tight text-ink sm:text-4xl">
              Cuidadores de la Confianza 2026
            </h1>
          </div>

          <div className="flex flex-col items-start gap-2 lg:items-end">
            {view === "capacitaciones" ? (
              <div className="flex flex-wrap items-center gap-2 lg:justify-end">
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
            ) : null}
          </div>
        </header>

        {view === "capacitaciones" ? (
          <>
            {followUp.status === "loading" ? (
              <LoadingSkeleton />
            ) : followUp.status === "error" ? (
              <Card>
                <Alert tone="critical" role="alert" title="No hay datos disponibles">
                  No fue posible cargar el seguimiento del programa.
                </Alert>
              </Card>
            ) : (
              <>
                {filterOptions ? (
                  <FollowUpFiltersBar
                    filters={filters}
                    options={filterOptions}
                    disabled={isFiltering}
                    onChange={handleFiltersChange}
                  />
                ) : null}

                {followUp.status === "empty" ? (
                  <Card>
                    <Alert tone="info" title="Sin datos para mostrar">
                      {followUp.reason}
                    </Alert>
                  </Card>
                ) : null}
              </>
            )}

            {ready ? (
              <div
                className={cn("flex flex-col gap-6 transition-opacity duration-200", isFiltering && "opacity-60")}
                aria-busy={isFiltering}
              >
                <section id="resumen" className="scroll-mt-24">
                  <FollowUpKpis data={ready.seguimiento} showEntityCount={!entityFiltered} />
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
                  <div className={cn("min-w-0", entityFiltered ? "lg:col-span-12" : "lg:col-span-6")}>
                    <CohortTable data={ready.seguimiento} />
                  </div>
                  {/* Con una entidad elegida, el ranking entre entidades no aplica. */}
                  {entityFiltered ? null : (
                    <div className="flex min-w-0 lg:col-span-6">
                      <EntityRanking data={ready.seguimiento} />
                    </div>
                  )}
                </section>

                <section id="hallazgos" className="scroll-mt-24">
                  <FollowUpFindings
                    data={ready.seguimiento}
                    showModality={filters.modality === "all"}
                    showEntityGap={!entityFiltered}
                  />
                </section>

                <p className="text-xs text-muted">
                  Fuente: seguimiento 2026 de Cuidadores de la Confianza, Secretaría General. Datos
                  agregados, sin información personal (Ley 1581 de 2012).
                </p>
              </div>
            ) : null}
          </>
        ) : usage.status === "loading" ? (
          <LoadingSkeleton />
        ) : usage.status === "error" ? (
          <Card>
            <Alert tone="critical" role="alert" title="No hay datos disponibles">
              No fue posible cargar el uso de ConfIA.
            </Alert>
          </Card>
        ) : (
          <>
            <AppUsageView data={usage.data} />
            <p className="text-xs text-muted">
              Prácticas registradas en ConfIA por servidores reales. Datos agregados, sin
              información personal (Ley 1581 de 2012).
            </p>
          </>
        )}
      </div>
    </div>
  );
}
