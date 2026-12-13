import { AlertTriangle, BarChart3, Target, UsersRound } from "lucide-react";
import { Badge, Card, SectionHeader, Stat } from "@/components/ui";
import { showEntityComparisonMetrics } from "@/lib/baseline-2026";
import type { DashboardResponse } from "@/lib/schemas";

/**
 * Piloto de práctica ConfIA: solo prácticas reales (`/api/dashboard?scope=real`).
 * /impacto lo monta únicamente cuando hay uso suficiente (`isPilotReady`).
 * Dueño: Juan Felipe.
 */
export function PracticePilotSection({ data }: Readonly<{ data: DashboardResponse }>) {
  const { kpis } = data;
  const rows = data.entityComparison.filter((row) => row.sessions > 0);

  return (
    <div className="flex flex-col gap-4">
      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <SectionHeader title="Piloto ConfIA · práctica evaluada" />
        </div>
        <div className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-4">
          <div className="bg-surface p-5">
            <Stat
              label="Prácticas evaluadas"
              value={kpis.totalSessions}
              icon={<BarChart3 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
            />
          </div>
          <div className="bg-surface p-5">
            <Stat
              label="Servidores"
              value={kpis.participants}
              icon={<UsersRound className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
            />
          </div>
          <div className="bg-surface p-5">
            <Stat
              label="Promedio"
              value={
                <>
                  {kpis.overallAverage.toFixed(1)}
                  <span className="text-base font-normal text-muted"> / 10</span>
                </>
              }
              icon={<Target className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
            />
          </div>
          <div className="bg-surface p-5">
            <Stat
              label="Con alerta"
              value={`${kpis.alertRatePercent} %`}
              hint="Tono defensivo o sin ruta (P2.9)"
              tone="warning"
              icon={<AlertTriangle className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
            />
          </div>
        </div>
      </Card>

      {rows.length > 0 ? (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead className="border-b border-line bg-surface-muted text-xs uppercase tracking-[0.12em] text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Entidad</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Prácticas</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Empatía</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Claridad</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Tensión</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Resolución</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Promedio</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Alertas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row) => {
                  const show = showEntityComparisonMetrics(row.sessions, kpis.participants);
                  const cell = (value: number) => (show ? value.toFixed(1) : "—");
                  return (
                    <tr key={row.entityId} className="hover:bg-surface-muted">
                      <td className="px-5 py-3 font-medium text-ink">{row.entityName}</td>
                      <td className="tabular-nums px-5 py-3 text-right text-muted">
                        {show ? row.sessions : "—"}
                      </td>
                      <td className="tabular-nums px-5 py-3 text-right">{cell(row.empathy)}</td>
                      <td className="tabular-nums px-5 py-3 text-right">{cell(row.clarity)}</td>
                      <td className="tabular-nums px-5 py-3 text-right">{cell(row.deescalation)}</td>
                      <td className="tabular-nums px-5 py-3 text-right">{cell(row.resolution)}</td>
                      <td className="tabular-nums px-5 py-3 text-right font-bold text-interactive">
                        {cell(row.average)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Badge tone="neutral" className="tabular-nums">
                          {show ? `${row.alertRatePercent} %` : "—"}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
