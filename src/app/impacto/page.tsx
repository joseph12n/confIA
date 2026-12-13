"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, GraduationCap, Smartphone, type LucideIcon } from "lucide-react";
import { AppUsageView } from "@/components/impact/AppUsageView";
import {
  emptyFilters,
  FiltersBar,
  toFilterQuery,
  type FilterField,
  type FilterValues,
} from "@/components/impact/DashboardFilters";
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
import {
  monthName,
  type SeguimientoData,
  type SeguimientoFilterOptions,
  type SeguimientoResponse,
} from "@/lib/seguimiento";
import { USAGE_PERIODS, type UsageFilterOptions, type UsageResponse } from "@/lib/uso";

/**
 * /impacto — tablero de la Alcaldía con dos vistas (píldora arriba en la barra lateral):
 *
 * - «Capacitaciones»: seguimiento oficial 2026 (`/api/seguimiento`), en Z:
 *   título · vista → filtros → KPIs → evolución · oportunidad → retención · entidades → hallazgos.
 * - «Uso de ConfIA»: prácticas reales en la app (`/api/uso`): adopción,
 *   actividad y desempeño por competencia.
 *
 * Ambas usan la misma barra de filtros. No se muestran datos semilla ni
 * sintéticos. Dueño: Juan Felipe.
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

/** Id de campo → parámetro de la API. */
const FOLLOW_UP_PARAMS = { entity: "entidad", month: "mes", modality: "modalidad" } as const;
const USAGE_PARAMS = { entity: "entidad", scenario: "escenario", period: "dias" } as const;

function followUpFields(options: SeguimientoFilterOptions | null): FilterField[] {
  return [
    {
      id: "entity",
      label: "Entidad",
      allLabel: "Todas las entidades",
      options: (options?.entities ?? []).map((entity) => ({ value: entity, label: entity })),
    },
    {
      id: "month",
      label: "Mes de ingreso",
      allLabel: "Todos los meses de ingreso",
      options: (options?.months ?? []).map((month) => ({ value: String(month), label: monthName(month) })),
    },
    {
      id: "modality",
      label: "Modalidad de entrada",
      allLabel: "Todas las modalidades",
      options: (options?.modalities ?? []).map((modality) => ({ value: modality, label: modality })),
    },
  ];
}

function usageFields(options: UsageFilterOptions | null): FilterField[] {
  return [
    { id: "entity", label: "Entidad", allLabel: "Todas las entidades", options: options?.entities ?? [] },
    { id: "scenario", label: "Escenario", allLabel: "Todos los escenarios", options: options?.scenarios ?? [] },
    {
      id: "period",
      label: "Periodo",
      allLabel: "Todo el periodo",
      options: USAGE_PERIODS.map((days) => ({ value: String(days), label: `Últimos ${days} días` })),
    },
  ];
}

const INITIAL_FOLLOW_UP = emptyFilters(followUpFields(null));
const INITIAL_USAGE = emptyFilters(usageFields(null));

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

function ViewSwitch({ value, onChange }: Readonly<{ value: View; onChange: (view: View) => void }>) {
  return (
    <div
      role="radiogroup"
      aria-label="Vista del tablero"
      className="grid w-full grid-cols-2 gap-1 rounded-full border border-line bg-surface p-1 shadow-card sm:w-fit xl:w-full"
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
              "inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-semibold transition-colors duration-150 ease-confia active:scale-[0.97]",
              isActive ? "bg-primary text-on-color" : "text-muted hover:bg-primary-soft hover:text-ink"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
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
  const [activeSection, setActiveSection] = useState<string>(SECTIONS.capacitaciones[0].id);

  const [followUp, setFollowUp] = useState<FollowUpState>({ status: "loading" });
  const [followUpFilters, setFollowUpFilters] = useState<FilterValues>(INITIAL_FOLLOW_UP);
  const [followUpOptions, setFollowUpOptions] = useState<SeguimientoFilterOptions | null>(null);
  const [isFilteringFollowUp, setIsFilteringFollowUp] = useState<boolean>(false);

  const [usage, setUsage] = useState<UsageState>({ status: "loading" });
  const [usageFilters, setUsageFilters] = useState<FilterValues>(INITIAL_USAGE);
  const [usageOptions, setUsageOptions] = useState<UsageFilterOptions | null>(null);
  const [isFilteringUsage, setIsFilteringUsage] = useState<boolean>(false);

  const loadFollowUp = useCallback(async (values: FilterValues) => {
    try {
      const res = await fetch(`/api/seguimiento${toFilterQuery(values, FOLLOW_UP_PARAMS)}`, {
        cache: "no-store",
      });
      if (redirectOnAuthError(res.status)) return;
      if (!res.ok) throw new Error("seguimiento");
      const json = (await res.json()) as SeguimientoResponse;
      if (json.filterOptions) setFollowUpOptions(json.filterOptions);
      if (json.available) {
        setFollowUp({ status: "ready", seguimiento: json });
      } else {
        setFollowUp(json.filterOptions ? { status: "empty", reason: json.reason } : { status: "error" });
      }
    } catch {
      setFollowUp({ status: "error" });
    } finally {
      setIsFilteringFollowUp(false);
    }
  }, []);

  const loadUsage = useCallback(async (values: FilterValues) => {
    try {
      const res = await fetch(`/api/uso${toFilterQuery(values, USAGE_PARAMS)}`, { cache: "no-store" });
      if (redirectOnAuthError(res.status)) return;
      if (!res.ok) throw new Error("uso");
      const json = (await res.json()) as UsageResponse;
      if (json.filterOptions) setUsageOptions(json.filterOptions);
      setUsage({ status: "ready", data: json });
    } catch {
      setUsage({ status: "error" });
    } finally {
      setIsFilteringUsage(false);
    }
  }, []);

  function handleFollowUpFilters(next: FilterValues) {
    setFollowUpFilters(next);
    setIsFilteringFollowUp(true);
    void loadFollowUp(next);
  }

  function handleUsageFilters(next: FilterValues) {
    setUsageFilters(next);
    setIsFilteringUsage(true);
    void loadUsage(next);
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
    void loadFollowUp(INITIAL_FOLLOW_UP);
    void loadUsage(INITIAL_USAGE);

    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        setFollowUp({ status: "loading" });
        setUsage({ status: "loading" });
        setFollowUpFilters(INITIAL_FOLLOW_UP);
        setUsageFilters(INITIAL_USAGE);
        void loadFollowUp(INITIAL_FOLLOW_UP);
        void loadUsage(INITIAL_USAGE);
      }
    }

    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [loadFollowUp, loadUsage]);

  const ready = followUp.status === "ready" ? followUp : null;
  const entityFiltered = followUpFilters.entity !== "all";
  // Con pocos servidores en el filtro, la vista de uso no tiene sección de desempeño.
  const sections = SECTIONS[view].filter(
    (section) =>
      section.id !== "uso-desempeno" || usage.status !== "ready" || usage.data.showMetrics
  );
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
    <div className="niebla-roja flex min-h-[calc(100dvh-4rem)] w-full flex-col xl:flex-row">
      <aside className="glass-surface sticky top-14 z-30 flex flex-col gap-2 border-b border-primary-border/50 px-4 py-2.5 backdrop-blur-md sm:top-16 xl:z-10 xl:h-[calc(100dvh-4rem)] xl:w-80 xl:shrink-0 xl:self-start xl:gap-5 xl:overflow-y-auto xl:border-b-0 xl:border-r xl:px-4 xl:py-6">
        <ViewSwitch value={view} onChange={handleViewChange} />

        {/* Subnivel: secciones de la vista activa */}
        <nav
          aria-label="Secciones de la vista"
          className="no-scrollbar flex gap-1 overflow-x-auto xl:ml-4 xl:flex-col xl:gap-0.5 xl:overflow-visible xl:border-l xl:border-line xl:pl-3"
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
                  "relative flex min-h-9 shrink-0 items-center rounded-full px-3 text-sm transition-colors duration-150 ease-confia xl:rounded-sm xl:px-2",
                  isActive
                    ? "font-semibold text-primary xl:before:absolute xl:before:-left-[13px] xl:before:top-1.5 xl:before:bottom-1.5 xl:before:w-0.5 xl:before:rounded-full xl:before:bg-primary"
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
            {view === "capacitaciones" && (ready || powerBiUrl) ? (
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
          followUp.status === "loading" ? (
            <LoadingSkeleton />
          ) : followUp.status === "error" ? (
            <Card>
              <Alert tone="critical" role="alert" title="No hay datos disponibles">
                No fue posible cargar el seguimiento del programa.
              </Alert>
            </Card>
          ) : (
            <>
              <FiltersBar
                fields={followUpFields(followUpOptions)}
                values={followUpFilters}
                disabled={isFilteringFollowUp}
                onChange={handleFollowUpFilters}
              />

              {followUp.status === "empty" ? (
                <Card>
                  <Alert tone="info" title="Sin datos para mostrar">
                    {followUp.reason}
                  </Alert>
                </Card>
              ) : null}

              {ready ? (
                <div
                  className={cn(
                    "flex flex-col gap-6 transition-opacity duration-200",
                    isFilteringFollowUp && "opacity-60"
                  )}
                  aria-busy={isFilteringFollowUp}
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
                      showModality={followUpFilters.modality === "all"}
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
          )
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
            <FiltersBar
              fields={usageFields(usageOptions)}
              values={usageFilters}
              disabled={isFilteringUsage}
              onChange={handleUsageFilters}
            />
            <div
              className={cn("flex flex-col gap-6 transition-opacity duration-200", isFilteringUsage && "opacity-60")}
              aria-busy={isFilteringUsage}
            >
              <AppUsageView data={usage.data} />
              <p className="text-xs text-muted">
                Prácticas registradas en ConfIA por servidores reales. Datos agregados, sin
                información personal (Ley 1581 de 2012).
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
