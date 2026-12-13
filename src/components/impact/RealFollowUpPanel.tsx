"use client";

import { ArrowRight, GraduationCap, Target, UserRound, UsersRound } from "lucide-react";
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
import { Card, SectionHeader, Stat } from "@/components/ui";
import { CHART_COLORS } from "@/lib/chart-theme";
import { cn } from "@/lib/cn";
import {
  CERTIFICATION_SESSIONS,
  MIN_PEOPLE_FOR_RANKING,
  type SeguimientoData,
} from "@/lib/seguimiento";

/**
 * Secciones del seguimiento real 2026 (Power BI del programa, seudonimizado).
 * Cada una es independiente para que /impacto las ordene en lectura en Z.
 * Dueño: Juan Felipe.
 */

const NUMBER = new Intl.NumberFormat("es-CO");
export const fmt = (value: number) => NUMBER.format(value);
export const fmtPct = (value: number) =>
  `${value.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;

const SERIES = {
  newPeople: { name: "Nuevas", color: CHART_COLORS.empathy },
  returning: { name: "Recurrentes", color: CHART_COLORS.clarity },
} as const;

type Data = Readonly<{ data: SeguimientoData }>;

// ---------------------------------------------------------------------------
// Fila 1 · KPIs
// ---------------------------------------------------------------------------

export function FollowUpKpis({
  data,
  showEntityCount = true,
}: Readonly<{ data: SeguimientoData; showEntityCount?: boolean }>) {
  const { kpis, funnel, opportunity } = data;
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-4">
        <div className="bg-surface p-5">
          <Stat
            label="Servidores formados"
            value={fmt(kpis.people)}
            hint={
              <span className="tabular-nums">
                {showEntityCount ? `${fmt(kpis.entities)} entidades · ` : null}
                {fmt(kpis.sessions)} sesiones
              </span>
            }
            icon={<UsersRound className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
          />
        </div>
        <div className="bg-surface p-5">
          <Stat
            label="Certificación"
            value={fmtPct(kpis.certifiedRatePercent)}
            hint={
              <span className="tabular-nums">
                {fmt(funnel.threePlus)} con {CERTIFICATION_SESSIONS}+ sesiones
              </span>
            }
            tone="positive"
            icon={<GraduationCap className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
          />
        </div>
        <div className="bg-surface p-5">
          <Stat
            label="Una sola sesión"
            value={fmtPct(kpis.singleSessionRatePercent)}
            hint={<span className="tabular-nums">{fmt(funnel.one)} servidores</span>}
            tone="warning"
            icon={<UserRound className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
          />
        </div>
        <div className="bg-surface p-5">
          <Stat
            label="A una sesión de certificar"
            value={fmt(opportunity.oneSessionAway)}
            hint={
              <span className="tabular-nums">
                +{fmt(opportunity.upliftPercent)} % de certificados posibles
              </span>
            }
            tone="interactive"
            icon={<Target className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
          />
        </div>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Fila 2 · Evolución mensual + oportunidad
// ---------------------------------------------------------------------------

export function MonthlyPeopleChart({ data }: Data) {
  const chartData = data.monthly.map((m) => ({
    month: m.month.slice(0, 3),
    fullMonth: m.month,
    newPeople: m.newPeople,
    returning: Math.max(0, m.people - m.newPeople),
  }));

  return (
    <Card className="min-w-0">
      <SectionHeader title="Servidores por mes" />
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
              isAnimationActive={false}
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
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

/** Única tarjeta en rojo sólido de la vista: cierra la Z con la acción. */
export function OpportunityCard({ data }: Data) {
  const { opportunity, funnel } = data;
  return (
    <Card surface="primary" className="flex min-w-0 flex-1 flex-col justify-between gap-6 shadow-raised">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-on-color/85">
          Oportunidad prioritaria
        </p>
        <p className="tabular-nums mt-3 font-display text-6xl font-black leading-none text-on-color">
          {fmt(opportunity.oneSessionAway)}
        </p>
        <p className="mt-2 text-base font-semibold leading-snug text-on-color">
          servidores a una sesión de certificarse
        </p>
        <p className="tabular-nums mt-4 text-sm leading-relaxed text-on-color/95">
          Si completan la tercera, los certificados pasan de {fmt(funnel.threePlus)} a{" "}
          {fmt(funnel.threePlus + opportunity.oneSessionAway)} (+{fmt(opportunity.upliftPercent)} %).
        </p>
      </div>
      <p className="flex items-start gap-2 rounded-sm bg-on-color/15 p-3 text-sm leading-relaxed text-on-color">
        <ArrowRight className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        Convocarlos primero y reforzar con práctica en ConfIA.
      </p>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Fila 3 · Retención por cohorte + certificación por entidad
// ---------------------------------------------------------------------------

export function CohortTable({ data }: Data) {
  return (
    <Card padding="none" className="min-w-0 overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <SectionHeader title="Retención por mes de ingreso" />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-line bg-surface-muted text-xs uppercase tracking-[0.08em] text-muted sm:tracking-[0.12em]">
            <tr>
              <th scope="col" className="px-2.5 py-3 sm:px-5 font-semibold">Ingreso</th>
              <th scope="col" className="px-2.5 py-3 sm:px-5 text-right font-semibold">Nuevos</th>
              <th scope="col" className="px-2.5 py-3 sm:px-5 text-right font-semibold">
                <span className="sm:hidden">Vuelven</span>
                <span className="hidden sm:inline">Volvieron</span>
              </th>
              <th scope="col" className="px-2.5 py-3 sm:px-5 text-right font-semibold">
                <span className="sm:hidden">Certif.</span>
                <span className="hidden sm:inline">Certificados</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.cohorts.map((row) => (
              <tr key={row.month} className="hover:bg-surface-muted">
                <td className="px-2.5 py-2.5 sm:px-5 font-medium text-ink">{row.month}</td>
                <td className="tabular-nums px-2.5 py-2.5 sm:px-5 text-right text-muted">{fmt(row.newPeople)}</td>
                <td className="tabular-nums px-2.5 py-2.5 sm:px-5 text-right">{fmtPct(row.returnRatePercent)}</td>
                <td className="tabular-nums px-2.5 py-2.5 sm:px-5 text-right font-semibold text-interactive">
                  {fmtPct(row.certifiedRatePercent)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line px-2.5 py-3 sm:px-5 text-xs text-muted">
        Los meses recientes aún tienen tiempo para completar sesiones.
      </p>
    </Card>
  );
}

function RankingList({
  title,
  rows,
  tone,
}: Readonly<{
  title: string;
  rows: SeguimientoData["ranking"]["top"];
  tone: "positive" | "critical";
}>) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-muted">{title}</h3>
      <ol className="flex flex-col gap-3">
        {rows.map((row) => (
          <li key={row.entity} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 leading-snug text-ink">{row.entity}</span>
              <span
                className={cn(
                  "tabular-nums shrink-0 font-semibold",
                  tone === "positive" ? "text-positive" : "text-critical"
                )}
              >
                {fmtPct(row.certifiedRatePercent)}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas-subtle">
              <div
                className={cn(
                  "h-full rounded-full",
                  tone === "positive" ? "bg-positive" : "bg-critical"
                )}
                style={{ width: `${Math.max(row.certifiedRatePercent, 1.5)}%` }}
              />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function EntityRanking({ data }: Data) {
  const { ranking } = data;
  return (
    <Card className="flex min-w-0 flex-1 flex-col gap-5">
      <SectionHeader title="Certificación por entidad" />
      <div className="grid gap-6 sm:grid-cols-2">
        <RankingList title="Mayor certificación" rows={ranking.top} tone="positive" />
        <RankingList title="Menor certificación" rows={ranking.bottom} tone="critical" />
      </div>
      <p className="mt-auto text-xs text-muted">
        {fmt(ranking.eligible)} entidades distritales con {MIN_PEOPLE_FOR_RANKING} o más servidores
        formados.
      </p>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Fila 4 · Hallazgos
// ---------------------------------------------------------------------------

export function FollowUpFindings({
  data,
  showModality = true,
  showEntityGap = true,
}: Readonly<{ data: SeguimientoData; showModality?: boolean; showEntityGap?: boolean }>) {
  const { findings, ranking } = data;
  const best = showEntityGap ? ranking.top[0] : undefined;
  const worst = showEntityGap ? ranking.bottom[0] : undefined;
  const cells = [showModality, Boolean(best && worst), findings.satisfactionHighPercent !== null].filter(
    Boolean
  ).length;
  if (cells === 0) return null;

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <SectionHeader title="Hallazgos" />
      </div>
      <div
        className={cn(
          "grid gap-px bg-line",
          cells === 3 ? "lg:grid-cols-3" : cells === 2 ? "lg:grid-cols-2" : ""
        )}
      >
        {showModality ? (
          <div className="flex flex-col gap-3 bg-surface p-5">
            <p className="text-sm font-semibold text-ink">Vuelven según cómo empezaron</p>
            <ul className="flex flex-col gap-2.5">
              {findings.modalityReturn.map((row) => (
                <li key={row.modality} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-muted">{row.modality}</span>
                    <span className="tabular-nums font-semibold text-ink">
                      {fmtPct(row.returnRatePercent)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas-subtle">
                    <div
                      className="h-full rounded-full bg-interactive"
                      style={{ width: `${row.returnRatePercent}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {best && worst ? (
          <div className="flex flex-col gap-2 bg-surface p-5">
            <p className="text-sm font-semibold text-ink">Brecha entre entidades</p>
            <p className="tabular-nums font-display text-3xl font-black leading-none text-ink">
              {fmtPct(best.certifiedRatePercent)}
              <span className="mx-2 text-lg font-medium text-muted">vs.</span>
              {fmtPct(worst.certifiedRatePercent)}
            </p>
            <p className="text-sm leading-relaxed text-muted">
              La certificación depende más de cómo convoca cada entidad que del contenido.
            </p>
          </div>
        ) : null}

        {findings.satisfactionHighPercent !== null ? (
          <div className="flex flex-col gap-2 bg-surface p-5">
            <p className="text-sm font-semibold text-ink">Satisfacción en 4–5</p>
            <p className="tabular-nums font-display text-3xl font-black leading-none text-ink">
              {fmtPct(findings.satisfactionHighPercent)}
            </p>
            <p className="text-sm leading-relaxed text-muted">
              La encuesta está en el techo: no distingue una buena atención de una mala. ConfIA
              mide las competencias directamente.
            </p>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
