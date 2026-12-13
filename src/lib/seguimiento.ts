import { z } from "zod";

/**
 * Seguimiento real del programa Cuidadores de la Confianza 2026 (Power BI).
 *
 * Fuente: tabla `seguimiento_2026_asistencias`, una fila por asistencia,
 * seudonimizada fuera del repo (sin nombres, documentos, contactos ni datos
 * sensibles; Ley 1581 de 2012). Aquí solo se calculan agregados y se aplica
 * la supresión de celdas pequeñas antes de que nada salga por la API.
 *
 * Dueño: Juan Felipe.
 */

/** Sesiones distintas necesarias para certificarse en el programa. */
export const CERTIFICATION_SESSIONS = 3;

/** Una entidad con menos personas que esto no se muestra por separado. */
export const MIN_PEOPLE_PER_ENTITY = 5;

/** Una cohorte mensual con menos personas nuevas que esto no se muestra. */
export const MIN_PEOPLE_PER_COHORT = 5;

/** Filas de entidades que devuelve la API (ordenadas por personas). */
export const MAX_ENTITY_ROWS = 15;

/** Personas mínimas para comparar la tasa de certificación entre entidades. */
export const MIN_PEOPLE_FOR_RANKING = 40;

/** Entidades en cada extremo del ranking de certificación. */
export const RANKING_SIZE = 6;

/** Categoría del formulario que agrupa a quienes no son de una entidad distrital. */
const NON_DISTRICT_ENTITY = /^otra\b/i;

const MONTHS_ES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

// ---------------------------------------------------------------------------
// Entrada: lo que devuelven las consultas SQL (ya agregado por la base)
// ---------------------------------------------------------------------------

export interface SeguimientoTotalsRow {
  attendances: number;
  people: number;
  sessions: number;
  entities: number;
  firstDate: string; // YYYY-MM-DD
  lastDate: string;
  avgSatisfaction: number | null; // 1..5
  avgQuizPercent: number | null; // 0..1
}

/** Cuántas personas asistieron a exactamente `sessions` sesiones distintas. */
export interface SessionsPerPersonRow {
  sessions: number;
  people: number;
}

export interface MonthlyRow {
  month: number; // 1..12
  attendances: number;
  people: number;
  newPeople: number;
  sessions: number;
}

/** Personas agrupadas por el mes de su primera asistencia. */
export interface CohortRow {
  month: number;
  newPeople: number;
  returned: number; // 2+ sesiones distintas
  certified: number; // 3+ sesiones distintas
}

export interface EntityRow {
  entity: string;
  people: number;
  certified: number;
  attendances: number;
}

/** Personas según la modalidad de su primera asistencia y cuántas volvieron. */
export interface FirstModalityRow {
  modality: string;
  people: number;
  returned: number;
}

export interface SatisfactionRow {
  answered: number;
  high: number; // respuestas 4 o 5
}

export interface SeguimientoInput {
  totals: SeguimientoTotalsRow;
  firstModality?: FirstModalityRow[];
  satisfaction?: SatisfactionRow;
  sessionsPerPerson: SessionsPerPersonRow[];
  monthly: MonthlyRow[];
  cohorts: CohortRow[];
  entities: EntityRow[];
}

// ---------------------------------------------------------------------------
// Filtros (por grupo de personas): entidad, mes de ingreso y modalidad de entrada
// ---------------------------------------------------------------------------

export interface SeguimientoFilters {
  entity?: string;
  month?: number; // 1..12, mes de la primera asistencia
  modality?: string; // modalidad de la primera asistencia
}

export interface SeguimientoFilterOptions {
  entities: string[];
  months: number[];
  modalities: string[];
}

export const FilterOptionsSchema = z.object({
  entities: z.array(z.string()),
  months: z.array(z.number().int().min(1).max(12)),
  modalities: z.array(z.string()),
});

/**
 * Lee los filtros de la URL y descarta cualquier valor que no esté entre las
 * opciones ofrecidas (entidades pequeñas incluidas): nunca llega SQL arbitrario
 * ni un filtro que aísle a pocas personas.
 */
export function parseSeguimientoFilters(
  params: URLSearchParams,
  options: SeguimientoFilterOptions
): SeguimientoFilters {
  const filters: SeguimientoFilters = {};
  const entity = params.get("entidad")?.trim();
  if (entity && options.entities.includes(entity)) filters.entity = entity;
  const month = Number(params.get("mes"));
  if (Number.isInteger(month) && options.months.includes(month)) filters.month = month;
  const modality = params.get("modalidad")?.trim();
  if (modality && options.modalities.includes(modality)) filters.modality = modality;
  return filters;
}

export function hasActiveFilters(filters: SeguimientoFilters): boolean {
  return Boolean(filters.entity || filters.month || filters.modality);
}

// ---------------------------------------------------------------------------
// Salida: contrato de GET /api/seguimiento
// ---------------------------------------------------------------------------

export const SeguimientoResponseSchema = z.discriminatedUnion("available", [
  z.object({
    available: z.literal(false),
    reason: z.string(),
    filterOptions: FilterOptionsSchema.optional(),
  }),
  z.object({
    available: z.literal(true),
    generatedAt: z.string(),
    period: z.object({ from: z.string(), to: z.string() }),
    filterOptions: FilterOptionsSchema.optional(),
    /** true si los KPIs describen solo al grupo filtrado. */
    filtered: z.boolean().optional(),
    kpis: z.object({
      attendances: z.number().int().nonnegative(),
      people: z.number().int().nonnegative(),
      sessions: z.number().int().nonnegative(),
      entities: z.number().int().nonnegative(),
      certifiedRatePercent: z.number().min(0).max(100),
      singleSessionRatePercent: z.number().min(0).max(100),
      avgSessionsPerPerson: z.number().nonnegative(),
      avgSatisfaction: z.number().nullable(),
      avgQuizPercent: z.number().nullable(),
    }),
    funnel: z.object({
      one: z.number().int().nonnegative(),
      two: z.number().int().nonnegative(),
      threePlus: z.number().int().nonnegative(),
    }),
    monthly: z.array(
      z.object({
        month: z.string(),
        attendances: z.number().int().nonnegative(),
        people: z.number().int().nonnegative(),
        newPeople: z.number().int().nonnegative(),
        sessions: z.number().int().nonnegative(),
      })
    ),
    cohorts: z.array(
      z.object({
        month: z.string(),
        newPeople: z.number().int().nonnegative(),
        returnRatePercent: z.number().min(0).max(100),
        certifiedRatePercent: z.number().min(0).max(100),
      })
    ),
    opportunity: z.object({
      /** Personas con 2 sesiones: a una de certificarse. */
      oneSessionAway: z.number().int().nonnegative(),
      /** Aumento de certificados si todas ellas asistieran a una sesión más. */
      upliftPercent: z.number().nonnegative(),
    }),
    ranking: z.object({
      top: z.array(z.object({ entity: z.string(), people: z.number().int(), certifiedRatePercent: z.number() })),
      bottom: z.array(z.object({ entity: z.string(), people: z.number().int(), certifiedRatePercent: z.number() })),
      eligible: z.number().int().nonnegative(),
    }),
    findings: z.object({
      modalityReturn: z.array(
        z.object({
          modality: z.string(),
          people: z.number().int().nonnegative(),
          returnRatePercent: z.number().min(0).max(100),
        })
      ),
      satisfactionHighPercent: z.number().min(0).max(100).nullable(),
    }),
    entities: z.object({
      rows: z.array(
        z.object({
          entity: z.string(),
          people: z.number().int().nonnegative(),
          attendances: z.number().int().nonnegative(),
          certifiedRatePercent: z.number().min(0).max(100),
        })
      ),
      /** Entidades con datos suficientes que no caben en `rows`. */
      notShown: z.number().int().nonnegative(),
      /** Entidades ocultas por tener menos de MIN_PEOPLE_PER_ENTITY personas. */
      suppressed: z.number().int().nonnegative(),
    }),
  }),
]);

export type SeguimientoResponse = z.infer<typeof SeguimientoResponseSchema>;
export type SeguimientoData = Extract<SeguimientoResponse, { available: true }>;

// ---------------------------------------------------------------------------
// Cálculo
// ---------------------------------------------------------------------------

function percent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function round(value: number | null, decimals: number): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function monthName(month: number): string {
  return MONTHS_ES[month - 1] ?? String(month);
}

export function buildFunnel(rows: SessionsPerPersonRow[]) {
  const funnel = { one: 0, two: 0, threePlus: 0 };
  for (const row of rows) {
    if (row.sessions <= 0) continue;
    if (row.sessions === 1) funnel.one += row.people;
    else if (row.sessions === 2) funnel.two += row.people;
    else funnel.threePlus += row.people;
  }
  return funnel;
}

/**
 * Entidades con al menos MIN_PEOPLE_PER_ENTITY personas, de mayor a menor;
 * las demás solo se cuentan. Así ninguna fila describe a una o dos personas.
 */
export function buildEntityRows(rows: EntityRow[], maxRows = MAX_ENTITY_ROWS) {
  const eligible = rows
    .filter((row) => row.people >= MIN_PEOPLE_PER_ENTITY)
    .sort((a, b) => b.people - a.people || a.entity.localeCompare(b.entity, "es"));

  return {
    rows: eligible.slice(0, maxRows).map((row) => ({
      entity: row.entity,
      people: row.people,
      attendances: row.attendances,
      certifiedRatePercent: percent(row.certified, row.people),
    })),
    notShown: Math.max(0, eligible.length - maxRows),
    suppressed: rows.length - eligible.length,
  };
}

/**
 * Extremos de certificación entre entidades distritales con al menos
 * MIN_PEOPLE_FOR_RANKING personas (con menos, una tasa no es comparable).
 */
export function buildEntityRanking(rows: EntityRow[], size = RANKING_SIZE) {
  const eligible = rows
    .filter((row) => row.people >= MIN_PEOPLE_FOR_RANKING && !NON_DISTRICT_ENTITY.test(row.entity))
    .map((row) => ({
      entity: row.entity,
      people: row.people,
      certifiedRatePercent: percent(row.certified, row.people),
    }))
    .sort((a, b) => b.certifiedRatePercent - a.certifiedRatePercent || b.people - a.people);

  const topCount = Math.min(size, Math.ceil(eligible.length / 2));
  const bottomCount = Math.min(size, eligible.length - topCount);
  return {
    top: eligible.slice(0, topCount),
    bottom: eligible.slice(eligible.length - bottomCount).reverse(),
    eligible: eligible.length,
  };
}

export function buildSeguimientoResponse(
  input: SeguimientoInput,
  now: Date = new Date()
): SeguimientoData {
  const { totals } = input;
  const funnel = buildFunnel(input.sessionsPerPerson);
  const peopleInFunnel = funnel.one + funnel.two + funnel.threePlus;

  return {
    available: true,
    generatedAt: now.toISOString(),
    period: { from: totals.firstDate, to: totals.lastDate },
    kpis: {
      attendances: totals.attendances,
      people: totals.people,
      sessions: totals.sessions,
      entities: totals.entities,
      certifiedRatePercent: percent(funnel.threePlus, peopleInFunnel),
      singleSessionRatePercent: percent(funnel.one, peopleInFunnel),
      avgSessionsPerPerson: round(totals.people > 0 ? totals.attendances / totals.people : 0, 2) ?? 0,
      avgSatisfaction: round(totals.avgSatisfaction, 2),
      avgQuizPercent: round(totals.avgQuizPercent === null ? null : totals.avgQuizPercent * 100, 1),
    },
    funnel,
    monthly: [...input.monthly]
      .sort((a, b) => a.month - b.month)
      .map((row) => ({
        month: monthName(row.month),
        attendances: row.attendances,
        people: row.people,
        newPeople: row.newPeople,
        sessions: row.sessions,
      })),
    cohorts: [...input.cohorts]
      .filter((row) => row.newPeople >= MIN_PEOPLE_PER_COHORT)
      .sort((a, b) => a.month - b.month)
      .map((row) => ({
        month: monthName(row.month),
        newPeople: row.newPeople,
        returnRatePercent: percent(row.returned, row.newPeople),
        certifiedRatePercent: percent(row.certified, row.newPeople),
      })),
    opportunity: {
      oneSessionAway: funnel.two,
      upliftPercent: funnel.threePlus > 0 ? Math.round((funnel.two / funnel.threePlus) * 100) : 0,
    },
    ranking: buildEntityRanking(input.entities),
    findings: {
      modalityReturn: [...(input.firstModality ?? [])]
        .filter((row) => row.people >= MIN_PEOPLE_PER_COHORT)
        .sort((a, b) => b.people - a.people)
        .map((row) => ({
          modality: row.modality,
          people: row.people,
          returnRatePercent: percent(row.returned, row.people),
        })),
      satisfactionHighPercent:
        input.satisfaction && input.satisfaction.answered > 0
          ? percent(input.satisfaction.high, input.satisfaction.answered)
          : null,
    },
    entities: buildEntityRows(input.entities),
  };
}
