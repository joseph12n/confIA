"use client";

import {
  ExclamationTriangleIcon,
  MagicWandIcon,
  ResetIcon,
} from "@radix-ui/react-icons";
import { AnimatedBar, CountUp, Stagger, StaggerItem } from "@/components/motion";
import { Alert, Badge, Button, Card, SectionHeader } from "@/components/ui";
import type { CompetencyKey, EvaluateResponse } from "@/lib/schemas";
import { COMPETENCY_META, getScoreBand, type ScoreBand } from "@/lib/scoring";
import { cn } from "@/lib/cn";

interface EvaluationReportProps {
  evaluation: EvaluateResponse;
  onReset: () => void;
}

const BAND_META: Record<
  ScoreBand,
  { label: string; badge: "positive" | "warning" | "critical"; bar: "positive" | "warning" | "critical" }
> = {
  positive: { label: "Sólido", badge: "positive", bar: "positive" },
  intermediate: { label: "En desarrollo", badge: "warning", bar: "warning" },
  critical: { label: "Brecha crítica", badge: "critical", bar: "critical" },
};

const COMPETENCY_KEYS: CompetencyKey[] = [
  "empathy",
  "clarity",
  "deescalation",
  "resolution",
];

export function EvaluationReport({
  evaluation,
  onReset,
}: EvaluationReportProps) {
  const overallBand = getScoreBand(evaluation.overallScore);

  return (
    <section
      aria-label="Reporte del Evaluador de Confianza"
      className="flex flex-col gap-6"
    >
      <Card padding="lg" className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="interactive">
              Evaluador:{" "}
              {evaluation.evaluationEngine === "gemini"
                ? "Gemini (Calibrado)"
                : "Simulado (sin IA)"}
            </Badge>
            <span className="text-xs text-muted">
              {evaluation.entityName} · {evaluation.serverName}
            </span>
          </div>
          <h2 className="mt-3 font-display text-2xl font-semibold text-ink sm:text-3xl">
            Resultado de tu micro-práctica
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            {evaluation.feedback.summary}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end">
          <div className="text-left sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              Puntaje global
            </p>
            <p className="font-display text-4xl font-semibold leading-none text-ink">
              <CountUp value={evaluation.overallScore} decimals={1} />
              <span className="text-base font-normal text-muted"> / 10</span>
            </p>
            <Badge tone={BAND_META[overallBand].badge} className="mt-2">
              {BAND_META[overallBand].label}
            </Badge>
          </div>
          <Button
            variant="secondary"
            onClick={onReset}
            leadingIcon={<ResetIcon className="h-4 w-4" aria-hidden="true" />}
          >
            Nueva práctica
          </Button>
        </div>
      </Card>

      {evaluation.feedback.degraded ? (
        <Alert tone="warning" title="El coach cualitativo no estuvo disponible">
          Los 4 puntajes y las 2 alertas son válidos; el detalle comparativo y el
          micro-hábito se generaron con el respaldo local.
        </Alert>
      ) : null}

      <Stagger className="flex flex-col gap-6">
        <StaggerItem>
          <Card padding="none" className="overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <SectionHeader
                title="4 ejes del Modelo de Servicio"
                description="FT-177 · Manual de Servicio a la Ciudadanía v3"
              />
            </div>
            <div className="grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
              {COMPETENCY_KEYS.map((key) => {
                const meta = COMPETENCY_META[key];
                const score = evaluation.scores[key];
                const band = getScoreBand(score);

                return (
                  <div key={key} className="flex flex-col gap-2 p-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-interactive">
                      Eje {meta.axis}
                    </p>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">
                        {meta.shortLabel}
                      </p>
                      <p className="font-display text-2xl font-semibold text-ink">
                        <CountUp value={score} decimals={1} />
                      </p>
                    </div>
                    <AnimatedBar
                      value={score * 10}
                      label={`${meta.shortLabel}: ${score.toFixed(1)} de 10`}
                      tone={BAND_META[band].bar}
                    />
                    <p className="text-xs leading-relaxed text-muted">
                      {meta.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>
        </StaggerItem>

        <StaggerItem className="grid gap-4 sm:grid-cols-2">
          <Alert
            tone={evaluation.flags.defensiveToneActive ? "critical" : "positive"}
            title={
              <span className="flex flex-wrap items-center gap-2">
                Alerta tono defensivo
                <span className="tabular-nums text-xs font-normal text-muted">
                  (p = {evaluation.flags.defensiveToneProb.toFixed(2)})
                </span>
              </span>
            }
          >
            {evaluation.flags.defensiveToneActive
              ? "Detectado riesgo de respuesta cortante o transferencia de culpa."
              : "Sin tono defensivo ni evasión de responsabilidad."}
          </Alert>

          <Alert
            tone={evaluation.flags.noClearRouteActive ? "critical" : "positive"}
            title={
              <span className="flex flex-wrap items-center gap-2">
                Alerta confirmación P2.9 / ruta clara
                <span className="tabular-nums text-xs font-normal text-muted">
                  (p = {evaluation.flags.noClearRouteProb.toFixed(2)})
                </span>
              </span>
            }
          >
            {evaluation.flags.noClearRouteActive
              ? "Faltó confirmar comprensión del ciudadano o entregar paso accionable."
              : "Ruta concreta entregada y comprensión ciudadana confirmada."}
          </Alert>
        </StaggerItem>

        {evaluation.feedback.comparisons.length > 0 ? (
          <StaggerItem>
            <Card padding="none" className="overflow-hidden">
              <div className="border-b border-line px-5 py-4">
                <SectionHeader
                  title="Lo que dijiste vs. Cómo decirlo mejor"
                  description="Comparaciones reales de esta sesión."
                />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                  <thead className="border-b border-line bg-surface-muted text-xs uppercase tracking-[0.12em] text-muted">
                    <tr>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Lo que dijiste
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Cómo decirlo mejor
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Por qué funciona
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {evaluation.feedback.comparisons.map((item, index) => (
                      <tr key={index} className="align-top">
                        <td className="px-5 py-4 text-muted">
                          &ldquo;{item.said}&rdquo;
                        </td>
                        <td className="px-5 py-4 font-medium text-ink">
                          &ldquo;{item.better}&rdquo;
                        </td>
                        <td className="px-5 py-4 text-xs leading-relaxed text-muted">
                          {item.why}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </StaggerItem>
        ) : null}

        <StaggerItem>
          <div
            className={cn(
              "flex items-start gap-3 rounded-md border border-accent bg-accent/20 p-5",
            )}
          >
            <MagicWandIcon
              className="mt-0.5 h-5 w-5 shrink-0 text-ink"
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink">
                Micro-hábito para tu próxima atención
              </p>
              <p className="mt-1 text-sm font-medium leading-relaxed text-ink">
                {evaluation.feedback.microHabit}
              </p>
            </div>
          </div>
        </StaggerItem>
      </Stagger>

      <p className="flex items-center gap-2 text-xs text-muted">
        <ExclamationTriangleIcon className="h-3.5 w-3.5" aria-hidden="true" />
        Resultado de práctica simulada: no certifica ni evalúa ciudadanos reales.
      </p>
    </section>
  );
}
