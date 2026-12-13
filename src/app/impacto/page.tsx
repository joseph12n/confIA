"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  FlaskConical,
  Info,
  Loader2,
  Radio,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { Baseline2026Panel } from "@/components/impact/Baseline2026Panel";
import { WeeklyEvolutionChart } from "@/components/impact/WeeklyEvolutionChart";
import {
  BASELINE_2026,
  getImpactPrivacyPolicy,
  MIN_PARTICIPANTS_FOR_DISTRIBUTION,
  showEntityComparisonMetrics,
} from "@/lib/baseline-2026";
import type {
  DashboardResponse,
  EntityComparison,
  EvaluationEngine,
  LatestPractice,
  PriorityGap,
} from "@/lib/schemas";

const ENGINE_LABELS: Record<EvaluationEngine, string> = {
  gemini: "Gemini",
  mock: "Simulado (sin IA)",
};

const PRIVACY_HIDDEN_NOTE = `Oculto por privacidad: menos de ${MIN_PARTICIPANTS_FOR_DISTRIBUTION} participantes`;

function LatestPracticeBanner({
  latest,
  showDetails,
}: {
  latest: LatestPractice;
  showDetails: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-[#1E3A8A] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <Radio
          className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A8A]"
          aria-hidden="true"
        />
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-[#1E3A8A]">
            Última práctica registrada
          </div>
          <p className="mt-0.5 text-sm font-medium text-[#0F172A]">
            {showDetails ? (
              <>
                {latest.serverName} ·{" "}
                <span className="text-[#475569]">{latest.entityName}</span> —{" "}
                {latest.scenarioTitle}
              </>
            ) : (
              <>
                <span className="text-[#475569]">{latest.entityName}</span> —{" "}
                {latest.scenarioTitle}
              </>
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {showDetails ? (
          <span className="tabular-nums rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-sm font-bold text-[#0F172A]">
            {latest.overallScore.toFixed(1)} / 10
          </span>
        ) : (
          <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#475569]">
            Alias y puntaje ocultos (&lt; {MIN_PARTICIPANTS_FOR_DISTRIBUTION}{" "}
            participantes)
          </span>
        )}
        <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-xs font-medium text-[#475569]">
          Motor: {ENGINE_LABELS[latest.evaluationEngine]}
        </span>
      </div>
    </div>
  );
}

function PriorityGapCard({
  priorityGap,
  showAggregates,
}: {
  priorityGap: PriorityGap;
  showAggregates: boolean;
}) {
  return (
    <div className="flex flex-col justify-between rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-5 lg:col-span-4">
      {showAggregates ? (
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#D97706]">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            Brecha prioritaria detectada
          </div>
          <h2 className="mt-2 text-lg font-bold text-[#0F172A]">
            {priorityGap.entityName}
          </h2>
          <div className="mt-1 flex items-center gap-2">
            <span className="rounded border border-[#FDE68A] bg-white px-2 py-0.5 text-xs font-semibold text-[#0F172A]">
              Eje {priorityGap.axis}: {priorityGap.label}
            </span>
            <span className="tabular-nums text-sm font-bold text-[#DC2626]">
              {priorityGap.averageScore.toFixed(1)} / 10
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#0F172A]">
            {priorityGap.recommendation}
          </p>
        </div>
      ) : (
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#D97706]">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            Brecha prioritaria detectada
          </div>
          <h2 className="mt-2 text-lg font-bold text-[#0F172A]">
            Muestra insuficiente para brecha prioritaria
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#475569]">
            {PRIVACY_HIDDEN_NOTE}. La identificación de entidad y puntaje de
            brecha se habilita desde {MIN_PARTICIPANTS_FOR_DISTRIBUTION}{" "}
            participantes distintos.
          </p>
        </div>
      )}

      <div className="mt-4 flex items-start gap-2 rounded-md border border-[#FDE68A] bg-white p-3 text-xs text-[#475569]">
        <AlertTriangle
          className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]"
          aria-hidden="true"
        />
        <span>
          Datos agregados en cumplimiento de la Ley 1581 de 2012 (sin PII
          ciudadano ni cédulas de servidores).
        </span>
      </div>
    </div>
  );
}

function EntityComparisonRow({
  row,
  participants,
}: {
  row: EntityComparison;
  participants: number;
}) {
  const showRowMetrics = showEntityComparisonMetrics(row.sessions, participants);

  return (
    <tr>
      <td className="px-4 py-3 font-medium text-[#0F172A]">
        {row.entityName}
      </td>
      <td className="tabular-nums px-4 py-3 text-right text-[#475569]">
        {showRowMetrics ? row.sessions : "—"}
      </td>
      <td className="tabular-nums px-4 py-3 text-right">
        {showRowMetrics ? row.empathy.toFixed(1) : "—"}
      </td>
      <td className="tabular-nums px-4 py-3 text-right">
        {showRowMetrics ? row.clarity.toFixed(1) : "—"}
      </td>
      <td className="tabular-nums px-4 py-3 text-right">
        {showRowMetrics ? row.deescalation.toFixed(1) : "—"}
      </td>
      <td className="tabular-nums px-4 py-3 text-right font-semibold">
        {showRowMetrics ? row.resolution.toFixed(1) : "—"}
      </td>
      <td className="tabular-nums px-4 py-3 text-right font-bold text-[#1E3A8A]">
        {showRowMetrics ? row.average.toFixed(1) : "—"}
      </td>
      <td className="tabular-nums px-4 py-3 text-right text-[#D97706]">
        {showRowMetrics ? `${row.alertRatePercent}%` : "—"}
      </td>
    </tr>
  );
}

export default function ImpactoPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async (isManual = false) => {
    if (isManual) setIsRefreshing(true);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (!res.ok) throw new Error("No se pudo consultar el tablero.");
      const json = (await res.json()) as DashboardResponse;
      setData(json);
      setError(null);
    } catch {
      setError("Error cargando métricas en tiempo real.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white p-8 text-sm text-[#475569]">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Cargando tablero de impacto de la Alcaldía de Bogotá...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-6 text-sm text-[#DC2626]">
        {error ?? "No hay datos disponibles."}
      </div>
    );
  }

  // Bandera única de privacidad (Ley 1581, #64): sincroniza las 7 tarjetas con
  // datos individuales para evitar inferencias cuando hay < 5 participantes.
  const privacy = getImpactPrivacyPolicy(data.kpis.participants);
  const showAggregates = privacy.showAggregates;
  const hasMaskedEntityRow = data.entityComparison.some(
    (row) => !showEntityComparisonMetrics(row.sessions, data.kpis.participants)
  );

  return (
    <div className="space-y-6">
      {/* Encabezado y botón actualizar sin caché */}
      <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">
            Tablero de Evolución — Cuidadores de la Confianza
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Práctica simulada con ciudadanos virtuales, evaluada por competencia
            y entidad. Complementa la encuesta de satisfacción, que está saturada
            (97,7 % en 4–5).
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadDashboard(true)}
          disabled={isRefreshing}
          className="inline-flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-100"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Actualizar sin caché
        </button>
      </div>

      {/* Punto de partida real: el problema que ConfIA ataca */}
      <Baseline2026Panel />

      {/* Separador: desde aquí, métricas de la práctica simulada en ConfIA */}
      <div className="flex items-center gap-2 pt-2">
        <FlaskConical className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
        <h2 className="text-base font-bold text-[#0F172A]">
          Lo que mide ConfIA · práctica simulada
        </h2>
      </div>

      {/* Aviso de datos de demostración (oculto bajo umbral para no filtrar conteos) */}
      {privacy.showDemoSessionsNotice && (data.kpis.demoSessions ?? 0) > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs text-[#475569]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#475569]" aria-hidden="true" />
          <span>
            <span className="font-semibold text-[#0F172A]">Datos de demostración:</span>{" "}
            <span className="tabular-nums">{data.kpis.demoSessions}</span> de las{" "}
            <span className="tabular-nums">{data.kpis.totalSessions}</span> sesiones
            son datos semilla para ilustrar el tablero, no prácticas reales.
          </span>
        </div>
      )}

      {/* Banner Última práctica registrada (Modo C3 bajo umbral) */}
      {data.latestPractice && (
        <LatestPracticeBanner
          latest={data.latestPractice}
          showDetails={privacy.showLatestPracticeDetails}
        />
      )}

      {/* KPIs con tabular-nums */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs font-semibold text-[#475569]">
            Sesiones evaluadas
          </div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-[#0F172A]">
            {showAggregates ? data.kpis.totalSessions : "—"}
          </div>
          <div className="mt-1 text-[11px] text-[#475569]">
            {showAggregates ? "Últimas 4 semanas" : PRIVACY_HIDDEN_NOTE}
          </div>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs font-semibold text-[#475569]">
            Promedio de las entidades piloto
          </div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-[#0F172A]">
            {showAggregates ? (
              <>
                {data.kpis.overallAverage.toFixed(1)}
                <span className="text-sm font-normal text-[#475569]"> / 10</span>
              </>
            ) : (
              "—"
            )}
          </div>
          <div className="mt-1 text-[11px] text-[#475569]">
            {showAggregates ? "4 ejes del Modelo de Servicio" : PRIVACY_HIDDEN_NOTE}
          </div>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs font-semibold text-[#475569]">
            Entidades piloto (FT-177)
          </div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-[#0F172A]">
            {data.kpis.activeEntities}
          </div>
          <div className="mt-1 text-[11px] text-[#475569]">
            Red CADE · Alcaldías · Hábitat
          </div>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs font-semibold text-[#475569]">
            Tasa de alertas (≥ 0.6)
          </div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-[#D97706]">
            {showAggregates ? `${data.kpis.alertRatePercent}%` : "—"}
          </div>
          <div className="mt-1 text-[11px] text-[#475569]">
            {showAggregates ? "Tono defensivo o sin ruta P2.9" : PRIVACY_HIDDEN_NOTE}
          </div>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs font-semibold text-[#475569]">
            Participantes (identidad anónima)
          </div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-[#0F172A]">
            {showAggregates ? data.kpis.participants : "—"}
          </div>
          <div className="tabular-nums mt-1 text-[11px] text-[#475569]">
            {showAggregates ? (
              <>
                1 práctica: {data.kpis.sessionsDistribution.one} · 2:{" "}
                {data.kpis.sessionsDistribution.two} · 3+:{" "}
                {data.kpis.sessionsDistribution.threePlus}
              </>
            ) : (
              PRIVACY_HIDDEN_NOTE
            )}
          </div>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <div className="text-xs font-semibold text-[#475569]">
            Vuelven (3+ prácticas)
          </div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-[#059669]">
            {showAggregates ? `${data.kpis.repeatRatePercent}%` : "—"}
          </div>
          <div className="tabular-nums mt-1 text-[11px] text-[#475569]">
            {showAggregates
              ? `Línea base 2026: ${BASELINE_2026.threePlusRatePercent}% llegó a 3+ sesiones`
              : PRIVACY_HIDDEN_NOTE}
          </div>
        </div>
      </div>

      {/* Evolución semanal + Brecha prioritaria */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0F172A]">
              Evolución semanal por competencia
            </h2>
            <span className="text-xs text-[#475569]">
              Fuente: {data.source === "database" ? "PostgreSQL" : "Mock Activo"}
            </span>
          </div>
          {showAggregates ? (
            <WeeklyEvolutionChart data={data.weeklyEvolution} />
          ) : (
            <div className="flex h-[300px] items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-6 text-center text-sm text-[#475569]">
              {PRIVACY_HIDDEN_NOTE}. La serie semanal por competencia se muestra
              cuando haya al menos {MIN_PARTICIPANTS_FOR_DISTRIBUTION}{" "}
              participantes distintos.
            </div>
          )}
        </div>

        <PriorityGapCard
          priorityGap={data.priorityGap}
          showAggregates={showAggregates}
        />
      </div>

      {/* Comparativa entre entidades */}
      <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
        <h2 className="text-base font-bold text-[#0F172A]">
          Comparativa entre entidades priorizadas (FT-177)
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs uppercase text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Entidad</th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  Sesiones
                </th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  Empatía
                </th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  Claridad
                </th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  Tensión
                </th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  Resolución P2.9
                </th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  Promedio
                </th>
                <th className="px-4 py-2.5 font-semibold text-right">
                  Alertas
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {data.entityComparison.map((row) => (
                <EntityComparisonRow
                  key={row.entityId}
                  row={row}
                  participants={data.kpis.participants}
                />
              ))}
            </tbody>
          </table>
        </div>
        {hasMaskedEntityRow && (
          <p className="mt-3 text-xs text-[#475569]">
            Las filas con menos de {MIN_PARTICIPANTS_FOR_DISTRIBUTION} sesiones
            (o con menos de {MIN_PARTICIPANTS_FOR_DISTRIBUTION} participantes en
            el tablero) muestran «—» en todas sus columnas numéricas por privacidad
            (Ley 1581).
          </p>
        )}
      </div>
    </div>
  );
}
