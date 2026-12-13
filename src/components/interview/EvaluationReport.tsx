"use client";

import { AlertTriangle, ArrowRight, CheckCircle2, Plus, RotateCcw, Sparkles, Trophy, Video } from "lucide-react";
import { AnimatedBar, CountUp, Stagger, StaggerItem } from "@/components/motion";
import { Alert, Badge, Button, Card, SectionHeader } from "@/components/ui";
import type { CompetencyKey, EvaluateResponse } from "@/lib/schemas";
import {
  COMPETENCY_META,
  MAX_SCORE,
  PASSING_SCORE,
  PILLARS,
  PILLAR_KEYS,
  computePillarScores,
  getScoreBand,
  type ScoreBand,
} from "@/lib/scoring";

interface EvaluationReportProps {
  readonly evaluation: EvaluateResponse;
  readonly onReset: () => void;
  readonly passingScore?: number;
  readonly pointsEarned?: number;
  readonly nextScenarioTitle?: string | null;
  readonly allEntityLevelsCompleted?: boolean;
  readonly onContinueNext?: () => void;
}

const BAND_META: Record<
  ScoreBand,
  {
    label: string;
    badge: "positive" | "warning" | "critical";
    bar: "positive" | "warning" | "critical";
  }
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

interface ReportHeaderMeta {
  passedLevel: boolean;
  missingPoints: number;
  actionLabel: string;
  headline: string;
  iconKind: "next" | "new" | "retry";
  onAction: () => void;
}

function resolveReportHeaderMeta(params: {
  overallScore: number;
  entityName: string;
  passingScore: number;
  nextScenarioTitle?: string | null;
  allEntityLevelsCompleted: boolean;
  onContinueNext?: () => void;
  onReset: () => void;
}): ReportHeaderMeta {
  const passedLevel = params.overallScore >= params.passingScore;
  const missingPoints = Math.max(
    0,
    Math.round((params.passingScore - params.overallScore) * 10) / 10
  );

  if (!passedLevel) {
    return {
      passedLevel: false,
      missingPoints,
      actionLabel: "Reintentar nivel",
      headline: `Necesitas entre ${params.passingScore.toFixed(1)} y ${MAX_SCORE.toFixed(1)} puntos para cerrar este nivel y avanzar al siguiente.`,
      iconKind: "retry",
      onAction: params.onReset,
    };
  }

  let headline = "Nivel cerrado en tu ruta de aprendizaje.";
  if (params.nextScenarioTitle) {
    headline = `Nivel cerrado. Desbloqueaste: "${params.nextScenarioTitle}".`;
  } else if (params.allEntityLevelsCompleted) {
    headline = `¡Completaste todos los niveles de ${params.entityName}!`;
  }

  let actionLabel = "Nueva práctica";
  if (params.onContinueNext && params.nextScenarioTitle) {
    actionLabel = "Continuar al siguiente nivel";
  } else if (params.onContinueNext && params.allEntityLevelsCompleted) {
    actionLabel = "Explorar otra entidad";
  }

  return {
    passedLevel: true,
    missingPoints: 0,
    actionLabel,
    headline,
    iconKind: params.onContinueNext ? "next" : "new",
    onAction: params.onContinueNext ?? params.onReset,
  };
}

function ReportActionIcon({ iconKind }: Readonly<{ iconKind: ReportHeaderMeta["iconKind"] }>) {
  if (iconKind === "next") {
    return <ArrowRight className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />;
  }
  if (iconKind === "new") {
    return <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />;
  }
  return <RotateCcw className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />;
}

export function EvaluationReport({
  evaluation,
  onReset,
  passingScore = PASSING_SCORE,
  pointsEarned,
  nextScenarioTitle,
  allEntityLevelsCompleted = false,
  onContinueNext,
}: EvaluationReportProps) {
  const overallBand = getScoreBand(evaluation.overallScore);
  const pillarScores = computePillarScores(evaluation.scores);
  const headerMeta = resolveReportHeaderMeta({
    overallScore: evaluation.overallScore,
    entityName: evaluation.entityName,
    passingScore,
    nextScenarioTitle,
    allEntityLevelsCompleted,
    onContinueNext,
    onReset,
  });

  return (
    <section
      aria-label="Reporte del Evaluador de Confianza"
      className="mx-auto flex w-full max-w-5xl flex-col gap-6"
    >
      <Card
        padding="lg"
        className="flex flex-col gap-6 shadow-raised lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-xs bg-primary px-3 py-1 font-display text-xs font-black tracking-wide text-on-color">
              RESULTADO
            </span>
            <Badge tone="interactive">
              Evaluador:{" "}
              {evaluation.evaluationEngine === "gemini"
                ? "Gemini (Calibrado)"
                : "Rúbrica local"}
            </Badge>
            {headerMeta.passedLevel ? (
              <Badge tone="positive">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                  Nivel superado (≥ {passingScore.toFixed(1)})
                </span>
              </Badge>
            ) : (
              <Badge tone="warning">
                Faltan {headerMeta.missingPoints.toFixed(1)} pts (mín. {passingScore.toFixed(1)})
              </Badge>
            )}
            {typeof pointsEarned === "number" ? (
              <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-bold text-warning">
                <Trophy className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                +{pointsEarned} pts
              </span>
            ) : null}
            <span className="text-xs font-medium text-muted">
              {evaluation.entityName} · {evaluation.serverName}
            </span>
          </div>
          <h2 className="mt-3 font-display text-3xl font-black tracking-tight text-ink sm:text-4xl">
            Resultado de tu micro-práctica
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            {evaluation.feedback.summary}
          </p>
          <p
            className={
              headerMeta.passedLevel
                ? "mt-2 text-xs font-semibold text-positive"
                : "mt-2 text-xs font-medium text-warning"
            }
          >
            {headerMeta.headline}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end">
          <div className="text-left sm:text-right">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
              Puntaje global
            </p>
            <p className="tabular-nums font-display text-6xl font-black leading-none text-primary sm:text-7xl">
              <CountUp value={evaluation.overallScore} decimals={1} />
              <span className="ml-1 text-xl font-medium text-muted">/ 10</span>
            </p>
            <Badge tone={BAND_META[overallBand].badge} className="mt-2">
              {BAND_META[overallBand].label}
            </Badge>
          </div>
          <Button
            variant="primary"
            onClick={headerMeta.onAction}
            trailingIcon={<ReportActionIcon iconKind={headerMeta.iconKind} />}
          >
            {headerMeta.actionLabel}
          </Button>
        </div>
      </Card>

      {evaluation.citizenReview ? (
        <Alert
          tone={
            evaluation.citizenReview.outcome === "abandoned"
              ? "critical"
              : evaluation.citizenReview.outcome === "resolved"
                ? "positive"
                : "info"
          }
          title={
            evaluation.citizenReview.outcome === "abandoned"
              ? "Reseña ciudadana · El ciudadano desistió de la atención"
              : evaluation.citizenReview.outcome === "resolved"
                ? "Reseña ciudadana · Atención resuelta anticipadamente"
                : "Reseña ciudadana · Cierre tras 10 iteraciones"
          }
        >
          “{evaluation.citizenReview.comment}”
        </Alert>
      ) : null}

      {evaluation.feedback.degraded ? (
        <Alert tone="warning" title="El coach cualitativo no estuvo disponible">
          Los 4 puntajes y las 2 alertas son válidos; el detalle comparativo y el
          micro-hábito se generaron con el respaldo local.
        </Alert>
      ) : null}

      <Stagger className="flex flex-col gap-6">
        <StaggerItem className="grid gap-4 md:grid-cols-3">
          {PILLAR_KEYS.map((key) => {
            const pillar = PILLARS[key];
            const score = pillarScores[key];

            return (
              <Card key={key} padding="md" className="flex flex-col justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-ink">{pillar.label}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {pillar.description}
                  </p>
                </div>
                {score === null ? (
                  <p className="mt-2 text-xs font-semibold text-muted">
                    Aún no se mide
                  </p>
                ) : (
                  <p className="tabular-nums mt-2 font-display text-3xl font-black text-ink">
                    {score.toFixed(1)}
                    <span className="ml-1 text-sm font-normal text-muted">
                      / 10
                    </span>
                  </p>
                )}
              </Card>
            );
          })}
        </StaggerItem>

        <StaggerItem>
          <Card padding="none" className="overflow-hidden">
            <div className="border-b border-line px-6 py-4">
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
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-interactive">
                      Eje {meta.axis}
                    </p>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">
                        {meta.shortLabel}
                      </p>
                      <p className="tabular-nums font-display text-2xl font-black text-ink">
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

        <StaggerItem>
          {evaluation.nonVerbalAssessment?.cameraUsed ? (
            <Card className="flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-primary">
                    <Video className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    Presencia y gesticulación (Cámara en vivo)
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ink">
                    {evaluation.nonVerbalAssessment.expressionLabel}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {evaluation.nonVerbalAssessment.summary}
                  </p>
                </div>

                {evaluation.nonVerbalAssessment.score !== null ? (
                  <div className="flex flex-col items-start gap-1 sm:items-end">
                    <p className="tabular-nums font-display text-3xl font-black text-ink">
                      <CountUp
                        value={evaluation.nonVerbalAssessment.score}
                        decimals={1}
                      />
                      <span className="ml-1 text-sm font-normal text-muted">
                        / 10
                      </span>
                    </p>
                    <Badge
                      tone={
                        BAND_META[
                          getScoreBand(evaluation.nonVerbalAssessment.score)
                        ].badge
                      }
                    >
                      {
                        BAND_META[
                          getScoreBand(evaluation.nonVerbalAssessment.score)
                        ].label
                      }
                    </Badge>
                  </div>
                ) : (
                  <Badge tone="neutral">Sin lecturas claras</Badge>
                )}
              </div>

              {evaluation.nonVerbalAssessment.signals.length > 0 ? (
                <ul className="grid gap-1.5 border-t border-line pt-3 text-xs text-muted sm:grid-cols-2">
                  {evaluation.nonVerbalAssessment.signals.map((signal, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                      />
                      <span>{signal}</span>
                    </li>
                  ))}
                </ul>
              ) : null}

              <p className="text-[11px] text-muted">
                Evaluación efímera en vivo · Ley 1581: no se graba ni almacena video.
              </p>
            </Card>
          ) : (
            <Card className="flex items-center gap-3 border-dashed bg-surface-muted">
              <Video
                className="h-4 w-4 shrink-0 text-muted"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <p className="text-xs leading-relaxed text-muted">
                <strong className="font-semibold text-ink">
                  Cámara en vivo opcional:
                </strong>{" "}
                actívala en tu próxima práctica para calificar también postura, contacto visual y gesticulación sin grabar video.
              </p>
            </Card>
          )}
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
              <div className="border-b border-line px-6 py-4">
                <SectionHeader
                  title="Lo que dijiste vs. Cómo decirlo mejor"
                  description="Comparaciones reales de esta sesión."
                />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                  <thead className="border-b border-line bg-surface-muted text-xs uppercase tracking-[0.12em] text-muted">
                    <tr>
                      <th scope="col" className="px-6 py-3 font-semibold">
                        Lo que dijiste
                      </th>
                      <th scope="col" className="px-6 py-3 font-semibold">
                        Cómo decirlo mejor
                      </th>
                      <th scope="col" className="px-6 py-3 font-semibold">
                        Por qué funciona
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {evaluation.feedback.comparisons.map((item, index) => (
                      <tr key={index} className="align-top">
                        <td className="px-6 py-4 text-muted">
                          &ldquo;{item.said}&rdquo;
                        </td>
                        <td className="px-6 py-4 font-medium text-ink">
                          &ldquo;{item.better}&rdquo;
                        </td>
                        <td className="px-6 py-4 text-xs leading-relaxed text-muted">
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
          <div className="flex items-start gap-4 rounded-md bg-accent-soft p-5 shadow-card">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-ink">
              <Sparkles className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-ink">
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
        <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
        Evaluación formativa de Cuidadores de la Confianza (Manual v3): complementa la formación oficial sin exponer datos personales.
      </p>
    </section>
  );
}
