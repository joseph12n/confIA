import type {
  CompetencyKey,
  CompetencyScores,
  DashboardResponse,
  EntityComparison,
  EvaluationEngine,
  WeeklyPoint,
} from "@/lib/schemas";
import {
  COMPETENCY_META,
  computeOverallScore,
  isAlertActive,
} from "@/lib/scoring";

/**
 * Constructor puro del tablero `/impacto`.
 * Lo usan por igual el camino PostgreSQL y el store en memoria, para que ambos
 * devuelvan exactamente la misma forma y la misma lógica de agregación.
 */

export interface DashboardEntityInput {
  id: string;
  slug: string;
  name: string;
}

export interface DashboardSessionInput {
  id: string;
  entityId: string;
  scenarioId: string;
  serverName: string;
  scores: CompetencyScores;
  defensiveToneProb: number;
  noClearRouteProb: number;
  evaluationEngine: EvaluationEngine;
  /** Identificador anónimo del navegador (cookie `confia_pid`), nunca PII. */
  participantKey?: string | null;
  /** ISO 8601 */
  createdAt: string;
}

export interface DashboardInput {
  source: "database" | "mock";
  entities: DashboardEntityInput[];
  /** scenarioId → título, para el banner "Última práctica registrada". */
  scenarioTitles: Map<string, string>;
  sessions: DashboardSessionInput[];
  now?: Date;
}

export const WEEK_LABELS = ["Semana 1", "Semana 2", "Semana 3", "Semana 4"] as const;

/**
 * Las sesiones semilla de `seed-data.ts` usan ids deterministas con este prefijo
 * (`33333333-3333-4333-8333-3333333333NN`); así se distinguen de prácticas reales.
 */
const SEED_SESSION_ID_PREFIX = "33333333-3333-4333-8333-";

export function isSeedSession(sessionId: string): boolean {
  return sessionId.startsWith(SEED_SESSION_ID_PREFIX);
}

/**
 * Umbral para mostrar el piloto de práctica en /impacto: por debajo, unas pocas
 * sesiones (o pruebas del equipo) no describen el uso real del programa.
 */
export const MIN_PILOT_SESSIONS = 30;
export const MIN_PILOT_PARTICIPANTS = 10;

export function isPilotReady(kpis: { totalSessions: number; participants: number }): boolean {
  return kpis.totalSessions >= MIN_PILOT_SESSIONS && kpis.participants >= MIN_PILOT_PARTICIPANTS;
}
const WEEK_MS = 7 * 86_400_000;
const COMPETENCY_KEYS: CompetencyKey[] = [
  "empathy",
  "clarity",
  "deescalation",
  "resolution",
];

/**
 * Semana relativa a `now`: 0–6 días → "Semana 4", 7–13 → "Semana 3",
 * 14–20 → "Semana 2", 21–27 → "Semana 1". Devuelve null si tiene 28 días o más,
 * o si alguna de las dos fechas es inválida (auditoría H6: antes devolvía undefined).
 * Un `createdAt` levemente en el futuro (desfase de reloj BD/servidor) cuenta como hoy.
 */
export function relativeWeekLabel(createdAt: string, now: Date): string | null {
  const createdMs = new Date(createdAt).getTime();
  const nowMs = now.getTime();
  if (!Number.isFinite(createdMs) || !Number.isFinite(nowMs)) return null;
  const ageMs = Math.max(0, nowMs - createdMs);
  const weeksAgo = Math.floor(ageMs / WEEK_MS);
  if (weeksAgo >= WEEK_LABELS.length) return null;
  return WEEK_LABELS[WEEK_LABELS.length - 1 - weeksAgo];
}

/** Punto del gráfico semanal: `null` donde la semana no tuvo prácticas. */
export type WeeklyChartPoint = Omit<WeeklyPoint, CompetencyKey | "average"> &
  Record<CompetencyKey | "average", number | null>;

/**
 * El contrato (`WeeklyPointSchema`) exige números, así que una semana sin prácticas
 * llega con puntajes 0. Graficados tal cual, la línea cae a 0 como si esa semana se
 * hubiera atendido pésimo. Aquí se cambian por `null` para que Recharts deje un hueco.
 */
export function toWeeklyChartPoints(points: WeeklyPoint[]): WeeklyChartPoint[] {
  return points.map((point) =>
    point.sessions > 0
      ? point
      : {
          ...point,
          empathy: null,
          clarity: null,
          deescalation: null,
          resolution: null,
          average: null,
        }
  );
}

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10;
}

function hasAlert(s: DashboardSessionInput): boolean {
  return isAlertActive(s.defensiveToneProb) || isAlertActive(s.noClearRouteProb);
}

function competencyAverages(group: DashboardSessionInput[]) {
  const empathy = avg(group.map((s) => s.scores.empathy));
  const clarity = avg(group.map((s) => s.scores.clarity));
  const deescalation = avg(group.map((s) => s.scores.deescalation));
  const resolution = avg(group.map((s) => s.scores.resolution));
  return {
    empathy,
    clarity,
    deescalation,
    resolution,
    average: avg([empathy, clarity, deescalation, resolution]),
  };
}

export interface DashboardQueryFilters {
  entityId?: string;
  week?: string;
  engine?: EvaluationEngine;
}

/**
 * Filtra las sesiones por entidad, semana relativa o motor manteniendo la lista
 * completa de entidades para los selectores del tablero.
 */
export function filterDashboardInput(
  input: DashboardInput,
  filters: DashboardQueryFilters
): DashboardInput {
  const now = input.now ?? new Date();
  const hasEntity = Boolean(filters.entityId && filters.entityId !== "all");
  const hasWeek = Boolean(filters.week && filters.week !== "all");
  const hasEngine = Boolean(filters.engine);

  if (!hasEntity && !hasWeek && !hasEngine) {
    return input;
  }

  const filtered = input.sessions.filter((session) => {
    if (hasEntity && session.entityId !== filters.entityId) return false;
    if (hasEngine && session.evaluationEngine !== filters.engine) return false;
    if (hasWeek && relativeWeekLabel(session.createdAt, now) !== filters.week) {
      return false;
    }
    return true;
  });

  return {
    ...input,
    sessions: filtered,
  };
}

export function buildDashboardResponse(input: DashboardInput): DashboardResponse {
  const now = input.now ?? new Date();
  const { entities, sessions, scenarioTitles } = input;

  // Siempre 4 puntos (contrato del smoke test). Una semana sin sesiones queda en 0.
  const weeklyEvolution: WeeklyPoint[] = WEEK_LABELS.map((week) => {
    const group = sessions.filter((s) => relativeWeekLabel(s.createdAt, now) === week);
    return { week, sessions: group.length, ...competencyAverages(group) };
  });

  const entityComparison: EntityComparison[] = entities.map((entity) => {
    const group = sessions.filter((s) => s.entityId === entity.id);
    const alerts = group.filter(hasAlert).length;
    return {
      entityId: entity.id,
      slug: entity.slug,
      entityName: entity.name,
      sessions: group.length,
      ...competencyAverages(group),
      alertRatePercent:
        group.length === 0 ? 0 : Math.round((alerts / group.length) * 100),
    };
  });

  const latest =
    [...sessions].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )[0] ?? null;
  const latestEntity = latest ? entities.find((e) => e.id === latest.entityId) : null;

  const totalAlerts = sessions.filter(hasAlert).length;

  // Hábito por participante (issue #34): cuántos vuelven, no cuántas sesiones hay.
  const sessionsPerParticipant = new Map<string, number>();
  for (const session of sessions) {
    if (!session.participantKey) continue;
    sessionsPerParticipant.set(
      session.participantKey,
      (sessionsPerParticipant.get(session.participantKey) ?? 0) + 1
    );
  }
  const participants = sessionsPerParticipant.size;
  let oneSession = 0;
  let twoSessions = 0;
  let threePlusSessions = 0;
  for (const count of sessionsPerParticipant.values()) {
    if (count >= 3) threePlusSessions += 1;
    else if (count === 2) twoSessions += 1;
    else oneSession += 1;
  }

  // Brecha prioritaria: la competencia más baja entre las entidades con sesiones.
  let worstEntity: EntityComparison | undefined;
  let worstKey: CompetencyKey = "resolution";
  let worstScore = 10;
  for (const ent of entityComparison) {
    if (ent.sessions === 0) continue;
    for (const key of COMPETENCY_KEYS) {
      if (ent[key] < worstScore) {
        worstScore = ent[key];
        worstKey = key;
        worstEntity = ent;
      }
    }
  }

  return {
    generatedAt: now.toISOString(),
    source: input.source,
    latestPractice: latest
      ? {
          sessionId: latest.id,
          serverName: latest.serverName,
          entityName: latestEntity?.name ?? "Entidad Distrital",
          scenarioTitle: scenarioTitles.get(latest.scenarioId) ?? "Práctica de ventanilla",
          overallScore: computeOverallScore(latest.scores),
          evaluationEngine: latest.evaluationEngine,
          hasActiveAlert: hasAlert(latest),
          createdAt: latest.createdAt,
        }
      : null,
    kpis: {
      totalSessions: sessions.length,
      overallAverage: avg(sessions.map((s) => computeOverallScore(s.scores))),
      activeEntities: entities.length,
      alertRatePercent:
        sessions.length === 0 ? 0 : Math.round((totalAlerts / sessions.length) * 100),
      demoSessions: sessions.filter((s) => isSeedSession(s.id)).length,
      participants,
      repeatRatePercent:
        participants === 0
          ? 0
          : Math.round((threePlusSessions / participants) * 100),
      sessionsDistribution: {
        one: oneSession,
        two: twoSessions,
        threePlus: threePlusSessions,
      },
    },
    weeklyEvolution,
    entityComparison,
    priorityGap: {
      competency: worstKey,
      label: COMPETENCY_META[worstKey].label,
      axis: COMPETENCY_META[worstKey].axis,
      averageScore: worstEntity ? worstScore : 0,
      entityName: worstEntity?.entityName ?? "Sin sesiones registradas",
      recommendation:
        worstKey === "resolution"
          ? "Reforzar confirmación explícita P2.9 al cierre de cada atención para evitar devoluciones y reprocesos."
          : "Reforzar micro-prácticas de 2 minutos enfocadas en lenguaje cotidiano y contención emocional.",
    },
  };
}
