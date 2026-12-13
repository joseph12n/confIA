"use client";

import { Filter, RotateCcw } from "lucide-react";
import { Button, Card, controlClasses } from "@/components/ui";
import { monthName, type SeguimientoFilterOptions } from "@/lib/seguimiento";

/**
 * Filtros del seguimiento real en /impacto. Cada filtro elige un grupo de
 * servidores y todo el tablero se recalcula para ese grupo. Dueño: Juan Felipe.
 */

export interface FollowUpFiltersState {
  readonly entity: string;
  readonly month: string;
  readonly modality: string;
}

export const INITIAL_FOLLOW_UP_FILTERS: FollowUpFiltersState = {
  entity: "all",
  month: "all",
  modality: "all",
};

export function toFollowUpQuery(filters: FollowUpFiltersState): string {
  const params = new URLSearchParams();
  if (filters.entity !== "all") params.set("entidad", filters.entity);
  if (filters.month !== "all") params.set("mes", filters.month);
  if (filters.modality !== "all") params.set("modalidad", filters.modality);
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function FollowUpFiltersBar({
  filters,
  options,
  disabled = false,
  onChange,
}: Readonly<{
  filters: FollowUpFiltersState;
  options: SeguimientoFilterOptions;
  disabled?: boolean;
  onChange: (next: FollowUpFiltersState) => void;
}>) {
  const isFiltered =
    filters.entity !== "all" || filters.month !== "all" || filters.modality !== "all";

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-primary" strokeWidth={1.6} aria-hidden="true" />
          <p className="font-display text-sm font-bold text-ink">Filtros</p>
        </div>
        {isFiltered ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => onChange(INITIAL_FOLLOW_UP_FILTERS)}
            leadingIcon={<RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />}
          >
            Restablecer
          </Button>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor="filter-entity" className="text-xs font-semibold text-muted">
            Entidad
          </label>
          <select
            id="filter-entity"
            value={filters.entity}
            disabled={disabled}
            onChange={(event) => onChange({ ...filters, entity: event.target.value })}
            className={controlClasses}
          >
            <option value="all">Todas las entidades</option>
            {options.entities.map((entity) => (
              <option key={entity} value={entity}>
                {entity}
              </option>
            ))}
          </select>
        </div>

        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor="filter-month" className="text-xs font-semibold text-muted">
            Mes de ingreso
          </label>
          <select
            id="filter-month"
            value={filters.month}
            disabled={disabled}
            onChange={(event) => onChange({ ...filters, month: event.target.value })}
            className={controlClasses}
          >
            <option value="all">Todos los meses</option>
            {options.months.map((month) => (
              <option key={month} value={String(month)}>
                {monthName(month)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor="filter-modality" className="text-xs font-semibold text-muted">
            Modalidad de entrada
          </label>
          <select
            id="filter-modality"
            value={filters.modality}
            disabled={disabled}
            onChange={(event) => onChange({ ...filters, modality: event.target.value })}
            className={controlClasses}
          >
            <option value="all">Todas las modalidades</option>
            {options.modalities.map((modality) => (
              <option key={modality} value={modality}>
                {modality}
              </option>
            ))}
          </select>
        </div>
      </div>
    </Card>
  );
}
