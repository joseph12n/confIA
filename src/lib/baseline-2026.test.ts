/**
 * Pruebas unitarias de la política de privacidad de `/impacto` (#64).
 * Ejecutar: npx tsx --test src/lib/baseline-2026.test.ts
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getImpactPrivacyPolicy,
  MIN_PARTICIPANTS_FOR_DISTRIBUTION,
  MIN_SESSIONS_FOR_ENTITY_ROW,
  showEntityComparisonMetrics,
} from "@/lib/baseline-2026";
import { buildDashboardResponse } from "@/lib/dashboard";
import { buildSeedSessions, SEED_ENTITIES, SEED_SCENARIOS } from "@/lib/seed-data";

describe("getImpactPrivacyPolicy (#64)", () => {
  it("oculta agregados, detalles del banner y aviso demo con 1 o < 5 participantes", () => {
    for (const count of [0, 1, 2, 4, -1, Number.NaN]) {
      const policy = getImpactPrivacyPolicy(count);
      assert.deepEqual(policy, {
        showAggregates: false,
        showLatestPracticeDetails: false,
        showDemoSessionsNotice: false,
      });
    }
  });

  it("habilita agregados, banner completo y aviso demo desde 5 participantes", () => {
    for (const count of [MIN_PARTICIPANTS_FOR_DISTRIBUTION, 5, 17]) {
      const policy = getImpactPrivacyPolicy(count);
      assert.deepEqual(policy, {
        showAggregates: true,
        showLatestPracticeDetails: true,
        showDemoSessionsNotice: true,
      });
    }
  });
});

describe("showEntityComparisonMetrics (#64)", () => {
  it("oculta toda la fila (incluida Sesiones) con 1 participante o < 5 sesiones", () => {
    assert.equal(showEntityComparisonMetrics(1, 1), false);
    assert.equal(showEntityComparisonMetrics(6, 1), false);
    assert.equal(showEntityComparisonMetrics(4, 5), false);
    assert.equal(showEntityComparisonMetrics(Number.NaN, 5), false);
  });

  it("muestra la fila de entidad cuando hay >= 5 participantes y >= 5 sesiones", () => {
    assert.equal(
      showEntityComparisonMetrics(MIN_SESSIONS_FOR_ENTITY_ROW, MIN_PARTICIPANTS_FOR_DISTRIBUTION),
      true
    );
    assert.equal(showEntityComparisonMetrics(9, 10), true);
  });

  it("mantiene visibles las métricas del seed completo (17 participantes, >= 5 sesiones por entidad)", () => {
    const now = new Date();
    const sessions = buildSeedSessions().map((s) => ({
      id: s.id,
      entityId: s.entityId,
      scenarioId: s.scenarioId,
      serverName: s.serverName,
      scores: s.scores,
      defensiveToneProb: s.defensiveToneProb,
      noClearRouteProb: s.noClearRouteProb,
      evaluationEngine: s.evaluationEngine,
      participantKey: s.participantKey,
      createdAt: new Date(now.getTime() - s.daysAgo * 86_400_000).toISOString(),
    }));

    const dashboard = buildDashboardResponse({
      source: "mock",
      entities: SEED_ENTITIES,
      scenarioTitles: new Map(SEED_SCENARIOS.map((s) => [s.id, s.title])),
      sessions,
      now,
    });

    const policy = getImpactPrivacyPolicy(dashboard.kpis.participants);
    assert.equal(policy.showAggregates, true);
    assert.equal(policy.showLatestPracticeDetails, true);
    assert.equal(policy.showDemoSessionsNotice, true);
    for (const row of dashboard.entityComparison) {
      assert.equal(
        showEntityComparisonMetrics(row.sessions, dashboard.kpis.participants),
        true
      );
    }
  });
});
