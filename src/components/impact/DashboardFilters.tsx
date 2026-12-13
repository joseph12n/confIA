"use client";

import { RotateCcw } from "lucide-react";
import { Button, Card, controlClasses } from "@/components/ui";
import { cn } from "@/lib/cn";

/**
 * Barra de filtros común a las dos vistas de /impacto: una fila de selectores
 * y «Restablecer» cuando hay alguno activo. Dueño: Juan Felipe.
 */

export const ALL = "all";

export interface FilterField {
  readonly id: string;
  readonly label: string;
  /** Texto de la opción sin filtro, p. ej. «Todas las entidades». */
  readonly allLabel: string;
  readonly options: readonly { value: string; label: string }[];
}

export type FilterValues = Readonly<Record<string, string>>;

export function emptyFilters(fields: readonly FilterField[]): FilterValues {
  return Object.fromEntries(fields.map((field) => [field.id, ALL]));
}

export function hasActiveFilter(values: FilterValues): boolean {
  return Object.values(values).some((value) => value !== ALL);
}

/** `?param=valor` con los filtros activos; `params` traduce id de campo → parámetro. */
export function toFilterQuery(values: FilterValues, params: Readonly<Record<string, string>>): string {
  const search = new URLSearchParams();
  for (const [id, value] of Object.entries(values)) {
    if (value !== ALL && params[id]) search.set(params[id], value);
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export function FiltersBar({
  fields,
  values,
  disabled = false,
  onChange,
}: Readonly<{
  fields: readonly FilterField[];
  values: FilterValues;
  disabled?: boolean;
  onChange: (next: FilterValues) => void;
}>) {
  return (
    <Card className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
      <div
        className={cn(
          "grid min-w-0 flex-1 gap-2",
          fields.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"
        )}
      >
        {fields.map((field) => (
          <select
            key={field.id}
            aria-label={field.label}
            value={values[field.id] ?? ALL}
            disabled={disabled}
            onChange={(event) => onChange({ ...values, [field.id]: event.target.value })}
            className={cn(controlClasses, "min-w-0")}
          >
            <option value={ALL}>{field.allLabel}</option>
            {field.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ))}
      </div>
      {hasActiveFilter(values) ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          onClick={() => onChange(emptyFilters(fields))}
          leadingIcon={<RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />}
          className="self-end sm:self-auto"
        >
          Restablecer
        </Button>
      ) : null}
    </Card>
  );
}
