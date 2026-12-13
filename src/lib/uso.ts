import { z } from "zod";

/**
 * Uso de ConfIA: cuánto practican los servidores en la aplicación.
 *
 * Solo prácticas reales: sin semilla, sin cohorte sintética y sin las cuentas
 * demo (el filtro vive en `repository.ts`). Un servidor es un `user_id` o, si
 * practicó sin sesión, su `participant_key` anónimo. Aquí solo hay agregados.
 *
 * Dueño: Juan Felipe.
 */

/** Con menos servidores, cualquier promedio o tasa describe a personas concretas. */
export const MIN_SERVERS_FOR_METRICS = 5;

/** Días de la serie de actividad. */
export const ACTIVITY_DAYS = 28;

/** Escenarios en el ranking de los más practicados. */
export const TOP_SCENARIOS = 5;

// ---------------------------------------------------------------------------
// Filtros: entidad, escenario y periodo
// ---------------------------------------------------------------------------

export const USAGE_PERIODS = [7, 28] as const;

export interface UsageOption {
  value: string;
  label: string;
}

export interface UsageFilterOptions {
  entities: UsageOption[];
  scenarios: UsageOption[];
}

export interface UsageFilters {
  entityId?: string;
  scenarioId?: string;
  days?: number;
}

/** Solo valores ofrecidos: nunca llega a SQL un id arbitrario. */
export function parseUsageFilters(params: URLSearchParams, options: UsageFilterOptions): UsageFilters {
  const filters: UsageFilters = {};
  const entity = params.get("entidad");
  if (entity && options.entities.some((o) => o.value === entity)) filters.entityId = entity;
  const scenario = params.get("escenario");
  if (scenario && options.scenarios.some((o) => o.value === scenario)) filters.scenarioId = scenario;
  const days = Number(params.get("dias"));
  if ((USAGE_PERIODS as readonly number[]).includes(days)) filters.days = days;
  return filters;
}

// ---------------------------------------------------------------------------
// Entrada (agregada en SQL)
// ---------------------------------------------------------------------------

export interface UsageTotalsRow {
  practices: number;
  servers: number;
  active7d: number;
  returning: number; // servidores con 2+ prácticas
  habitual: number; // servidores con 3+ prácticas
  firstAt: string | null;
  lastAt: string | null;
  avgEmpathy: number | null;
  avgClarity: number | null;
  avgDeescalation: number | null;
  avgResolution: number | null;
  alerts: number; // prácticas con alguna alerta >= 0.6
}

export interface UsageDayRow {
  day: string; // YYYY-MM-DD, hora de Bogotá
  practices: number;
  servers: number;
}

export interface UsageEntityRow {
  entity: string;
  practices: number;
  servers: number;
  avgScore: number | null;
}

export interface UsageScenarioRow {
  title: string;
  practices: number;
  servers: number;
  avgScore: number | null;
}

export interface UsageInput {
  totals: UsageTotalsRow;
  days: UsageDayRow[];
  entities: UsageEntityRow[];
  scenarios: UsageScenarioRow[];
}

// ---------------------------------------------------------------------------
// Salida: contrato de GET /api/uso
// ---------------------------------------------------------------------------

const ScoreSchema = z.number().min(1).max(10).nullable();

const OptionSchema = z.object({ value: z.string(), label: z.string() });

export const UsageResponseSchema = z.object({
  generatedAt: z.string(),
  filterOptions: z.object({ entities: z.array(OptionSchema), scenarios: z.array(OptionSchema) }).optional(),
  filtered: z.boolean().optional(),
  /** false si hay menos de MIN_SERVERS_FOR_METRICS servidores: solo conteos totales. */
  showMetrics: z.boolean(),
  kpis: z.object({
    practices: z.number().int().nonnegative(),
    servers: z.number().int().nonnegative(),
    practicesPerServer: z.number().nonnegative(),
    active7d: z.number().int().nonnegative(),
    returningRatePercent: z.number().min(0).max(100),
    habitualRatePercent: z.number().min(0).max(100),
    averageScore: ScoreSchema,
    alertRatePercent: z.number().min(0).max(100),
    firstAt: z.string().nullable(),
    lastAt: z.string().nullable(),
  }),
  competencies: z.array(z.object({ key: z.string(), label: z.string(), average: ScoreSchema })),
  activity: z.array(
    z.object({
      day: z.string(),
      practices: z.number().int().nonnegative(),
      servers: z.number().int().nonnegative(),
    })
  ),
  entities: z.array(
    z.object({
      entity: z.string(),
      practices: z.number().int().nonnegative(),
      servers: z.number().int().nonnegative(),
      averageScore: ScoreSchema,
    })
  ),
  scenarios: z.array(
    z.object({
      title: z.string(),
      practices: z.number().int().nonnegative(),
      averageScore: ScoreSchema,
    })
  ),
});

export type UsageResponse = z.infer<typeof UsageResponseSchema>;

// ---------------------------------------------------------------------------
// Cálculo
// ---------------------------------------------------------------------------

function percent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function score(value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  return Math.round(Math.min(10, Math.max(1, value)) * 10) / 10;
}

function addDays(day: string, delta: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

/** Serie continua de ACTIVITY_DAYS días que termina en `today` (días sin práctica = 0). */
export function buildActivitySeries(rows: UsageDayRow[], today: string, days = ACTIVITY_DAYS) {
  const byDay = new Map(rows.map((row) => [row.day, row]));
  return Array.from({ length: days }, (_, index) => {
    const day = addDays(today, index - (days - 1));
    const row = byDay.get(day);
    return { day, practices: row?.practices ?? 0, servers: row?.servers ?? 0 };
  });
}

export function buildUsageResponse(
  input: UsageInput,
  today: string,
  now: Date = new Date(),
  activityDays: number = ACTIVITY_DAYS
): UsageResponse {
  const t = input.totals;
  const showMetrics = t.servers >= MIN_SERVERS_FOR_METRICS;
  const competencyValues = [t.avgEmpathy, t.avgClarity, t.avgDeescalation, t.avgResolution];
  const known = competencyValues.filter((v): v is number => v !== null);
  const average = known.length === 4 ? known.reduce((a, b) => a + b, 0) / 4 : null;

  return {
    generatedAt: now.toISOString(),
    showMetrics,
    kpis: {
      practices: t.practices,
      servers: t.servers,
      practicesPerServer: t.servers > 0 ? Math.round((t.practices / t.servers) * 10) / 10 : 0,
      active7d: t.active7d,
      returningRatePercent: showMetrics ? percent(t.returning, t.servers) : 0,
      habitualRatePercent: showMetrics ? percent(t.habitual, t.servers) : 0,
      averageScore: showMetrics ? score(average) : null,
      alertRatePercent: showMetrics ? percent(t.alerts, t.practices) : 0,
      firstAt: t.firstAt,
      lastAt: t.lastAt,
    },
    competencies: showMetrics
      ? [
          { key: "empathy", label: "Empatía", average: score(t.avgEmpathy) },
          { key: "clarity", label: "Claridad", average: score(t.avgClarity) },
          { key: "deescalation", label: "Manejo de tensión", average: score(t.avgDeescalation) },
          { key: "resolution", label: "Resolución (P2.9)", average: score(t.avgResolution) },
        ]
      : [],
    activity: buildActivitySeries(input.days, today, activityDays),
    // Por entidad y escenario, el promedio solo con 5+ servidores (Ley 1581).
    entities: [...input.entities]
      .sort((a, b) => b.practices - a.practices || a.entity.localeCompare(b.entity, "es"))
      .map((row) => ({
        entity: row.entity,
        practices: row.practices,
        servers: row.servers,
        averageScore: row.servers >= MIN_SERVERS_FOR_METRICS ? score(row.avgScore) : null,
      })),
    scenarios: [...input.scenarios]
      .sort((a, b) => b.practices - a.practices || a.title.localeCompare(b.title, "es"))
      .slice(0, TOP_SCENARIOS)
      .map((row) => ({
        title: row.title,
        practices: row.practices,
        averageScore: row.servers >= MIN_SERVERS_FOR_METRICS ? score(row.avgScore) : null,
      })),
  };
}
