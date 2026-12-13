import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildEntityRoadmap,
  computeSessionPoints,
  findNextScenarioInRoadmap,
  mergeScenarioProgressEntry,
  POINTS_ATTEMPT,
  POINTS_EXCELLENCE,
  POINTS_PASSING,
} from "@/lib/roadmap";
import type { Scenario, ScenarioProgressEntry } from "@/lib/schemas";
import { PASSING_SCORE } from "@/lib/scoring";
import { SEED_ENTITIES, SEED_SCENARIOS } from "@/lib/seed-data";

const RED_CADE_ID = SEED_ENTITIES[0].id;
const RED_CADE_SCENARIOS = SEED_SCENARIOS.filter((s) => s.entityId === RED_CADE_ID);

describe("catalogo de escenarios y umbral 8.0/10 (#110)", () => {
  it("mantiene los 7 primeros escenarios en sus índices y suma 12 escenarios (4 por entidad)", () => {
    assert.equal(SEED_SCENARIOS.length, 12);
    for (const entity of SEED_ENTITIES) {
      const count = SEED_SCENARIOS.filter((s) => s.entityId === entity.id).length;
      assert.equal(count, 4, `La entidad ${entity.name} debe tener 4 niveles`);
    }
  });

  it("calcula puntos por intento formativo, pase >= 8.0 y excelencia >= 9.0", () => {
    assert.equal(PASSING_SCORE, 8.0);
    assert.equal(computeSessionPoints(7.8), POINTS_ATTEMPT);
    assert.equal(computeSessionPoints(8.0), POINTS_PASSING);
    assert.equal(computeSessionPoints(9.0), POINTS_EXCELLENCE);
    assert.equal(computeSessionPoints(10.0), POINTS_EXCELLENCE);
  });
});

describe("buildEntityRoadmap", () => {
  it("habilita solo el Nivel 1 inicialmente y bloquea Niveles 2..4", () => {
    const roadmap = buildEntityRoadmap(RED_CADE_SCENARIOS, new Map());
    assert.equal(roadmap.levels.length, 4);
    assert.equal(roadmap.levels[0].status, "active");
    assert.equal(roadmap.levels[0].levelNumber, 1);
    assert.equal(roadmap.levels[1].status, "locked");
    assert.equal(roadmap.levels[2].status, "locked");
    assert.equal(roadmap.levels[3].status, "locked");
    assert.equal(roadmap.activeScenarioId, roadmap.levels[0].scenario.id);
    assert.equal(roadmap.completedCount, 0);
    assert.equal(roadmap.allCompleted, false);
  });

  it("mantiene el Nivel 1 activo y calcula puntaje faltante cuando obtiene 7.8 (< 8.0)", () => {
    const firstId = RED_CADE_SCENARIOS[0].id;
    const entries = new Map<string, ScenarioProgressEntry>([
      [
        firstId,
        {
          scenarioId: firstId,
          bestScore: 7.8,
          lastScore: 7.8,
          attempts: 1,
          passed: false,
        },
      ],
    ]);

    const roadmap = buildEntityRoadmap(RED_CADE_SCENARIOS, entries);
    assert.equal(roadmap.levels[0].status, "active");
    assert.equal(roadmap.levels[0].remainingToPass, 0.2);
    assert.equal(roadmap.levels[1].status, "locked");
    assert.equal(roadmap.completedCount, 0);
  });

  it("cierra el Nivel 1 al alcanzar 8.0 y desbloquea el Nivel 2", () => {
    const firstId = RED_CADE_SCENARIOS[0].id;
    const entries = new Map<string, ScenarioProgressEntry>([
      [
        firstId,
        {
          scenarioId: firstId,
          bestScore: 8.0,
          lastScore: 8.0,
          attempts: 1,
          passed: true,
        },
      ],
    ]);

    const roadmap = buildEntityRoadmap(RED_CADE_SCENARIOS, entries);
    assert.equal(roadmap.levels[0].status, "completed");
    assert.equal(roadmap.levels[0].remainingToPass, 0);
    assert.equal(roadmap.levels[1].status, "active");
    assert.equal(roadmap.levels[2].status, "locked");
    assert.equal(roadmap.activeScenarioId, roadmap.levels[1].scenario.id);
    assert.equal(roadmap.completedCount, 1);

    const next = findNextScenarioInRoadmap(roadmap, firstId);
    assert.equal(next?.id, roadmap.levels[1].scenario.id);
  });

  it("ubica escenarios creados en /entidades al final del roadmap", () => {
    const customScenario: Scenario = {
      id: "99999999-9999-4999-8999-999999999999",
      entityId: RED_CADE_ID,
      title: "Protocolo nuevo publicado por líder",
      tramiteContext: "Contexto oficial publicado desde /entidades para atención.",
      citizenPersona: "Ciudadana demo consultando trámite nuevo",
      initialMessage: "Buenos días, ¿cómo radico este trámite nuevo?",
      protocolPoints: ["Saludar", "Explicar claro", "Confirmar P2.9"],
      createdAt: "2026-12-13T05:00:00.000Z",
    };

    const roadmap = buildEntityRoadmap(
      [customScenario, ...RED_CADE_SCENARIOS],
      new Map()
    );
    assert.equal(roadmap.levels.length, 5);
    assert.equal(roadmap.levels[4].scenario.id, customScenario.id);
    assert.equal(roadmap.levels[4].stageLabel, "Protocolo entidad");
  });

  it("mergeScenarioProgressEntry actualiza intentos, mejor nota y marca cierre", () => {
    const id = RED_CADE_SCENARIOS[0].id;
    const afterFirst = mergeScenarioProgressEntry([], id, 7.2);
    assert.equal(afterFirst[0].passed, false);
    assert.equal(afterFirst[0].attempts, 1);

    const afterSecond = mergeScenarioProgressEntry(afterFirst, id, 8.3);
    assert.equal(afterSecond[0].passed, true);
    assert.equal(afterSecond[0].bestScore, 8.3);
    assert.equal(afterSecond[0].attempts, 2);
  });
});
