/**
 * Pruebas de los pilares oficiales de habilidades (issue #38).
 * Ejecutar: npx tsx --test src/lib/scoring.test.ts
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CompetencyKeySchema, type CompetencyScores } from "@/lib/schemas";
import {
  ALERT_THRESHOLD,
  computeOverallScore,
  computePillarScores,
  isAlertActive,
  PILLAR_KEYS,
  PILLARS,
  scaleRawScore,
} from "@/lib/scoring";

describe("scaleRawScore y isAlertActive (#79)", () => {
  it("mapea exactamente los 5 niveles 0..4 de la rúbrica a 1.0..10.0", () => {
    assert.equal(scaleRawScore(0), 1.0);
    assert.equal(scaleRawScore(1), 3.3);
    assert.equal(scaleRawScore(2), 5.5);
    assert.equal(scaleRawScore(3), 7.8);
    assert.equal(scaleRawScore(4), 10.0);
  });

  it("clampea puntajes fuera de rango (negativos y > 4) al intervalo 1.0..10.0", () => {
    assert.equal(scaleRawScore(-1), 1.0);
    assert.equal(scaleRawScore(-100), 1.0);
    assert.equal(scaleRawScore(5), 10.0);
    assert.equal(scaleRawScore(11), 10.0);
  });

  it("documenta comportamiento actual de scaleRawScore(NaN) (Hallazgo H1 en #79)", () => {
    // Hallazgo H1 (#79): Math.min(4, Math.max(0, NaN)) devuelve NaN en vez de 1.0.
    // Se fija como comportamiento actual para no tocar src/lib antes de reportarlo en #79.
    assert.equal(Number.isNaN(scaleRawScore(Number.NaN)), true);
  });

  it("activa alertas únicamente a partir de ALERT_THRESHOLD (0.6)", () => {
    assert.equal(ALERT_THRESHOLD, 0.6);
    assert.equal(isAlertActive(0), false);
    assert.equal(isAlertActive(0.59), false);
    assert.equal(isAlertActive(0.599), false);
    assert.equal(isAlertActive(0.6), true);
    assert.equal(isAlertActive(0.61), true);
    assert.equal(isAlertActive(1.0), true);
  });
});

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
