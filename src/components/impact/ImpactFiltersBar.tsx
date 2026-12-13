"use client";

import { ExternalLink, Filter, RotateCcw } from "lucide-react";
import { Button, Card, controlClasses } from "@/components/ui";
import { WEEK_LABELS } from "@/lib/dashboard";
import type { CompetencyKey, EvaluationEngine } from "@/lib/schemas";

export interface ImpactEntityOption {
  readonly entityId: string;
  readonly entityName: string;
}

export interface ImpactFiltersState {
  readonly entityId: string;
  readonly week: string;
  readonly competency: CompetencyKey | "all";
  readonly engine: EvaluationEngine | "all";
}

export const INITIAL_IMPACT_FILTERS: ImpactFiltersState = {
  entityId: "all",
  week: "all",
  competency: "all",
  engine: "all",
};

interface ImpactFiltersBarProps {
  readonly filters: ImpactFiltersState;
  readonly entityOptions: readonly ImpactEntityOption[];
  readonly powerBiUrl: string | null;
  readonly hasSeguimiento: boolean;
  readonly onChange: (next: ImpactFiltersState) => void;
  readonly onJumpToSeguimiento: () => void;
}

export function ImpactFiltersBar({
  filters,
  entityOptions,
  powerBiUrl,
  hasSeguimiento,
  onChange,
  onJumpToSeguimiento,
}: Readonly<ImpactFiltersBarProps>) {
  const hasActiveFilters =
    filters.entityId !== "all" ||
    filters.week !== "all" ||
    filters.competency !== "all" ||
    filters.engine !== "all";

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-primary" strokeWidth={1.6} aria-hidden="true" />
          <p className="font-display text-sm font-bold text-ink">
            Filtros de precisión del tablero
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {powerBiUrl ? (
            <a
              href={powerBiUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-interactive/30 bg-interactive-soft px-3.5 text-xs font-semibold text-interactive transition-colors hover:bg-interactive hover:text-on-color"
            >
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              Abrir informe oficial Power BI
            </a>
          ) : null}

          {!powerBiUrl && hasSeguimiento ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onJumpToSeguimiento}
              leadingIcon={
                <ExternalLink className="h-3.5 w-3.5 text-interactive" strokeWidth={1.5} aria-hidden="true" />
              }
            >
              Ver datos Power BI 2026
            </Button>
          ) : null}

          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange(INITIAL_IMPACT_FILTERS)}
              leadingIcon={
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              }
            >
              Restablecer
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="filter-entity" className="text-xs font-semibold text-muted">
            Entidad distrital
          </label>
          <select
            id="filter-entity"
            value={filters.entityId}
            onChange={(event) =>
              onChange({ ...filters, entityId: event.target.value })
            }
            className={controlClasses}
          >
            <option value="all">Todas las entidades</option>
            {entityOptions.map((entity) => (
              <option key={entity.entityId} value={entity.entityId}>
                {entity.entityName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="filter-week" className="text-xs font-semibold text-muted">
            Ventana semanal
          </label>
          <select
            id="filter-week"
            value={filters.week}
            onChange={(event) =>
              onChange({ ...filters, week: event.target.value })
            }
            className={controlClasses}
          >
            <option value="all">Todas las semanas</option>
            {WEEK_LABELS.map((week) => (
              <option key={week} value={week}>
                {week}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="filter-competency" className="text-xs font-semibold text-muted">
            Competencia (eje)
          </label>
          <select
            id="filter-competency"
            value={filters.competency}
            onChange={(event) =>
              onChange({
                ...filters,
                competency: event.target.value as CompetencyKey | "all",
              })
            }
            className={controlClasses}
          >
            <option value="all">Las 4 competencias</option>
            <option value="empathy">Empatía (Contener)</option>
            <option value="clarity">Claridad (Hacer)</option>
            <option value="deescalation">Tensión (Reaccionar)</option>
            <option value="resolution">Resolución P2.9 (Solucionar)</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="filter-engine" className="text-xs font-semibold text-muted">
            Motor de evaluación
          </label>
          <select
            id="filter-engine"
            value={filters.engine}
            onChange={(event) =>
              onChange({
                ...filters,
                engine: event.target.value as EvaluationEngine | "all",
              })
            }
            className={controlClasses}
          >
            <option value="all">Todos los motores</option>
            <option value="gemini">Gemini IA</option>
            <option value="mock">Rúbrica local</option>
          </select>
        </div>
      </div>
    </Card>
  );
}
