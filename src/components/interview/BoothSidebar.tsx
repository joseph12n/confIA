"use client";

import { CheckCircle2, ListChecks, Lock, Sparkles, Trophy, UserRound, X } from "lucide-react";
import { Button, Card, Field, IconButton, controlClasses } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { EntityRoadmap, RoadmapLevelItem } from "@/lib/roadmap";
import type { Entity, Scenario } from "@/lib/schemas";
import { MAX_SCORE, PASSING_SCORE } from "@/lib/scoring";

export interface BoothSidebarProps {
  readonly entities: Entity[];
  readonly activeEntityName: string | null;
  readonly roadmap: EntityRoadmap;
  readonly activeScenario: Scenario | null;
  readonly selectedEntityId: string;
  readonly selectedScenarioId: string;
  readonly serverName: string;
  readonly totalPoints: number;
  readonly onEntityChange: (entityId: string) => void;
  readonly onScenarioChange: (scenarioId: string) => void;
  readonly onServerNameChange: (value: string) => void;
  /** Abre el modal de Cuadro de Honor y progreso personal. */
  readonly onOpenLeaderboard?: () => void;
  /** Cierra el panel o drawer. */
  readonly onClose?: () => void;
}

function getLevelCardStyle(status: RoadmapLevelItem["status"], isSelected: boolean): string {
  if (status === "completed") {
    return "border-positive-border bg-positive-bg/55 text-ink opacity-90 cursor-default";
  }
  if (status === "locked") {
    return "border-line bg-surface-muted/70 text-muted opacity-65 cursor-not-allowed";
  }
  if (isSelected) {
    return "border-primary bg-primary-soft/60 text-ink shadow-card ring-1 ring-primary/30";
  }
  return "border-line bg-surface text-ink hover:border-primary/50 hover:bg-primary-soft/30";
}

function renderLevelBadge(level: RoadmapLevelItem) {
  if (level.status === "completed") {
    const scoreText = level.bestScore !== null ? level.bestScore.toFixed(1) : PASSING_SCORE.toFixed(1);
    return (
      <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-positive-bg px-2 py-0.5 text-[11px] font-semibold text-positive">
        <CheckCircle2 className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
        Cerrado · {scoreText}/10
      </span>
    );
  }
  if (level.status === "locked") {
    const reqLevel = Math.max(1, level.levelNumber - 1);
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
        <Lock className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
        Requiere N{reqLevel} ≥ {PASSING_SCORE.toFixed(1)}
      </span>
    );
  }
  if (level.bestScore !== null) {
    return (
      <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-warning-bg px-2 py-0.5 text-[11px] font-semibold text-warning">
        Mejor {level.bestScore.toFixed(1)} · faltan {level.remainingToPass.toFixed(1)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-on-color">
      Nivel actual
    </span>
  );
}

function renderLevelMarker(level: RoadmapLevelItem) {
  if (level.status === "completed") {
    return (
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-positive text-on-color">
        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
      </span>
    );
  }
  if (level.status === "locked") {
    return (
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-surface-muted text-muted">
        <Lock className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="tabular-nums flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-on-color">
      {level.levelNumber}
    </span>
  );
}

/** Panel de configuración, roadmap progresivo por niveles y ficha del escenario. */
export function BoothSidebar({
  entities,
  activeEntityName,
  roadmap,
  activeScenario,
  selectedEntityId,
  selectedScenarioId,
  serverName,
  totalPoints,
  onEntityChange,
  onScenarioChange,
  onServerNameChange,
  onOpenLeaderboard,
  onClose,
}: Readonly<BoothSidebarProps>) {
  const remainingLevels = Math.max(0, roadmap.totalCount - roadmap.completedCount);
  const pointsRemaining = Math.max(0, roadmap.pointsTargetInEntity - roadmap.pointsEarnedInEntity);

  return (
    <div className="flex flex-col gap-4">
      {onClose ? (
        <div className="flex items-center justify-between">
          <p className="font-display text-xl font-bold text-ink">
            Configura tu práctica
          </p>
          <IconButton
            label="Cerrar configuración"
            icon={<X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
            onClick={onClose}
            variant="surface"
          />
        </div>
      ) : null}

      <Card className="flex flex-col gap-3.5">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">
            Caso de ventanilla
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Supera cada nivel con {PASSING_SCORE.toFixed(1)} a {MAX_SCORE.toFixed(1)} pts para cerrar el caso y desbloquear el siguiente.
          </p>
        </div>

        <Field id="entity-select" label="Entidad distrital">
          <select
            id="entity-select"
            value={selectedEntityId}
            onChange={(event) => onEntityChange(event.target.value)}
            className={controlClasses}
          >
            {entities.map((entity) => (
              <option key={entity.id} value={entity.id}>
                {entity.name}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id="server-alias"
          label="Alias de práctica (sin PII real)"
          hint="No uses nombres reales, correos ni números de documento."
        >
          <input
            id="server-alias"
            type="text"
            value={serverName}
            onChange={(event) => onServerNameChange(event.target.value)}
            maxLength={80}
            autoComplete="off"
            aria-describedby="server-alias-hint"
            placeholder="Alias seguro para el reporte"
            className={controlClasses}
          />
        </Field>
      </Card>

      <Card className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-interactive">
              Roadmap · {activeEntityName ?? "Entidad"}
            </p>
            <p className="tabular-nums mt-0.5 font-display text-base font-bold text-ink">
              {roadmap.completedCount} de {roadmap.totalCount} niveles superados
            </p>
          </div>
          <span className="tabular-nums inline-flex shrink-0 items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-bold text-warning">
            <Trophy className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
            {totalPoints} pts
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <div
            aria-hidden="true"
            className="h-2 w-full overflow-hidden rounded-full bg-surface-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${roadmap.progressPercent}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted">
            <span className="tabular-nums">
              Meta de paso: <strong className="text-ink">{PASSING_SCORE.toFixed(1)} / {MAX_SCORE.toFixed(0)}</strong>
            </span>
            <span className="tabular-nums">
              {remainingLevels === 0
                ? "Ruta completa"
                : `Faltan ${remainingLevels} nivel(es) · ${pointsRemaining} pts`}
            </span>
          </div>
        </div>

        <nav aria-label="Ruta de niveles por entidad" className="flex flex-col gap-2">
          {roadmap.levels.map((level) => {
            const isSelected = level.scenario.id === selectedScenarioId;
            const isDisabled = level.status !== "active";

            return (
              <button
                key={level.scenario.id}
                type="button"
                disabled={isDisabled}
                aria-current={isSelected ? "step" : undefined}
                onClick={() => onScenarioChange(level.scenario.id)}
                className={cn(
                  "flex w-full items-start gap-2.5 rounded-sm border p-2.5 text-left transition-colors",
                  getLevelCardStyle(level.status, isSelected)
                )}
              >
                {renderLevelMarker(level)}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-interactive">
                      Nivel {level.levelNumber} · {level.channel}
                    </span>
                    {renderLevelBadge(level)}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs font-semibold leading-snug text-ink">
                    {level.scenario.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">{level.stageLabel}</p>
                </div>
              </button>
            );
          })}
        </nav>

        {roadmap.allCompleted ? (
          <div className="flex items-start gap-2 rounded-sm bg-positive-bg p-3 text-xs text-positive">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
            <p className="leading-relaxed">
              ¡Completaste todos los niveles de {activeEntityName ?? "esta entidad"}! Elige otra entidad arriba o crea un nuevo protocolo en <strong>/entidades</strong>.
            </p>
          </div>
        ) : null}

        {onOpenLeaderboard ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            fullWidth
            onClick={onOpenLeaderboard}
            leadingIcon={
              <Trophy className="h-3.5 w-3.5 text-warning" strokeWidth={1.6} aria-hidden="true" />
            }
          >
            Ver Cuadro de Honor
          </Button>
        ) : null}
      </Card>

      {activeScenario ? (
        <Card className="flex flex-col gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-interactive">
              Contexto del trámite
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink">
              {activeScenario.tramiteContext}
            </p>
          </div>

          <div className="flex items-start gap-2.5 rounded-sm bg-surface-muted p-3">
            <UserRound
              className="mt-0.5 h-4 w-4 shrink-0 text-interactive"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <p className="text-xs leading-relaxed text-muted">
              <strong className="font-semibold text-ink">Ciudadano:</strong>{" "}
              {activeScenario.citizenPersona}
            </p>
          </div>

          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <ListChecks
                className="h-4 w-4 text-primary"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              Puntos del protocolo
            </p>
            <ol className="mt-2 flex flex-col gap-2">
              {activeScenario.protocolPoints.map((point, index) => (
                <li key={`${activeScenario.id}-pt-${index}`} className="flex items-start gap-2.5 text-xs">
                  <span className="tabular-nums mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-bold text-primary">
                    {index + 1}
                  </span>
                  <span className="leading-relaxed text-muted">{point}</span>
                </li>
              ))}
            </ol>
          </div>
        </Card>
      ) : (
        <Card className="flex flex-col gap-3">
          <p className="text-sm font-semibold text-ink">
            Sin escenario activo en esta entidad
          </p>
          <p className="text-sm leading-relaxed text-muted">
            Cambia de entidad distrital o publica un escenario adicional desde /entidades.
          </p>
        </Card>
      )}
    </div>
  );
}
