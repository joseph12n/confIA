"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Clock,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Radio,
  RefreshCw,
  Table2,
  Target,
  UserRound,
} from "lucide-react";
import { Baseline2026Panel } from "@/components/impact/Baseline2026Panel";
import {
  INITIAL_IMPACT_FILTERS,
  ImpactFiltersBar,
  type ImpactEntityOption,
  type ImpactFiltersState,
} from "@/components/impact/ImpactFiltersBar";
import { RealFollowUpPanel } from "@/components/impact/RealFollowUpPanel";
import { WeeklyEvolutionChart } from "@/components/impact/WeeklyEvolutionChart";
import { CountUp } from "@/components/motion";
import {
  Alert,
  Badge,
  Button,
  Card,
  SectionHeader,
  Skeleton,
  Stat,
} from "@/components/ui";
import {
  BASELINE_2026,
  MIN_PARTICIPANTS_FOR_DISTRIBUTION,
  getImpactPrivacyPolicy,
  showEntityComparisonMetrics,
} from "@/lib/baseline-2026";
import type { DashboardResponse, EvaluationEngine } from "@/lib/schemas";
import type { SeguimientoData, SeguimientoResponse } from "@/lib/seguimiento";
import { cn } from "@/lib/cn";

const ENGINE_LABELS: Record<EvaluationEngine, string> = {
  gemini: "Gemini",
  mock: "Rúbrica local",
};

const HABIT_HIDDEN_NOTE = `Oculto por privacidad: menos de ${MIN_PARTICIPANTS_FOR_DISTRIBUTION} participantes`;

const SECTIONS = [
  { id: "resumen", label: "Resumen", icon: LayoutDashboard },
  { id: "brechas", label: "Brechas", icon: AlertTriangle },
  { id: "entidades", label: "Entidades", icon: Table2 },
  { id: "seguimiento", label: "Seguimiento real", icon: GraduationCap },
  { id: "linea-base", label: "Línea base 2026", icon: Clock },
] as const;

/**
 * Seguimiento real 2026 (Power BI, seudonimizado). Independiente del tablero de
 * práctica: si falla o no está cargado, la sección simplemente no aparece.
 */
async function fetchSeguimiento(): Promise<SeguimientoData | null> {
  try {
    const res = await fetch("/api/seguimiento", { cache: "no-store" });
    if (!res.ok) return null;
    const json = (await res.json()) as SeguimientoResponse;
    return json.available ? json : null;
  } catch {
    return null;
  }
}

function formatTimestamp(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("es-CO", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function resolvePowerBiUrl(): string | null {
  const candidate = process.env.NEXT_PUBLIC_POWERBI_URL?.trim() ?? "";
  return candidate.startsWith("https://") ? candidate : null;
}

function buildDashboardUrl(filters: ImpactFiltersState): string {
  const params = new URLSearchParams();
  if (filters.entityId !== "all") params.set("entityId", filters.entityId);
  if (filters.week !== "all") params.set("week", filters.week);
  if (filters.engine !== "all") params.set("engine", filters.engine);
  const queryString = params.toString();
  return queryString ? `/api/dashboard?${queryString}` : "/api/dashboard";
}

function scrollToSectionById(sectionId: string) {
  document
    .getElementById(sectionId)
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function ImpactoPage() {
  const powerBiUrl = resolvePowerBiUrl();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [entityOptions, setEntityOptions] = useState<ImpactEntityOption[]>([]);
  const [filters, setFilters] = useState<ImpactFiltersState>(INITIAL_IMPACT_FILTERS);
  const [seguimiento, setSeguimiento] = useState<SeguimientoData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<string>(SECTIONS[0].id);

  const loadDashboard = useCallback(
    async (
      isManual = false,
      activeFilters: ImpactFiltersState = INITIAL_IMPACT_FILTERS
    ) => {
      if (isManual) setIsRefreshing(true);
      void fetchSeguimiento().then(setSeguimiento);
      try {
        const res = await fetch(buildDashboardUrl(activeFilters), {
          cache: "no-store",
        });
        if (res.status === 401) {
          setData(null);
          window.location.replace("/login?next=/impacto");
          return;
        }
        if (res.status === 403) {
          setData(null);
          window.location.replace("/");
          return;
        }
        if (!res.ok) throw new Error("No se pudo consultar el tablero.");
        const json = (await res.json()) as DashboardResponse;
        setData(json);
        setEntityOptions((current) =>
          current.length > 0
            ? current
            : json.entityComparison.map((e) => ({
                entityId: e.entityId,
                entityName: e.entityName,
              }))
        );
        setError(null);
      } catch {
        setError("Error cargando métricas en tiempo real.");
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    []
  );

  function handleFiltersChange(next: ImpactFiltersState) {
    setFilters(next);
    void loadDashboard(true, next);
  }

  useEffect(() => {
    void loadDashboard(false, INITIAL_IMPACT_FILTERS);

    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        setData(null);
        setIsLoading(true);
        void loadDashboard(false, INITIAL_IMPACT_FILTERS);
      }
    }

    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [loadDashboard]);

  // Marca la sección visible para el índice lateral del tablero.
  useEffect(() => {
    if (!data) return;
    const elements = SECTIONS.map((section) =>
      document.getElementById(section.id)
    ).filter((element): element is HTMLElement => element !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top
          );
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-15% 0px -60% 0px", threshold: 0.1 }
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [data, seguimiento]);

  // Privacidad (Ley 1581, #64): con menos de MIN_PARTICIPANTS_FOR_DISTRIBUTION
  // participantes, cualquier conteo, promedio o tasa describe a personas concretas.
  // Una sola política para todo el tablero, para que ninguna tarjeta se desincronice.
  const privacy = getImpactPrivacyPolicy(data?.kpis.participants ?? 0);
  const showAggregates = privacy.showAggregates;
  const showHabitKpis = showAggregates;

  const visibleSections = SECTIONS.filter(
    (section) => section.id !== "seguimiento" || seguimiento !== null
  );

  const sectionLinks = (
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
              scrollToSectionById(id);
            }}
            className={cn(
              "flex min-h-11 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-semibold transition-colors duration-150 ease-confia active:scale-[0.97]",
              isActive
                ? "bg-primary text-on-color"
                : "text-muted hover:bg-primary-soft hover:text-ink",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            {label}
          </a>
        );
      })}
    </nav>
  );

  return (
    <div className="niebla-roja flex min-h-[calc(100dvh-4rem)] w-full flex-col lg:flex-row">
      {/* Índice lateral sticky que acompaña el scroll en móvil y escritorio */}
      <aside className="glass-surface sticky top-14 z-30 border-b border-primary-border/50 px-4 py-2.5 backdrop-blur-md sm:top-16 lg:z-10 lg:h-[calc(100dvh-4rem)] lg:w-60 lg:shrink-0 lg:self-start lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-4">
        <p className="hidden px-3.5 pb-2 text-xs font-bold uppercase tracking-[0.12em] text-muted lg:block">
          Tablero
        </p>
        {sectionLinks}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-interactive">
              Alcaldía de Bogotá · Lectura en vivo
            </p>
            <h1 className="mt-1 font-display text-3xl font-black tracking-tight text-ink sm:text-4xl">
              Impacto y brechas de confianza
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
              Consolida los datos oficiales de la Alcaldía (encuestas de percepción
              SEP 2026, seguimiento de cursos Cuidadores 2026 e informe FT-177) con
              las prácticas evaluadas en vivo por competencia y entidad.
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
            <Badge tone="interactive">
              <span
                className="voice-pulse-dot h-1.5 w-1.5 rounded-full bg-current"
                aria-hidden="true"
              />
              En vivo
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadDashboard(true, filters)}
              disabled={isRefreshing}
              loading={isRefreshing}
              leadingIcon={
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              }
            >
              Actualizar sin caché
            </Button>
            {data ? (
              <span className="tabular-nums text-xs text-muted">
                Actualizado {formatTimestamp(data.generatedAt)}
              </span>
            ) : null}
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-6">
            <Skeleton className="h-36 w-full" />
            <div className="grid gap-4 lg:grid-cols-12">
              <Skeleton className="h-96 w-full lg:col-span-8" />
              <Skeleton className="h-96 w-full lg:col-span-4" />
            </div>
            <Skeleton className="h-72 w-full" />
          </div>
        ) : error || !data ? (
          <Card>
            <Alert tone="critical" role="alert" title="No hay datos disponibles">
              {error ?? "No hay datos disponibles."}
            </Alert>
          </Card>
        ) : (
          <>
            <ImpactFiltersBar
              filters={filters}
              entityOptions={entityOptions}
              powerBiUrl={powerBiUrl}
              hasSeguimiento={seguimiento !== null}
              onChange={handleFiltersChange}
              onJumpToSeguimiento={() => {
                setActiveSection("seguimiento");
                scrollToSectionById("seguimiento");
              }}
            />

            <section id="resumen" className="flex scroll-mt-28 flex-col gap-4 lg:scroll-mt-24">
              {privacy.showDemoSessionsNotice && (data.kpis.demoSessions ?? 0) > 0 ? (
                <Alert tone="info" title="Datos oficiales integrados · Alcaldía de Bogotá">
                  Integra los registros históricos del programa{" "}
                  <strong>Cuidadores de la Confianza 2026</strong> (5.773 servidores,
                  18.289 asistencias, encuestas SEP 2026 e informe FT-177) con las
                  prácticas evaluadas en tiempo real en PostgreSQL.
                </Alert>
              ) : null}

              {/* Tira de KPIs: una sola tarjeta con celdas separadas por líneas */}
              <Card padding="none" className="overflow-hidden">
                <div className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-4">
                  <div className="bg-surface p-5">
                    <Stat
                      label="Sesiones evaluadas"
                      value={
                        showAggregates ? <CountUp value={data.kpis.totalSessions} /> : "—"
                      }
                      hint={showAggregates ? "Últimas 4 semanas" : HABIT_HIDDEN_NOTE}
                      icon={<BarChart3 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
                    />
                  </div>
                  <div className="bg-surface p-5">
                    <Stat
                      label="Promedio distrital por ejes"
                      value={
                        showAggregates ? (
                          <>
                            <CountUp value={data.kpis.overallAverage} decimals={1} />
                            <span className="text-base font-normal text-muted"> / 10</span>
                          </>
                        ) : (
                          "—"
                        )
                      }
                      hint={showAggregates ? "4 ejes del Modelo de Servicio" : HABIT_HIDDEN_NOTE}
                      icon={<Target className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
                    />
                  </div>
                  <div className="bg-surface p-5">
                    <Stat
                      label="Entidades priorizadas (FT-177)"
                      value={<CountUp value={data.kpis.activeEntities} />}
                      hint="Red CADE · Alcaldías · Hábitat"
                      icon={<Layers className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
                    />
                  </div>
                  <div className="bg-surface p-5">
                    <Stat
                      label="Tasa de alertas (≥ 0.6)"
                      value={
                        showAggregates ? (
                          <CountUp value={data.kpis.alertRatePercent} suffix="%" />
                        ) : (
                          "—"
                        )
                      }
                      hint={showAggregates ? "Tono defensivo o sin ruta P2.9" : HABIT_HIDDEN_NOTE}
                      tone="warning"
                      icon={
                        <AlertTriangle
                          className="h-4 w-4"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      }
                    />
                  </div>
                </div>
              </Card>

              <Card padding="none" className="overflow-hidden">
                <div className="flex flex-col gap-1 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <h2 className="font-display text-lg font-bold text-ink">
                    Hábito de práctica
                  </h2>
                  <p className="text-xs text-muted">
                    Identidad anónima (cookie opaca), sin datos personales.
                  </p>
                </div>
                <div className="grid gap-px bg-line sm:grid-cols-2">
                  <div className="bg-surface p-5">
                    <Stat
                      label="Participantes"
                      value={
                        showHabitKpis ? (
                          <CountUp value={data.kpis.participants} />
                        ) : (
                          "—"
                        )
                      }
                      hint={
                        showHabitKpis ? (
                          <span className="tabular-nums">
                            1 práctica: {data.kpis.sessionsDistribution.one} · 2:{" "}
                            {data.kpis.sessionsDistribution.two} · 3+:{" "}
                            {data.kpis.sessionsDistribution.threePlus}
                          </span>
                        ) : (
                          HABIT_HIDDEN_NOTE
                        )
                      }
                      icon={<UserRound className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
                    />
                  </div>
                  <div className="bg-surface p-5">
                    <Stat
                      label="Vuelven (3+ prácticas)"
                      value={
                        showHabitKpis ? (
                          <CountUp value={data.kpis.repeatRatePercent} suffix="%" />
                        ) : (
                          "—"
                        )
                      }
                      hint={
                        showHabitKpis
                          ? `Línea base 2026: ${BASELINE_2026.threePlusRatePercent}% llegó a 3+ sesiones`
                          : HABIT_HIDDEN_NOTE
                      }
                      tone="positive"
                      icon={<RefreshCw className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
                    />
                  </div>
                </div>
              </Card>

              {data.latestPractice ? (
                <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <Radio
                      className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
                        Última práctica registrada
                      </p>
                      <p className="mt-1 text-sm font-medium text-ink">
                        {privacy.showLatestPracticeDetails
                          ? `${data.latestPractice.serverName} · `
                          : null}
                        <span className="text-muted">
                          {data.latestPractice.entityName}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {data.latestPractice.scenarioTitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {privacy.showLatestPracticeDetails ? (
                      <span className="tabular-nums inline-flex items-baseline gap-1 rounded-full bg-canvas-subtle px-3 py-1 text-sm font-bold text-ink">
                        {data.latestPractice.overallScore.toFixed(1)}
                        <span className="text-xs font-normal text-muted">
                          / 10
                        </span>
                      </span>
                    ) : (
                      <Badge tone="neutral">
                        Alias y puntaje ocultos (&lt;{" "}
                        {MIN_PARTICIPANTS_FOR_DISTRIBUTION} participantes)
                      </Badge>
                    )}
                    <Badge tone="neutral">
                      Motor:{" "}
                      {ENGINE_LABELS[data.latestPractice.evaluationEngine]}
                    </Badge>
                  </div>
                </Card>
              ) : null}
            </section>

            <section
              id="brechas"
              className="grid scroll-mt-28 gap-6 lg:scroll-mt-24 lg:grid-cols-12"
            >
              <Card className="min-w-0 lg:col-span-8">
                <SectionHeader
                  title="Evolución semanal por competencia"
                  description="Evolución semanal en los 4 ejes del Modelo de Servicio (Directiva 010 de 2025)."
                  actions={
                    <span className="text-xs text-muted">
                      Fuente:{" "}
                      {data.source === "database" ? "PostgreSQL" : "Datos locales"}
                    </span>
                  }
                />
                <div className="mt-4">
                  {showAggregates ? (
                    <WeeklyEvolutionChart
                      data={data.weeklyEvolution}
                      highlightedCompetency={filters.competency}
                    />
                  ) : (
                    <p className="rounded-sm bg-canvas-subtle p-4 text-sm text-muted">
                      {HABIT_HIDDEN_NOTE}.
                    </p>
                  )}
                </div>
              </Card>

              {/* Única tarjeta rojo sólido de la vista: Brecha prioritaria (§21) */}
              <Card
                surface="primary"
                className="flex min-w-0 flex-col justify-between shadow-raised lg:col-span-4"
              >
                <div>
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-on-color/85">
                    <AlertTriangle
                      className="h-4 w-4"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    Brecha prioritaria detectada
                  </p>
                  {showAggregates ? (
                    <>
                      <h2 className="mt-3 font-display text-2xl font-black leading-tight text-on-color">
                        {data.priorityGap.entityName}
                      </h2>
                      <p className="tabular-nums mt-3 font-display text-5xl font-black leading-none text-on-color">
                        {data.priorityGap.averageScore.toFixed(1)}
                        <span className="ml-1.5 text-lg font-medium text-on-color/80">
                          / 10
                        </span>
                      </p>
                      <span className="mt-3 inline-flex rounded-full bg-on-color/20 px-3 py-1 text-xs font-semibold text-on-color">
                        Eje {data.priorityGap.axis}: {data.priorityGap.label}
                      </span>
                      <p className="mt-4 text-sm leading-relaxed text-on-color/95">
                        {data.priorityGap.recommendation}
                      </p>
                    </>
                  ) : (
                    <p className="mt-3 text-sm leading-relaxed text-on-color/95">
                      {HABIT_HIDDEN_NOTE}. La entidad y el puntaje de la brecha se
                      muestran desde {MIN_PARTICIPANTS_FOR_DISTRIBUTION} participantes.
                    </p>
                  )}
                </div>

                <p className="mt-6 rounded-sm bg-on-color/15 p-3 text-xs leading-relaxed text-on-color/90">
                  Datos agregados en cumplimiento de la Ley 1581 de 2012 (sin PII
                  ciudadano ni cédulas de servidores).
                </p>
              </Card>
            </section>

            <section id="entidades" className="scroll-mt-28 lg:scroll-mt-24">
              <Card padding="none" className="overflow-hidden">
                <div className="border-b border-line px-5 py-4">
                  <SectionHeader
                    title="Comparativa entre entidades priorizadas (FT-177)"
                    description="Sesiones, competencias y alertas por entidad piloto."
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                    <thead className="border-b border-line bg-surface-muted text-xs uppercase tracking-[0.12em] text-muted">
                      <tr>
                        <th scope="col" className="px-5 py-3 font-semibold">
                          Entidad
                        </th>
                        <th scope="col" className="px-5 py-3 text-right font-semibold">
                          Sesiones
                        </th>
                        <th
                          scope="col"
                          className={cn(
                            "px-5 py-3 text-right font-semibold",
                            filters.competency === "empathy" ? "bg-interactive-soft text-interactive" : ""
                          )}
                        >
                          Empatía
                        </th>
                        <th
                          scope="col"
                          className={cn(
                            "px-5 py-3 text-right font-semibold",
                            filters.competency === "clarity" ? "bg-interactive-soft text-interactive" : ""
                          )}
                        >
                          Claridad
                        </th>
                        <th
                          scope="col"
                          className={cn(
                            "px-5 py-3 text-right font-semibold",
                            filters.competency === "deescalation" ? "bg-interactive-soft text-interactive" : ""
                          )}
                        >
                          Tensión
                        </th>
                        <th
                          scope="col"
                          className={cn(
                            "px-5 py-3 text-right font-semibold",
                            filters.competency === "resolution" ? "bg-interactive-soft text-interactive" : ""
                          )}
                        >
                          Resolución P2.9
                        </th>
                        <th scope="col" className="px-5 py-3 text-right font-semibold">
                          Promedio
                        </th>
                        <th scope="col" className="px-5 py-3 text-right font-semibold">
                          Alertas
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {data.entityComparison.map((row) => {
                        const showRowMetrics = showEntityComparisonMetrics(
                          row.sessions,
                          data.kpis.participants,
                        );

                        return (
                        <tr key={row.entityId} className="hover:bg-surface-muted">
                          <td className="px-5 py-4 font-medium text-ink">
                            {row.entityName}
                          </td>
                          <td className="tabular-nums px-5 py-4 text-right text-muted">
                            {showRowMetrics ? row.sessions : "—"}
                          </td>
                          <td
                            className={cn(
                              "tabular-nums px-5 py-4 text-right",
                              filters.competency === "empathy" ? "bg-interactive-soft/60 font-bold text-interactive" : ""
                            )}
                          >
                            {showRowMetrics ? row.empathy.toFixed(1) : "—"}
                          </td>
                          <td
                            className={cn(
                              "tabular-nums px-5 py-4 text-right",
                              filters.competency === "clarity" ? "bg-interactive-soft/60 font-bold text-interactive" : ""
                            )}
                          >
                            {showRowMetrics ? row.clarity.toFixed(1) : "—"}
                          </td>
                          <td
                            className={cn(
                              "tabular-nums px-5 py-4 text-right",
                              filters.competency === "deescalation" ? "bg-interactive-soft/60 font-bold text-interactive" : ""
                            )}
                          >
                            {showRowMetrics ? row.deescalation.toFixed(1) : "—"}
                          </td>
                          <td
                            className={cn(
                              "tabular-nums px-5 py-4 text-right font-semibold",
                              filters.competency === "resolution" ? "bg-interactive-soft/60 font-bold text-interactive" : ""
                            )}
                          >
                            {showRowMetrics ? row.resolution.toFixed(1) : "—"}
                          </td>
                          <td className="tabular-nums px-5 py-4 text-right font-bold text-interactive">
                            {showRowMetrics ? row.average.toFixed(1) : "—"}
                          </td>
                          <td className="px-5 py-4 text-right">
                            <Badge tone="neutral" className="tabular-nums">
                              {showRowMetrics ? `${row.alertRatePercent}%` : "—"}
                            </Badge>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {/* Nota de #72, perdida al fusionar #75: explica las filas con «—». */}
                {data.entityComparison.some(
                  (row) => !showEntityComparisonMetrics(row.sessions, data.kpis.participants)
                ) ? (
                  <p className="border-t border-line px-5 py-3 text-xs text-muted">
                    Las filas con menos de {MIN_PARTICIPANTS_FOR_DISTRIBUTION} sesiones (o
                    con menos de {MIN_PARTICIPANTS_FOR_DISTRIBUTION} participantes en el
                    tablero) muestran «—» en todas sus columnas por privacidad (Ley 1581 de
                    2012).
                  </p>
                ) : null}
              </Card>
            </section>

            {seguimiento ? (
              <section id="seguimiento" className="scroll-mt-28 lg:scroll-mt-24">
                <RealFollowUpPanel data={seguimiento} powerBiUrl={powerBiUrl} />
              </section>
            ) : null}

            <section id="linea-base" className="scroll-mt-28 lg:scroll-mt-24">
              <Baseline2026Panel />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
