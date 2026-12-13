/**
 * Pruebas de los pilares oficiales de habilidades (issue #38).
 * Ejecutar: npx tsx --test src/lib/scoring.test.ts
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CompetencyKeySchema, type CompetencyScores } from "@/lib/schemas";
import {
  computeOverallScore,
  computePillarScores,
  PILLAR_KEYS,
  PILLARS,
} from "@/lib/scoring";

describe("PILLARS", () => {
  it("asigna cada competencia del contrato a exactamente un pilar", () => {
    const assigned = PILLAR_KEYS.flatMap((k) => [...PILLARS[k].competencies]);
    assert.deepEqual([...assigned].sort(), [...CompetencyKeySchema.options].sort());
    assert.equal(new Set(assigned).size, assigned.length, "una competencia está repetida");
  });

  it("agrupa según el #38", () => {
    assert.deepEqual(PILLARS.emotional.competencies, ["empathy", "deescalation"]);
    assert.deepEqual(PILLARS.technical.competencies, ["clarity", "resolution"]);
    assert.deepEqual(PILLARS.strategic.competencies, []);
  });
});

describe("computePillarScores", () => {
  const scores: CompetencyScores = {
    empathy: 8.0,
    deescalation: 6.5,
    clarity: 5.5,
    resolution: 9.0,
  };

  it("promedia las competencias de cada pilar con un decimal", () => {
    const pillars = computePillarScores(scores);
    assert.equal(pillars.emotional, 7.3); // (8.0 + 6.5) / 2 = 7.25 → 7.3
    assert.equal(pillars.technical, 7.3); // (5.5 + 9.0) / 2 = 7.25 → 7.3
  });

  it("deja Estratégicas en null, nunca en 0", () => {
    assert.equal(computePillarScores(scores).strategic, null);
  });

  it("con pilares del mismo tamaño, su promedio coincide con el puntaje global", () => {
    const pillars = computePillarScores({
      empathy: 7,
      deescalation: 9,
      clarity: 4,
      resolution: 6,
    });
    const overall = computeOverallScore({ empathy: 7, deescalation: 9, clarity: 4, resolution: 6 });
    assert.equal(((pillars.emotional ?? 0) + (pillars.technical ?? 0)) / 2, overall);
  });

  it("funciona en la escala 0..4 del evaluador", () => {
    const pillars = computePillarScores({ empathy: 4, deescalation: 2, clarity: 1, resolution: 0 });
    assert.equal(pillars.emotional, 3);
    assert.equal(pillars.technical, 0.5);
  });
});
