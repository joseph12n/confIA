import { z } from "zod";
import { computeSessionPoints } from "@/lib/roadmap";
import type { CompetencyScores } from "@/lib/schemas";
import { PASSING_SCORE, computeOverallScore } from "@/lib/scoring";

export const LEADERBOARD_LIMIT = 15;

export interface ParticipantTierInfo {
  readonly tier: string;
  readonly nextTierLabel: string | null;
  readonly pointsToNextTier: number;
  readonly tierProgressPercent: number;
}

const TIER_LEVELS = [
  { min: 0, max: 50, label: "Iniciando", next: "En Camino" },
  { min: 50, max: 150, label: "En Camino", next: "Cuidador Destacado" },
  { min: 150, max: 350, label: "Cuidador Destacado", next: "Embajador de Confianza" },
  { min: 350, max: null, label: "Embajador de Confianza", next: null },
] as const;

export const LeaderboardEntrySchema = z.object({
  rank: z.number().int().positive(),
  alias: z.string().min(1),
  entityName: z.string().min(1),
  tier: z.string().min(1),
  points: z.number().int().nonnegative(),
  sessions: z.number().int().nonnegative(),
  passedLevels: z.number().int().nonnegative(),
  averageScore: z.number().min(0).max(10),
  isCurrentUser: z.boolean(),
});
export type LeaderboardEntry = z.infer<typeof LeaderboardEntrySchema>;

export const EntityProgressItemSchema = z.object({
  entityId: z.string().min(1),
  entityName: z.string().min(1),
  passedLevels: z.number().int().nonnegative(),
  totalLevels: z.number().int().nonnegative(),
  sessions: z.number().int().nonnegative(),
  averageScore: z.number().min(0).max(10),
  progressPercent: z.number().int().min(0).max(100),
});
export type EntityProgressItem = z.infer<typeof EntityProgressItemSchema>;

export const PersonalDashboardSchema = z.object({
  alias: z.string().min(1),
  rank: z.number().int().positive().nullable(),
  totalParticipants: z.number().int().nonnegative(),
  points: z.number().int().nonnegative(),
  tier: z.string().min(1),
  nextTierLabel: z.string().nullable(),
  pointsToNextTier: z.number().int().nonnegative(),
  tierProgressPercent: z.number().int().min(0).max(100),
  sessions: z.number().int().nonnegative(),
  averageScore: z.number().min(0).max(10),
  streakDays: z.number().int().nonnegative(),
  passedLevels: z.number().int().nonnegative(),
  totalLevels: z.number().int().nonnegative(),
  competencyAverages: z.object({
    empathy: z.number().min(0).max(10),
    clarity: z.number().min(0).max(10),
    deescalation: z.number().min(0).max(10),
    resolution: z.number().min(0).max(10),
  }),
  entityProgress: z.array(EntityProgressItemSchema),
});
export type PersonalDashboard = z.infer<typeof PersonalDashboardSchema>;

export const LeaderboardResponseSchema = z.object({
  generatedAt: z.string(),
  source: z.enum(["database", "mock"]),
  entries: z.array(LeaderboardEntrySchema),
  personal: PersonalDashboardSchema,
});
export type LeaderboardResponse = z.infer<typeof LeaderboardResponseSchema>;

export interface LeaderboardEntityCatalogItem {
  readonly id: string;
  readonly name: string;
  readonly totalScenarios: number;
}

export interface LeaderboardSessionRow {
  readonly participantId: string;
  readonly alias: string;
  readonly entityId: string;
  readonly scenarioId: string;
  readonly scores: CompetencyScores;
  readonly dayBogota: string;
  readonly createdAt: string;
}

export interface LeaderboardInput {
  readonly source: "database" | "mock";
  readonly entities: readonly LeaderboardEntityCatalogItem[];
  readonly sessions: readonly LeaderboardSessionRow[];
  readonly currentParticipantIds: readonly string[];
  readonly fallbackAlias?: string | null;
  readonly computeStreakDays: (days: string[]) => number;
  readonly now?: Date;
}

/**
 * Defensa en profundidad (Ley 1581): remueve secuencias numéricas de 6+ dígitos
 * y correos electrónicos de cualquier alias antes de devolverlo en API o UI.
 */
export function sanitizeDisplayAlias(alias: string | null | undefined): string {
  const cleaned = (alias ?? "")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "")
    .replace(/\b\d[\d.\s-]{4,}\d\b/g, "")
    .replace(/\d{6,}/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length < 2) {
    return "Cuidador Público";
  }
  return cleaned.slice(0, 60);
}

/** Calcula la insignia motivadora actual y puntos faltantes al siguiente rango. */
export function resolveParticipantTier(points: number): ParticipantTierInfo {
  const safePoints = Math.max(0, Math.round(points));
  const current =
    TIER_LEVELS.find(
      (level) => level.max === null || safePoints < level.max
    ) ?? TIER_LEVELS[TIER_LEVELS.length - 1];

  if (current.max === null) {
    return {
      tier: current.label,
      nextTierLabel: null,
      pointsToNextTier: 0,
      tierProgressPercent: 100,
    };
  }

  const span = current.max - current.min;
  const pct = Math.min(100, Math.round(((safePoints - current.min) / span) * 100));

  return {
    tier: current.label,
    nextTierLabel: current.next,
    pointsToNextTier: current.max - safePoints,
    tierProgressPercent: Math.max(0, pct),
  };
}

interface ParticipantAccumulator {
  readonly participantId: string;
  alias: string;
  points: number;
  sessions: number;
  overallSum: number;
  empathySum: number;
  claritySum: number;
  deescalationSum: number;
  resolutionSum: number;
  readonly passedScenarios: Set<string>;
  readonly entityCounts: Map<string, number>;
  readonly days: Set<string>;
  readonly sessionsByEntity: Map<string, LeaderboardSessionRow[]>;
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

function accumulateSession(
  map: Map<string, ParticipantAccumulator>,
  row: LeaderboardSessionRow
) {
  let acc = map.get(row.participantId);
  if (!acc) {
    acc = {
      participantId: row.participantId,
      alias: sanitizeDisplayAlias(row.alias),
      points: 0,
      sessions: 0,
      overallSum: 0,
      empathySum: 0,
      claritySum: 0,
      deescalationSum: 0,
      resolutionSum: 0,
      passedScenarios: new Set(),
      entityCounts: new Map(),
      days: new Set(),
      sessionsByEntity: new Map(),
    };
    map.set(row.participantId, acc);
  }

  const overall = computeOverallScore(row.scores);
  acc.alias = sanitizeDisplayAlias(row.alias);
  acc.points += computeSessionPoints(overall);
  acc.sessions += 1;
  acc.overallSum += overall;
  acc.empathySum += row.scores.empathy;
  acc.claritySum += row.scores.clarity;
  acc.deescalationSum += row.scores.deescalation;
  acc.resolutionSum += row.scores.resolution;
  if (overall >= PASSING_SCORE) {
    acc.passedScenarios.add(row.scenarioId);
  }
  acc.entityCounts.set(row.entityId, (acc.entityCounts.get(row.entityId) ?? 0) + 1);
  acc.days.add(row.dayBogota);

  const entityList = acc.sessionsByEntity.get(row.entityId) ?? [];
  entityList.push(row);
  acc.sessionsByEntity.set(row.entityId, entityList);
}

function resolvePrimaryEntityName(
  entityCounts: ReadonlyMap<string, number>,
  entityNames: ReadonlyMap<string, string>
): string {
  let bestEntityId = "";
  let bestCount = -1;
  for (const [entityId, count] of entityCounts.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestEntityId = entityId;
    }
  }
  return entityNames.get(bestEntityId) ?? "Atención Distrital";
}

function buildEntityProgressList(
  entities: readonly LeaderboardEntityCatalogItem[],
  currentSessions: readonly LeaderboardSessionRow[]
): EntityProgressItem[] {
  return entities.map((entity) => {
    const group = currentSessions.filter((s) => s.entityId === entity.id);
    const passedSet = new Set<string>();
    let overallSum = 0;
    for (const s of group) {
      const score = computeOverallScore(s.scores);
      overallSum += score;
      if (score >= PASSING_SCORE) {
        passedSet.add(s.scenarioId);
      }
    }
    const passedLevels = passedSet.size;
    const totalLevels = entity.totalScenarios;
    const progressPercent =
      totalLevels > 0
        ? Math.min(100, Math.round((passedLevels / totalLevels) * 100))
        : 0;

    return {
      entityId: entity.id,
      entityName: entity.name,
      passedLevels,
      totalLevels,
      sessions: group.length,
      averageScore: group.length > 0 ? roundOne(overallSum / group.length) : 0,
      progressPercent,
    };
  });
}

function buildPersonalDashboard(params: {
  ranked: readonly ParticipantAccumulator[];
  currentIds: ReadonlySet<string>;
  sessions: readonly LeaderboardSessionRow[];
  entities: readonly LeaderboardEntityCatalogItem[];
  fallbackAlias?: string | null;
  computeStreakDays: (days: string[]) => number;
}): PersonalDashboard {
  const ownSessions = params.sessions.filter((s) =>
    params.currentIds.has(s.participantId)
  );
  const rankIndex = params.ranked.findIndex((item) =>
    params.currentIds.has(item.participantId)
  );
  const currentAcc = rankIndex >= 0 ? params.ranked[rankIndex] : null;
  const points = currentAcc?.points ?? 0;
  const tierInfo = resolveParticipantTier(points);
  const totalLevels = params.entities.reduce(
    (sum, entity) => sum + entity.totalScenarios,
    0
  );
  const entityProgress = buildEntityProgressList(params.entities, ownSessions);
  const daysDesc = currentAcc
    ? [...currentAcc.days].sort((a, b) => b.localeCompare(a))
    : [];
  const count = currentAcc?.sessions ?? 0;

  return {
    alias: sanitizeDisplayAlias(currentAcc?.alias ?? params.fallbackAlias),
    rank: rankIndex >= 0 ? rankIndex + 1 : null,
    totalParticipants: params.ranked.length,
    points,
    tier: tierInfo.tier,
    nextTierLabel: tierInfo.nextTierLabel,
    pointsToNextTier: tierInfo.pointsToNextTier,
    tierProgressPercent: tierInfo.tierProgressPercent,
    sessions: count,
    averageScore: count > 0 && currentAcc ? roundOne(currentAcc.overallSum / count) : 0,
    streakDays: params.computeStreakDays(daysDesc),
    passedLevels: currentAcc?.passedScenarios.size ?? 0,
    totalLevels,
    competencyAverages: {
      empathy: count > 0 && currentAcc ? roundOne(currentAcc.empathySum / count) : 0,
      clarity: count > 0 && currentAcc ? roundOne(currentAcc.claritySum / count) : 0,
      deescalation:
        count > 0 && currentAcc ? roundOne(currentAcc.deescalationSum / count) : 0,
      resolution:
        count > 0 && currentAcc ? roundOne(currentAcc.resolutionSum / count) : 0,
    },
    entityProgress,
  };
}

/** Construye el Cuadro de Honor y el tablero personal de progreso sin PII. */
export function buildLeaderboardResponse(
  input: LeaderboardInput
): LeaderboardResponse {
  const now = input.now ?? new Date();
  const entityNames = new Map(input.entities.map((e) => [e.id, e.name]));
  const currentIds = new Set(input.currentParticipantIds);
  const byParticipant = new Map<string, ParticipantAccumulator>();

  for (const row of input.sessions) {
    accumulateSession(byParticipant, row);
  }

  const ranked = [...byParticipant.values()].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.passedScenarios.size !== a.passedScenarios.size) {
      return b.passedScenarios.size - a.passedScenarios.size;
    }
    const avgA = a.sessions > 0 ? a.overallSum / a.sessions : 0;
    const avgB = b.sessions > 0 ? b.overallSum / b.sessions : 0;
    return avgB - avgA || b.sessions - a.sessions;
  });

  const entries: LeaderboardEntry[] = ranked
    .slice(0, LEADERBOARD_LIMIT)
    .map((acc, index) => ({
      rank: index + 1,
      alias: acc.alias,
      entityName: resolvePrimaryEntityName(acc.entityCounts, entityNames),
      tier: resolveParticipantTier(acc.points).tier,
      points: acc.points,
      sessions: acc.sessions,
      passedLevels: acc.passedScenarios.size,
      averageScore: acc.sessions > 0 ? roundOne(acc.overallSum / acc.sessions) : 0,
      isCurrentUser: currentIds.has(acc.participantId),
    }));

  return {
    generatedAt: now.toISOString(),
    source: input.source,
    entries,
    personal: buildPersonalDashboard({
      ranked,
      currentIds,
      sessions: input.sessions,
      entities: input.entities,
      fallbackAlias: input.fallbackAlias,
      computeStreakDays: input.computeStreakDays,
    }),
  };
}
