import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  LeaderboardResponseSchema,
  buildLeaderboardResponse,
  resolveParticipantTier,
  sanitizeDisplayAlias,
  type LeaderboardSessionRow,
} from "@/lib/leaderboard";

const ENTITIES = [
  { id: "e1", name: "Red CADE (SuperCADE)", totalScenarios: 10 },
  { id: "e2", name: "Alcaldías Locales", totalScenarios: 10 },
  { id: "e3", name: "Secretaría Distrital del Hábitat", totalScenarios: 10 },
];

function row(overrides: Partial<LeaderboardSessionRow>): LeaderboardSessionRow {
  return {
    participantId: "user:u1",
    alias: "Camila Rojas · Red CADE",
    entityId: "e1",
    scenarioId: "sc1",
    scores: { empathy: 9.2, clarity: 9.0, deescalation: 9.1, resolution: 9.3 },
    dayBogota: "2026-12-13",
    createdAt: "2026-12-13T10:00:00.000Z",
    ...overrides,
  };
}

describe("sanitizeDisplayAlias", () => {
  it("elimina números de documento y correos para cumplir Ley 1581", () => {
    assert.equal(sanitizeDisplayAlias("Ana 1020304050"), "Ana");
    assert.equal(sanitizeDisplayAlias("Luis 1.020.304.050"), "Luis");
    assert.equal(sanitizeDisplayAlias("test@bogota.gov.co"), "Cuidador Público");
    assert.equal(sanitizeDisplayAlias("   "), "Cuidador Público");
  });
});

describe("resolveParticipantTier", () => {
  it("asigna rangos progresivos y calcula puntos faltantes", () => {
    assert.equal(resolveParticipantTier(20).tier, "Iniciando");
    assert.equal(resolveParticipantTier(20).pointsToNextTier, 30);
    assert.equal(resolveParticipantTier(80).tier, "En Camino");
    assert.equal(resolveParticipantTier(200).tier, "Cuidador Destacado");
    assert.equal(resolveParticipantTier(400).tier, "Embajador de Confianza");
    assert.equal(resolveParticipantTier(400).pointsToNextTier, 0);
  });
});

describe("buildLeaderboardResponse", () => {
  it("ordena por puntos, niveles superados y promedio calculando progreso por entidad", () => {
    const result = buildLeaderboardResponse({
      source: "database",
      entities: ENTITIES,
      currentParticipantIds: ["user:u2"],
      computeStreakDays: (days) => days.length,
      sessions: [
        row({ participantId: "user:u1", alias: "Camila Rojas", scenarioId: "sc1" }),
        row({ participantId: "user:u1", alias: "Camila Rojas", scenarioId: "sc2" }),
        row({
          participantId: "user:u2",
          alias: "Mateo Pérez",
          entityId: "e2",
          scenarioId: "sc3",
          scores: { empathy: 8.2, clarity: 8.0, deescalation: 8.1, resolution: 8.1 },
        }),
      ],
    });

    LeaderboardResponseSchema.parse(result);
    assert.equal(result.entries.length, 2);
    assert.equal(result.entries[0].rank, 1);
    assert.equal(result.entries[0].alias, "Camila Rojas");
    assert.equal(result.entries[0].points, 70);
    assert.equal(result.entries[0].passedLevels, 2);

    assert.equal(result.entries[1].rank, 2);
    assert.equal(result.entries[1].isCurrentUser, true);
    assert.equal(result.personal.rank, 2);
    assert.equal(result.personal.passedLevels, 1);
    assert.equal(result.personal.totalLevels, 30);
    assert.equal(result.personal.entityProgress[1].passedLevels, 1);
    assert.equal(result.personal.entityProgress[1].progressPercent, 10);
  });
});
