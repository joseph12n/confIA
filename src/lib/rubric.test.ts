/**
 * Pruebas de la rúbrica del evaluador (issue #9).
 * Ejecutar: npx tsx --test src/lib/rubric.test.ts
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toRubricLevels } from "@/lib/ai/evaluator";
import { buildEvaluatorPrompt } from "@/lib/prompts";
import { formatRubricForPrompt, RUBRIC } from "@/lib/rubric";
import { CompetencyKeySchema } from "@/lib/schemas";

describe("RUBRIC", () => {
  it("define las 4 competencias del contrato, ni más ni menos", () => {
    assert.deepEqual(Object.keys(RUBRIC).sort(), [...CompetencyKeySchema.options].sort());
  });

  it("cada competencia tiene 5 niveles distintos, con texto y fuente", () => {
    for (const [key, rubric] of Object.entries(RUBRIC)) {
      assert.equal(rubric.levels.length, 5, key);
      assert.equal(new Set(rubric.levels).size, 5, `${key}: niveles repetidos`);
      for (const level of rubric.levels) assert.ok(level.trim().length > 20, key);
      assert.match(rubric.sources, /Manual v3|FT-177/, key);
    }
  });

  it("el nivel 4 de resolución exige verificar la comprensión (P2.9)", () => {
    assert.match(RUBRIC.resolution.levels[4], /P2\.9/);
    assert.match(RUBRIC.resolution.levels[2], /no confirma/);
  });
});

describe("prompt del evaluador", () => {
  const prompt = buildEvaluatorPrompt({
    entityName: "Red CADE",
    protocolPoints: ["Confirmar comprensión (P2.9)."],
    transcript: [{ role: "server", text: "Buenos días." }],
  });

  it("incluye los 5 niveles de las 4 competencias", () => {
    for (const rubric of Object.values(RUBRIC)) {
      for (const level of rubric.levels) assert.ok(prompt.includes(level));
    }
    assert.ok(prompt.includes(formatRubricForPrompt()));
  });

  it("pide enteros y una regla para elegir entre dos niveles", () => {
    assert.match(prompt, /Usa solo enteros/);
    assert.match(prompt, /Si dudas entre dos niveles/);
  });
});

describe("toRubricLevels", () => {
  const base = { defensiveToneProb: 0.2, noClearRouteProb: 0.7 };

  it("redondea decimales al nivel más cercano y respeta 0..4", () => {
    const result = toRubricLevels({
      ...base,
      rawScores: { empathy: 2.5, clarity: 3.4, deescalation: 0.2, resolution: 4 },
    });
    assert.deepEqual(result.rawScores, { empathy: 3, clarity: 3, deescalation: 0, resolution: 4 });
  });

  it("no toca las probabilidades de alerta", () => {
    const result = toRubricLevels({
      ...base,
      rawScores: { empathy: 1, clarity: 1, deescalation: 1, resolution: 1 },
    });
    assert.equal(result.defensiveToneProb, 0.2);
    assert.equal(result.noClearRouteProb, 0.7);
  });
});
