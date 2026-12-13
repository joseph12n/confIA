"use client";

import { useMemo, useState } from "react";
import { Database, ExternalLink, GraduationCap, Search, ShieldCheck, Star, UserRound, UsersRound } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, SectionHeader, Stat, controlClasses } from "@/components/ui";
import { CHART_COLORS } from "@/lib/chart-theme";
import {
  CERTIFICATION_SESSIONS,
  MIN_PEOPLE_PER_COHORT,
  MIN_PEOPLE_PER_ENTITY,
  type SeguimientoData,
} from "@/lib/seguimiento";

/**
 * Seguimiento real del programa 2026 (Power BI), calculado en vivo sobre las
 * asistencias seudonimizadas de la base. Dueño: Juan Felipe.
 */

const NUMBER = new Intl.NumberFormat("es-CO");
const fmt = (value: number) => NUMBER.format(value);
const fmtPct = (value: number) =>
  `${value.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;

const SERIES = {
  newPeople: { name: "Personas nuevas", color: CHART_COLORS.empathy },
  returning: { name: "Personas que vuelven", color: CHART_COLORS.clarity },
} as const;

function formatDate(value: string): string {
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
}

function FunnelBar({
  label,
  people,
  total,
  emphasis,
}: {
  label: string;
  people: number;
  total: number;
  emphasis?: boolean;
}) {
  const share = total > 0 ? (people / total) * 100 : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className={emphasis ? "font-semibold text-ink" : "text-ink"}>{label}</span>
        <span className="tabular-nums text-muted">
          <span className="font-semibold text-ink">{fmt(people)}</span> · {fmtPct(Math.round(share * 10) / 10)}
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-canvas-subtle">
        <div
          className={emphasis ? "h-full rounded-full bg-positive" : "h-full rounded-full bg-interactive"}
          style={{ width: `${share}%` }}
        />
      </div>
    </div>
  );
}

type EntitySortKey = "people" | "attendances" | "certified";

export function RealFollowUpPanel({
  data,
  powerBiUrl = null,
}: Readonly<{
  data: SeguimientoData;
  powerBiUrl?: string | null;
}>) {
  const { kpis, funnel } = data;
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [entityQuery, setEntityQuery] = useState<string>("");
  const [entitySort, setEntitySort] = useState<EntitySortKey>("people");

  const funnelTotal = funnel.one + funnel.two + funnel.threePlus;
  const filteredMonthly = useMemo(
    () =>
      selectedMonth === "all"
        ? data.monthly
        : data.monthly.filter((m) => m.month === selectedMonth),
    [data.monthly, selectedMonth]
  );

  const chartData = filteredMonthly.map((m) => ({
    month: m.month.slice(0, 3),
    fullMonth: m.month,
    newPeople: m.newPeople,
    returning: Math.max(0, m.people - m.newPeople),
    attendances: m.attendances,
    sessions: m.sessions,
  }));

  const filteredEntities = useMemo(() => {
    const q = entityQuery.trim().toLowerCase();
    const matched = q
      ? data.entities.rows.filter((row) =>
          row.entity.toLowerCase().includes(q)
        )
      : data.entities.rows;

    return [...matched].sort((a, b) => {
      if (entitySort === "attendances") return b.attendances - a.attendances;
      if (entitySort === "certified") {
        return b.certifiedRatePercent - a.certifiedRatePercent;
      }
      return b.people - a.people;
    });
  }, [data.entities.rows, entityQuery, entitySort]);

  const filteredCohorts = useMemo(
    () =>
      selectedMonth === "all"
        ? data.cohorts
        : data.cohorts.filter((c) => c.month === selectedMonth),
    [data.cohorts, selectedMonth]
  );

  return (
    <div className="flex flex-col gap-4">
      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <SectionHeader
            id="seguimiento-real-title"
            eyebrow={`${formatDate(data.period.from)} – ${formatDate(data.period.to)} · Power BI del programa`}
            title="Seguimiento real 2026 · Cuidadores de la Confianza"
            description={
              <>
                Calculado en vivo sobre{" "}
                <span className="tabular-nums">{fmt(kpis.attendances)}</span> asistencias
                reales seudonimizadas: sin nombres, documentos, contactos ni datos
                sensibles. No son prácticas de ConfIA.
              </>
            }
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {powerBiUrl ? (
                  <a
                    href={powerBiUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-interactive/30 bg-interactive-soft px-3 text-xs font-semibold text-interactive transition-colors hover:bg-interactive hover:text-on-color"
                  >
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                    Abrir Power BI oficial
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-positive-bg px-3 py-1 text-xs font-semibold text-positive">
                    <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                    Dataset Power BI seudonimizado (Ley 1581)
                  </span>
                )}
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-canvas-subtle text-interactive">
                  <Database className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </span>
              </div>
            }
          />
        </div>

        <div className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-4">
          <div className="bg-surface p-5">
            <Stat
              label="Servidores formados"
              value={fmt(kpis.people)}
              hint={
                <span className="tabular-nums">
                  {fmt(kpis.sessions)} sesiones · {fmt(kpis.entities)} entidades
                </span>
              }
              icon={<UsersRound className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
            />
          </div>
          <div className="bg-surface p-5">
            <Stat
              label={`Listos para certificar (${CERTIFICATION_SESSIONS}+ sesiones)`}
              value={fmtPct(kpis.certifiedRatePercent)}
              hint={<span className="tabular-nums">{fmt(funnel.threePlus)} personas</span>}
              tone="positive"
              icon={<GraduationCap className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
            />
          </div>
          <div className="bg-surface p-5">
            <Stat
              label="Asistieron una sola vez"
              value={fmtPct(kpis.singleSessionRatePercent)}
              hint={
                <span className="tabular-nums">
                  Promedio: {kpis.avgSessionsPerPerson.toLocaleString("es-CO")} asistencias por persona
                </span>
              }
              tone="warning"
              icon={<UserRound className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
            />
          </div>
          <div className="bg-surface p-5">
            <Stat
              label="Satisfacción general"
              value={
                kpis.avgSatisfaction === null ? (
                  "—"
                ) : (
                  <>
                    {kpis.avgSatisfaction.toLocaleString("es-CO")}
                    <span className="text-base font-normal text-muted"> / 5</span>
                  </>
                )
              }
              hint={
                kpis.avgQuizPercent === null
                  ? "Encuesta de cierre de sesión"
                  : `Cuestionario: ${fmtPct(kpis.avgQuizPercent)} de aciertos`
              }
              icon={<Star className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
            />
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="min-w-0 lg:col-span-8">
          <SectionHeader
            title="Personas por mes"
            description="Quienes llegan por primera vez frente a quienes vuelven."
            actions={
              <div className="w-44">
                <label htmlFor="seguimiento-month-filter" className="sr-only">
                  Filtrar por mes
                </label>
                <select
                  id="seguimiento-month-filter"
                  value={selectedMonth}
                  onChange={(event) => setSelectedMonth(event.target.value)}
                  className={controlClasses}
                >
                  <option value="all">Todos los meses</option>
                  {data.monthly.map((m) => (
                    <option key={m.month} value={m.month}>
                      {m.month}
                    </option>
                  ))}
                </select>
              </div>
            }
          />
          <div className="mt-4 h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12, fill: CHART_COLORS.axis }}
                  axisLine={{ stroke: CHART_COLORS.grid }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: CHART_COLORS.axis }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => fmt(v)}
                />
                <Tooltip
                  cursor={{ fill: CHART_COLORS.grid, opacity: 0.4 }}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullMonth ?? ""}
                  formatter={(value: number, name: string) => [fmt(value), name]}
                  contentStyle={{
                    backgroundColor: CHART_COLORS.surface,
                    border: `1px solid ${CHART_COLORS.border}`,
                    borderRadius: 10,
                    fontSize: 12,
                    color: CHART_COLORS.ink,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, color: CHART_COLORS.ink }} iconType="circle" />
                <Bar
                  dataKey="newPeople"
                  name={SERIES.newPeople.name}
                  stackId="people"
                  fill={SERIES.newPeople.color}
                  stroke={CHART_COLORS.surface}
                  strokeWidth={2}
                  maxBarSize={36}
                />
                <Bar
                  dataKey="returning"
                  name={SERIES.returning.name}
                  stackId="people"
                  fill={SERIES.returning.color}
                  stroke={CHART_COLORS.surface}
                  strokeWidth={2}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="flex min-w-0 flex-col gap-4 lg:col-span-4">
          <SectionHeader
            title="Camino a la certificación"
            description="Sesiones distintas a las que asistió cada persona."
          />
          <FunnelBar label="1 sesión" people={funnel.one} total={funnelTotal} />
          <FunnelBar label="2 sesiones (a una de certificar)" people={funnel.two} total={funnelTotal} />
          <FunnelBar
            label={`${CERTIFICATION_SESSIONS} o más sesiones`}
            people={funnel.threePlus}
            total={funnelTotal}
            emphasis
          />
          <p className="mt-auto rounded-sm bg-canvas-subtle p-3 text-xs leading-relaxed text-muted">
            <span className="tabular-nums font-semibold text-ink">{fmt(funnel.two)}</span>{" "}
            personas están a una sola sesión de certificarse: el grupo con mayor retorno
            esperado para un recordatorio o una micro-práctica en ConfIA.
          </p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card padding="none" className="min-w-0 overflow-hidden lg:col-span-5">
          <div className="border-b border-line px-5 py-4">
            <SectionHeader
              title="Cohortes por mes de ingreso"
              description="De quienes llegaron ese mes, cuántos volvieron y cuántos se certificaron."
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] border-collapse text-left text-sm">
              <thead className="border-b border-line bg-surface-muted text-xs uppercase tracking-[0.12em] text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Mes</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Nuevos</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Volvieron</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Certificados</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredCohorts.map((row) => (
                  <tr key={row.month} className="hover:bg-surface-muted">
                    <td className="px-5 py-3 font-medium text-ink">{row.month}</td>
                    <td className="tabular-nums px-5 py-3 text-right text-muted">{fmt(row.newPeople)}</td>
                    <td className="tabular-nums px-5 py-3 text-right">{fmtPct(row.returnRatePercent)}</td>
                    <td className="tabular-nums px-5 py-3 text-right font-semibold text-interactive">
                      {fmtPct(row.certifiedRatePercent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-line px-5 py-3 text-xs text-muted">
            Las cohortes recientes tienen menos tiempo para volver. Se omiten cohortes con
            menos de {MIN_PEOPLE_PER_COHORT} personas.
          </p>
        </Card>

        <Card padding="none" className="min-w-0 overflow-hidden lg:col-span-7">
          <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeader
              title="Certificación por entidad"
              description="Entidades con más servidores formados en 2026."
            />
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-44">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <label htmlFor="seguimiento-entity-search" className="sr-only">
                  Buscar entidad
                </label>
                <input
                  id="seguimiento-entity-search"
                  type="search"
                  value={entityQuery}
                  onChange={(event) => setEntityQuery(event.target.value)}
                  placeholder="Buscar entidad…"
                  className={`${controlClasses} pl-8`}
                />
              </div>
              <div className="w-40">
                <label htmlFor="seguimiento-entity-sort" className="sr-only">
                  Ordenar entidades
                </label>
                <select
                  id="seguimiento-entity-sort"
                  value={entitySort}
                  onChange={(event) =>
                    setEntitySort(event.target.value as EntitySortKey)
                  }
                  className={controlClasses}
                >
                  <option value="people">Más personas</option>
                  <option value="attendances">Más asistencias</option>
                  <option value="certified">Mayor % certif.</option>
                </select>
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead className="border-b border-line bg-surface-muted text-xs uppercase tracking-[0.12em] text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Entidad</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Personas</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Asistencias</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Certificados</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredEntities.map((row) => (
                  <tr key={row.entity} className="hover:bg-surface-muted">
                    <td className="px-5 py-3 font-medium text-ink">{row.entity}</td>
                    <td className="tabular-nums px-5 py-3 text-right text-muted">{fmt(row.people)}</td>
                    <td className="tabular-nums px-5 py-3 text-right text-muted">{fmt(row.attendances)}</td>
                    <td className="tabular-nums px-5 py-3 text-right font-semibold text-interactive">
                      {fmtPct(row.certifiedRatePercent)}
                    </td>
                  </tr>
                ))}
                {filteredEntities.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-6 text-center text-sm text-muted">
                      Ninguna entidad coincide con “{entityQuery}”.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <p className="border-t border-line px-5 py-3 text-xs text-muted">
            {data.entities.notShown > 0
              ? `${fmt(data.entities.notShown)} entidades más no caben en la tabla. `
              : null}
            {data.entities.suppressed > 0
              ? `${fmt(data.entities.suppressed)} entidades con menos de ${MIN_PEOPLE_PER_ENTITY} personas no se muestran por privacidad (Ley 1581 de 2012). `
              : null}
            Una persona cuenta en cada entidad por la que asistió.
          </p>
        </Card>
      </div>
    </div>
  );
}
