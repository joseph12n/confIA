"use client";

import { Activity, BarChart3, Repeat, UsersRound } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, EmptyState, SectionHeader, Stat } from "@/components/ui";
import { CHART_COLORS } from "@/lib/chart-theme";
import { cn } from "@/lib/cn";
import type { UsageResponse } from "@/lib/uso";
import { fmt, fmtPct } from "./RealFollowUpPanel";

/**
 * Vista «Uso de ConfIA» de /impacto: cuánto practican los servidores en la app.
 * Solo prácticas reales (ver `src/lib/uso.ts`). Dueño: Juan Felipe.
 */

type Data = Readonly<{ data: UsageResponse }>;

const fmtScore = (value: number | null) =>
  value === null ? "—" : value.toLocaleString("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function scoreTone(value: number | null): string {
  if (value === null) return "bg-canvas-subtle";
  if (value >= 7.5) return "bg-positive";
  if (value >= 5) return "bg-warning";
  return "bg-critical";
}

function UsageKpis({ data }: Data) {
  const { kpis, showMetrics } = data;
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-4">
        <div className="bg-surface p-5">
          <Stat
            label="Servidores que practican"
            value={fmt(kpis.servers)}
            icon={<UsersRound className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
          />
        </div>
        <div className="bg-surface p-5">
          <Stat
            label="Prácticas"
            value={fmt(kpis.practices)}
            hint={
              <span className="tabular-nums">
                {kpis.practicesPerServer.toLocaleString("es-CO")} por servidor
              </span>
            }
            icon={<BarChart3 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
          />
        </div>
        <div className="bg-surface p-5">
          <Stat
            label="Activos en 7 días"
            value={fmt(kpis.active7d)}
            hint={
              kpis.servers > 0 ? (
                <span className="tabular-nums">
                  {fmtPct(Math.round((kpis.active7d / kpis.servers) * 1000) / 10)} de los servidores
                </span>
              ) : undefined
            }
            tone="interactive"
            icon={<Activity className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
          />
        </div>
        <div className="bg-surface p-5">
          <Stat
            label="Vuelven a practicar"
            value={showMetrics ? fmtPct(kpis.returningRatePercent) : "—"}
            hint={
              showMetrics ? (
                <span className="tabular-nums">{fmtPct(kpis.habitualRatePercent)} con 3+ prácticas</span>
              ) : undefined
            }
            tone="positive"
            icon={<Repeat className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
          />
        </div>
      </div>
    </Card>
  );
}

function ActivityChart({ data }: Data) {
  const chartData = data.activity.map((d) => {
    const date = new Date(`${d.day}T12:00:00`);
    return {
      ...d,
      label: date.toLocaleDateString("es-CO", { day: "numeric", month: "short" }),
    };
  });

  return (
    <Card className="min-w-0">
      <SectionHeader title="Prácticas por día" />
      <div className="mt-4 h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: CHART_COLORS.axis }}
              axisLine={{ stroke: CHART_COLORS.grid }}
              tickLine={false}
              interval={chartData.length <= 7 ? 0 : 6}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 12, fill: CHART_COLORS.axis }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: CHART_COLORS.grid, opacity: 0.4 }}
              formatter={(value: number, _name, item) => [
                `${fmt(value)} prácticas · ${fmt(item.payload.servers)} servidores`,
                "",
              ]}
              separator=""
              contentStyle={{
                backgroundColor: CHART_COLORS.surface,
                border: `1px solid ${CHART_COLORS.border}`,
                borderRadius: 10,
                fontSize: 12,
                color: CHART_COLORS.ink,
              }}
            />
            <Bar
              dataKey="practices"
              name="Prácticas"
              fill={CHART_COLORS.empathy}
              radius={[4, 4, 0, 0]}
              maxBarSize={22}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

/** Única tarjeta roja de la vista: la competencia que más hay que reforzar. */
function FocusCard({ data }: Data) {
  const weakest = [...data.competencies]
    .filter((c) => c.average !== null)
    .sort((a, b) => (a.average ?? 0) - (b.average ?? 0))[0];

  return (
    <Card surface="primary" className="flex min-w-0 flex-1 flex-col justify-between gap-6 shadow-raised">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-on-color/85">
          Competencia a reforzar
        </p>
        {weakest ? (
          <>
            <p className="mt-3 text-xl font-bold leading-snug text-on-color">{weakest.label}</p>
            <p className="tabular-nums mt-2 font-display text-6xl font-black leading-none text-on-color">
              {fmtScore(weakest.average)}
              <span className="ml-1.5 text-lg font-medium text-on-color/80">/ 10</span>
            </p>
          </>
        ) : (
          <p className="mt-3 text-sm text-on-color/95">Sin prácticas evaluadas.</p>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-sm bg-on-color/15 p-3">
          <dt className="text-xs text-on-color/85">Promedio general</dt>
          <dd className="tabular-nums mt-1 text-lg font-bold text-on-color">
            {fmtScore(data.kpis.averageScore)}
          </dd>
        </div>
        <div className="rounded-sm bg-on-color/15 p-3">
          <dt className="text-xs text-on-color/85">Prácticas con alerta</dt>
          <dd className="tabular-nums mt-1 text-lg font-bold text-on-color">
            {fmtPct(data.kpis.alertRatePercent)}
          </dd>
        </div>
      </dl>
    </Card>
  );
}

function CompetencyBars({ data }: Data) {
  return (
    <Card className="flex min-w-0 flex-1 flex-col gap-4">
      <SectionHeader title="Competencias" />
      <ul className="flex flex-col gap-3.5">
        {data.competencies.map((c) => (
          <li key={c.key} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-ink">{c.label}</span>
              <span className="tabular-nums font-semibold text-ink">{fmtScore(c.average)}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-canvas-subtle">
              <div
                className={cn("h-full rounded-full", scoreTone(c.average))}
                style={{ width: `${((c.average ?? 0) / 10) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-auto text-xs text-muted">Escala 1–10 · meta 8,0.</p>
    </Card>
  );
}

function ScenarioList({ data }: Data) {
  return (
    <Card padding="none" className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <SectionHeader title="Escenarios más practicados" />
      </div>
      <table className="w-full border-collapse text-left text-sm">
        <thead className="border-b border-line bg-surface-muted text-xs uppercase tracking-[0.08em] text-muted">
          <tr>
            <th scope="col" className="px-5 py-3 font-semibold">Escenario</th>
            <th scope="col" className="px-3 py-3 text-right font-semibold">Prácticas</th>
            <th scope="col" className="px-5 py-3 text-right font-semibold">Promedio</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.scenarios.map((row) => (
            <tr key={row.title} className="hover:bg-surface-muted">
              <td className="px-5 py-3 leading-snug text-ink">{row.title}</td>
              <td className="tabular-nums px-3 py-3 text-right text-muted">{fmt(row.practices)}</td>
              <td className="tabular-nums px-5 py-3 text-right font-semibold text-interactive">
                {fmtScore(row.averageScore)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function EntityUsageTable({ data }: Data) {
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <SectionHeader title="Uso por entidad" />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-line bg-surface-muted text-xs uppercase tracking-[0.08em] text-muted">
            <tr>
              <th scope="col" className="px-5 py-3 font-semibold">Entidad</th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">Servidores</th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">Prácticas</th>
              <th scope="col" className="px-5 py-3 text-right font-semibold">Promedio</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.entities.map((row) => (
              <tr key={row.entity} className="hover:bg-surface-muted">
                <td className="px-5 py-3 font-medium text-ink">{row.entity}</td>
                <td className="tabular-nums px-3 py-3 text-right text-muted">{fmt(row.servers)}</td>
                <td className="tabular-nums px-3 py-3 text-right text-muted">{fmt(row.practices)}</td>
                <td className="tabular-nums px-5 py-3 text-right font-semibold text-interactive">
                  {fmtScore(row.averageScore)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line px-5 py-3 text-xs text-muted">
        El promedio se muestra desde 5 servidores por fila (Ley 1581 de 2012).
      </p>
    </Card>
  );
}

export function AppUsageView({ data }: Data) {
  if (data.kpis.practices === 0) {
    return (
      <Card>
        <EmptyState
          title={data.filtered ? "Sin prácticas para estos filtros" : "Aún no hay prácticas registradas"}
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section id="uso-resumen" className="scroll-mt-24">
        <UsageKpis data={data} />
      </section>

      <section id="uso-actividad" className="grid scroll-mt-24 gap-4 lg:grid-cols-12">
        <div className={cn("min-w-0", data.showMetrics ? "lg:col-span-8" : "lg:col-span-12")}>
          <ActivityChart data={data} />
        </div>
        {data.showMetrics ? (
          <div className="flex min-w-0 lg:col-span-4">
            <FocusCard data={data} />
          </div>
        ) : null}
      </section>

      {data.showMetrics ? (
        <section id="uso-desempeno" className="flex scroll-mt-24 flex-col gap-4">
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="flex min-w-0 lg:col-span-5">
              <CompetencyBars data={data} />
            </div>
            <div className="flex min-w-0 lg:col-span-7">
              <ScenarioList data={data} />
            </div>
          </div>
          <EntityUsageTable data={data} />
        </section>
      ) : null}
    </div>
  );
}
