import type { RoadmapSummary, Scenario, ScenarioProgressEntry } from "@/lib/schemas";
import { MAX_SCORE, PASSING_SCORE } from "@/lib/scoring";

export type RoadmapChannel = "Presencial" | "Telefónico" | "Virtual";

export interface ScenarioRoadmapMeta {
  order: number;
  stageLabel: string;
  channel: RoadmapChannel;
}

export const POINTS_EXCELLENCE = 35;
export const POINTS_PASSING = 25;
export const POINTS_ATTEMPT = 10;

const SEED_ID_PREFIX = "22222222-2222-4222-8222-22222222";

const ROADMAP_META_ROWS: ReadonlyArray<
  readonly [suffix: string, order: number, stageLabel: string, channel: RoadmapChannel]
> = [
  // Red CADE (SuperCADE) — Niveles 1..10
  ["2201", 1, "Trato preferencial", "Presencial"],
  ["2202", 2, "Enfoque diferencial", "Presencial"],
  ["2208", 3, "Canal telefónico / SDQS", "Telefónico"],
  ["2209", 4, "Alta tensión P2.9", "Presencial"],
  ["2213", 5, "Cuidado y género", "Presencial"],
  ["2214", 6, "Lenguaje claro catastral", "Presencial"],
  ["2215", 7, "Resolución virtual SEP", "Virtual"],
  ["2216", 8, "Acceso sin brecha digital", "Presencial"],
  ["2217", 9, "Relevo respetuoso", "Presencial"],
  ["2218", 10, "Integrador interseccional P2.9", "Presencial"],

  // Alcaldías Locales — Niveles 1..10
  ["2204", 1, "Ruta sin ping-pong", "Presencial"],
  ["2207", 2, "Enfoque territorial / étnico", "Presencial"],
  ["2203", 3, "Crisis Ley 1755", "Presencial"],
  ["2210", 4, "Canal virtual vencido", "Virtual"],
  ["2219", 5, "Ajuste razonable físico", "Presencial"],
  ["2220", 6, "Traducción jurídica clara", "Presencial"],
  ["2221", 7, "Urgencia telefónica SEP", "Telefónico"],
  ["2222", 8, "Inclusión sin internet", "Presencial"],
  ["2223", 9, "Contención y reapertura", "Presencial"],
  ["2224", 10, "Integrador territorial P2.9", "Presencial"],

  // Secretaría Distrital del Hábitat — Niveles 1..10
  ["2205", 1, "Lenguaje claro", "Presencial"],
  ["2206", 2, "Contención territorial", "Presencial"],
  ["2211", 3, "Arriendo solidario virtual", "Virtual"],
  ["2212", 4, "Reclamo documental crítico", "Presencial"],
  ["2225", 5, "Ajuste auditivo y escrito", "Presencial"],
  ["2226", 6, "Cierre financiero sencillo", "Presencial"],
  ["2227", 7, "Seguimiento telefónico SEP", "Telefónico"],
  ["2228", 8, "Titulación presencial P2.7", "Presencial"],
  ["2229", 9, "Contención en feria masiva", "Presencial"],
  ["2230", 10, "Integrador cierre P2.9", "Presencial"],
];

export const SCENARIO_ROADMAP_META: Record<string, ScenarioRoadmapMeta> = Object.fromEntries(
  ROADMAP_META_ROWS.map(([suffix, order, stageLabel, channel]) => [
    `${SEED_ID_PREFIX}${suffix}`,
    { order, stageLabel, channel },
  ])
);

export type RoadmapLevelStatus = "completed" | "active" | "locked";

export interface RoadmapLevelItem {
  scenario: Scenario;
  levelNumber: number;
  stageLabel: string;
  channel: RoadmapChannel;
  status: RoadmapLevelStatus;
  attempts: number;
  bestScore: number | null;
  lastScore: number | null;
  remainingToPass: number;
}

export interface EntityRoadmap {
  levels: RoadmapLevelItem[];
  completedCount: number;
  totalCount: number;
  pointsEarnedInEntity: number;
  pointsTargetInEntity: number;
  activeScenarioId: string | null;
  allCompleted: boolean;
  progressPercent: number;
}

export function computeSessionPoints(overallScore: number): number {
  if (overallScore >= 9.0) return POINTS_EXCELLENCE;
  if (overallScore >= PASSING_SCORE) return POINTS_PASSING;
  return POINTS_ATTEMPT;
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function compareScenariosForRoadmap(a: Scenario, b: Scenario): number {
  const orderA = SCENARIO_ROADMAP_META[a.id]?.order ?? Number.MAX_SAFE_INTEGER;
  const orderB = SCENARIO_ROADMAP_META[b.id]?.order ?? Number.MAX_SAFE_INTEGER;
  if (orderA !== orderB) {
    return orderA - orderB;
  }

  const timeA = a.createdAt ? Date.parse(a.createdAt) : 0;
  const timeB = b.createdAt ? Date.parse(b.createdAt) : 0;
  if (Number.isFinite(timeA) && Number.isFinite(timeB) && timeA !== timeB) {
    return timeA - timeB;
  }

  return a.title.localeCompare(b.title, "es-CO");
}

function resolveLevelStatus(passed: boolean, allPreviousPassed: boolean): RoadmapLevelStatus {
  if (passed) return "completed";
  return allPreviousPassed ? "active" : "locked";
}

function resolveLevelPoints(
  status: RoadmapLevelStatus,
  hasAttempts: boolean,
  bestScore: number | null
): number {
  if (status === "completed") {
    return computeSessionPoints(bestScore ?? PASSING_SCORE);
  }
  return status === "active" && hasAttempts ? POINTS_ATTEMPT : 0;
}

function createLevelItem(
  scenario: Scenario,
  levelNumber: number,
  entry: ScenarioProgressEntry | undefined,
  allPreviousPassed: boolean
): { item: RoadmapLevelItem; points: number; passed: boolean } {
  const meta = SCENARIO_ROADMAP_META[scenario.id];
  const hasAttempts = Boolean(entry && entry.attempts > 0);
  const bestScore = hasAttempts && entry ? entry.bestScore : null;
  const lastScore = hasAttempts && entry ? entry.lastScore : null;
  const passed = Boolean(entry && (entry.passed || entry.bestScore >= PASSING_SCORE));
  const status = resolveLevelStatus(passed, allPreviousPassed);
  const remainingToPass = passed
    ? 0
    : roundOneDecimal(Math.max(0, PASSING_SCORE - (bestScore ?? 0)));

  return {
    item: {
      scenario,
      levelNumber,
      stageLabel: meta?.stageLabel ?? "Protocolo entidad",
      channel: meta?.channel ?? "Presencial",
      status,
      attempts: entry?.attempts ?? 0,
      bestScore,
      lastScore,
      remainingToPass,
    },
    points: resolveLevelPoints(status, hasAttempts, bestScore),
    passed,
  };
}

export function buildEntityRoadmap(
  scenarios: Scenario[],
  entriesByScenario: ReadonlyMap<string, ScenarioProgressEntry>
): EntityRoadmap {
  const ordered = [...scenarios].sort(compareScenariosForRoadmap);
  const levels: RoadmapLevelItem[] = [];

  let allPreviousPassed = true;
  let activeScenarioId: string | null = null;
  let completedCount = 0;
  let pointsEarnedInEntity = 0;

  for (let index = 0; index < ordered.length; index += 1) {
    const scenario = ordered[index];
    const built = createLevelItem(
      scenario,
      index + 1,
      entriesByScenario.get(scenario.id),
      allPreviousPassed
    );

    levels.push(built.item);
    pointsEarnedInEntity += built.points;
    if (built.passed) {
      completedCount += 1;
    } else {
      allPreviousPassed = false;
      activeScenarioId ??= scenario.id;
    }
  }

  const totalCount = levels.length;
  return {
    levels,
    completedCount,
    totalCount,
    pointsEarnedInEntity,
    pointsTargetInEntity: totalCount * POINTS_PASSING,
    activeScenarioId,
    allCompleted: totalCount > 0 && completedCount === totalCount,
    progressPercent: totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0,
  };
}

export function findNextScenarioInRoadmap(
  roadmap: EntityRoadmap,
  currentScenarioId: string
): Scenario | null {
  const currentIndex = roadmap.levels.findIndex(
    (item) => item.scenario.id === currentScenarioId
  );

  if (currentIndex >= 0) {
    const upcoming = roadmap.levels
      .slice(currentIndex + 1)
      .find((item) => item.status !== "completed");
    if (upcoming) return upcoming.scenario;
  }

  const firstPending = roadmap.levels.find((item) => item.status !== "completed");
  return firstPending ? firstPending.scenario : null;
}

export function mergeScenarioProgressEntry(
  entries: ScenarioProgressEntry[],
  scenarioId: string,
  overallScore: number
): ScenarioProgressEntry[] {
  const safeScore = Math.min(MAX_SCORE, Math.max(0, roundOneDecimal(overallScore)));
  const existing = entries.find((item) => item.scenarioId === scenarioId);
  const nextEntry: ScenarioProgressEntry = existing
    ? {
        scenarioId,
        bestScore: Math.max(existing.bestScore, safeScore),
        lastScore: safeScore,
        attempts: existing.attempts + 1,
        passed: existing.passed || safeScore >= PASSING_SCORE,
      }
    : {
        scenarioId,
        bestScore: safeScore,
        lastScore: safeScore,
        attempts: 1,
        passed: safeScore >= PASSING_SCORE,
      };

  return [...entries.filter((item) => item.scenarioId !== scenarioId), nextEntry];
}

export function aggregateRoadmapFromRows(
  rows: ReadonlyArray<{ scenarioId: string; overallScore: number }>
): RoadmapSummary {
  const byScenario = new Map<string, ScenarioProgressEntry>();
  let totalPoints = 0;

  for (const row of rows) {
    const score = roundOneDecimal(row.overallScore);
    totalPoints += computeSessionPoints(score);
    const prev = byScenario.get(row.scenarioId);
    if (prev) {
      byScenario.set(row.scenarioId, {
        scenarioId: row.scenarioId,
        bestScore: Math.max(prev.bestScore, score),
        lastScore: prev.lastScore,
        attempts: prev.attempts + 1,
        passed: prev.passed || score >= PASSING_SCORE,
      });
    } else {
      byScenario.set(row.scenarioId, {
        scenarioId: row.scenarioId,
        bestScore: score,
        lastScore: score,
        attempts: 1,
        passed: score >= PASSING_SCORE,
      });
    }
  }

  const entries = Array.from(byScenario.values());
  return {
    entries,
    totalPoints,
    totalSessions: rows.length,
    passedCount: entries.filter((entry) => entry.passed).length,
    passingScore: PASSING_SCORE,
    maxScore: MAX_SCORE,
  };
}
