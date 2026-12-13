import type { Scenario, ScenarioProgressEntry } from "@/lib/schemas";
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

export const SCENARIO_ROADMAP_META: Record<string, ScenarioRoadmapMeta> = {
  // Red CADE (SuperCADE)
  "22222222-2222-4222-8222-222222222201": {
    order: 1,
    stageLabel: "Trato preferencial",
    channel: "Presencial",
  },
  "22222222-2222-4222-8222-222222222202": {
    order: 2,
    stageLabel: "Enfoque diferencial",
    channel: "Presencial",
  },
  "22222222-2222-4222-8222-222222222208": {
    order: 3,
    stageLabel: "Canal telefónico / SDQS",
    channel: "Telefónico",
  },
  "22222222-2222-4222-8222-222222222209": {
    order: 4,
    stageLabel: "Alta tensión P2.9",
    channel: "Presencial",
  },

  // Alcaldías Locales
  "22222222-2222-4222-8222-222222222204": {
    order: 1,
    stageLabel: "Ruta sin ping-pong",
    channel: "Presencial",
  },
  "22222222-2222-4222-8222-222222222207": {
    order: 2,
    stageLabel: "Enfoque territorial / étnico",
    channel: "Presencial",
  },
  "22222222-2222-4222-8222-222222222203": {
    order: 3,
    stageLabel: "Crisis Ley 1755",
    channel: "Presencial",
  },
  "22222222-2222-4222-8222-222222222210": {
    order: 4,
    stageLabel: "Canal virtual vencido",
    channel: "Virtual",
  },

  // Secretaría Distrital del Hábitat
  "22222222-2222-4222-8222-222222222205": {
    order: 1,
    stageLabel: "Lenguaje claro",
    channel: "Presencial",
  },
  "22222222-2222-4222-8222-222222222206": {
    order: 2,
    stageLabel: "Contención territorial",
    channel: "Presencial",
  },
  "22222222-2222-4222-8222-222222222211": {
    order: 3,
    stageLabel: "Arriendo solidario virtual",
    channel: "Virtual",
  },
  "22222222-2222-4222-8222-222222222212": {
    order: 4,
    stageLabel: "Reclamo documental crítico",
    channel: "Presencial",
  },
};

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

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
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
    const levelNumber = index + 1;
    const meta = SCENARIO_ROADMAP_META[scenario.id];
    const entry = entriesByScenario.get(scenario.id);
    const hasAttempts = Boolean(entry && entry.attempts > 0);
    const bestScore = hasAttempts && entry ? entry.bestScore : null;
    const lastScore = hasAttempts && entry ? entry.lastScore : null;
    const passed = Boolean(entry && (entry.passed || entry.bestScore >= PASSING_SCORE));

    let status: RoadmapLevelStatus;
    if (passed) {
      status = "completed";
      completedCount += 1;
      pointsEarnedInEntity += computeSessionPoints(entry?.bestScore ?? PASSING_SCORE);
    } else if (allPreviousPassed) {
      status = "active";
      if (!activeScenarioId) {
        activeScenarioId = scenario.id;
      }
      if (hasAttempts) {
        pointsEarnedInEntity += POINTS_ATTEMPT;
      }
    } else {
      status = "locked";
    }

    if (!passed) {
      allPreviousPassed = false;
    }

    const remainingToPass = passed
      ? 0
      : roundOneDecimal(Math.max(0, PASSING_SCORE - (bestScore ?? 0)));

    levels.push({
      scenario,
      levelNumber,
      stageLabel: meta?.stageLabel ?? "Protocolo entidad",
      channel: meta?.channel ?? "Presencial",
      status,
      attempts: entry?.attempts ?? 0,
      bestScore,
      lastScore,
      remainingToPass,
    });
  }

  const totalCount = levels.length;
  const pointsTargetInEntity = totalCount * POINTS_PASSING;
  const progressPercent =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return {
    levels,
    completedCount,
    totalCount,
    pointsEarnedInEntity,
    pointsTargetInEntity,
    activeScenarioId,
    allCompleted: totalCount > 0 && completedCount === totalCount,
    progressPercent,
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
    for (let i = currentIndex + 1; i < roadmap.levels.length; i += 1) {
      if (roadmap.levels[i].status !== "completed") {
        return roadmap.levels[i].scenario;
      }
    }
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

  const filtered = entries.filter((item) => item.scenarioId !== scenarioId);
  return [...filtered, nextEntry];
}
