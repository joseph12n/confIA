/**
 * Calibración del evaluador (Issue #9).
 *
 * Corre el set de referencia (`src/lib/calibration-set.ts`) por el evaluador y mide si
 * discrimina entre atención mala, regular y excelente.
 *
 * Uso:
 *   npx tsx scripts/calibrar-evaluador.ts                 # Gemini (requiere GEMINI_API_KEY en .env)
 *   npx tsx scripts/calibrar-evaluador.ts --heuristico    # evaluador local, para probar el script
 *   npx tsx scripts/calibrar-evaluador.ts --json salida.json
 *
 * Criterios de aprobación (ajustables abajo):
 *   - ≥ 85 % de las competencias dentro de ±1 del puntaje esperado.
 *   - Orden de niveles: promedio excelente > regular > malo, y el peor excelente
 *     por encima del mejor malo.
 *   - ≥ 80 % de las alertas (umbral 0.6) coinciden con lo esperado.
 */
import "dotenv/config";
import fs from "node:fs";
import { evaluateWithGemini } from "../src/lib/ai/evaluator";
import { isGeminiConfigured } from "../src/lib/ai/gemini-client";
import { CALIBRATION_SET, type CalibrationTier } from "../src/lib/calibration-set";
import { evaluateMockSession } from "../src/lib/mocks";
import { SEED_ENTITIES, SEED_SCENARIOS } from "../src/lib/seed-data";
import type { CompetencyKey } from "../src/lib/schemas";
import { isAlertActive, scaleRawScore } from "../src/lib/scoring";

const MIN_WITHIN_ONE = 0.85;
const MIN_ALERT_AGREEMENT = 0.8;
const KEYS: CompetencyKey[] = ["empathy", "clarity", "deescalation", "resolution"];
const TIERS: CalibrationTier[] = ["malo", "regular", "excelente"];

interface RawResult {
  rawScores: Record<CompetencyKey, number>;
  defensiveToneProb: number;
  noClearRouteProb: number;
}

const args = process.argv.slice(2);
const useHeuristic = args.includes("--heuristico");
const jsonIdx = args.indexOf("--json");
const jsonPath = jsonIdx >= 0 ? args[jsonIdx + 1] : null;

/** El evaluador local devuelve puntajes ya escalados; se invierte a la escala 0..4. */
function unscale(score: number): number {
  return ((score - 1) / 9) * 4;
}

async function evaluate(caseIdx: number): Promise<RawResult | null> {
  const c = CALIBRATION_SET[caseIdx];
  const scenario = SEED_SCENARIOS[c.scenarioIdx];
  const entity = SEED_ENTITIES.find((e) => e.id === scenario.entityId)!;

  if (useHeuristic) {
    const r = evaluateMockSession({
      entityId: entity.id,
      scenarioId: scenario.id,
      serverName: `Calibración ${c.id}`,
      transcript: c.transcript,
    });
    return {
      rawScores: {
        empathy: unscale(r.scores.empathy),
        clarity: unscale(r.scores.clarity),
        deescalation: unscale(r.scores.deescalation),
        resolution: unscale(r.scores.resolution),
      },
      defensiveToneProb: r.flags.defensiveToneProb,
      noClearRouteProb: r.flags.noClearRouteProb,
    };
  }

  return evaluateWithGemini({
    entityName: entity.name,
    protocolPoints: scenario.protocolPoints,
    transcript: c.transcript,
  });
}

function mean(nums: number[]): number {
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
}

async function main() {
  if (!useHeuristic && !isGeminiConfigured()) {
    console.error(
      "GEMINI_API_KEY no está configurada. Agrégala a .env o usa --heuristico para probar el script."
    );
    process.exit(2);
  }

  const engine = useHeuristic ? "heurístico local" : `Gemini (${process.env.GEMINI_MODEL || "gemini-2.5-flash"})`;
  console.log(`Calibrando evaluador: ${engine} · ${CALIBRATION_SET.length} casos\n`);

  const rows = [];
  for (let i = 0; i < CALIBRATION_SET.length; i++) {
    const c = CALIBRATION_SET[i];
    const r = await evaluate(i);
    if (!r) {
      console.log(`  ${c.id}  SIN RESPUESTA del evaluador`);
      rows.push({ case: c, result: null });
      continue;
    }
    const overall = mean(KEYS.map((k) => scaleRawScore(r.rawScores[k])));
    const diffs = KEYS.map((k) => r.rawScores[k] - c.expected[k]);
    const alerts = {
      defensiveTone: isAlertActive(r.defensiveToneProb),
      noClearRoute: isAlertActive(r.noClearRouteProb),
    };
    rows.push({ case: c, result: r, overall, diffs, alerts });

    const fmt = KEYS.map((k) => `${r.rawScores[k].toFixed(1)}/${c.expected[k]}`).join("  ");
    const alertOk =
      alerts.defensiveTone === c.expectedAlerts.defensiveTone &&
      alerts.noClearRoute === c.expectedAlerts.noClearRoute;
    console.log(
      `  ${c.id.padEnd(3)} ${c.tier.padEnd(9)} global ${overall.toFixed(1).padStart(4)}  ` +
        `[emp cla des res obtenido/esperado] ${fmt}  alertas ${alertOk ? "ok" : "DIFIEREN"}`
    );
  }

  const answered = rows.filter((r) => r.result);
  if (answered.length === 0) {
    console.error("\nEl evaluador no respondió ningún caso.");
    process.exit(1);
  }

  const allDiffs = answered.flatMap((r) => r.diffs!);
  const withinOne = allDiffs.filter((d) => Math.abs(d) <= 1).length / allDiffs.length;
  const exact = allDiffs.filter((d) => Math.abs(d) < 0.5).length / allDiffs.length;
  const bias = mean(allDiffs);

  const alertChecks = answered.flatMap((r) => [
    r.alerts!.defensiveTone === r.case.expectedAlerts.defensiveTone,
    r.alerts!.noClearRoute === r.case.expectedAlerts.noClearRoute,
  ]);
  const alertAgreement = alertChecks.filter(Boolean).length / alertChecks.length;

  const byTier = Object.fromEntries(
    TIERS.map((t) => {
      const o = answered.filter((r) => r.case.tier === t).map((r) => r.overall!);
      return [t, { mean: mean(o), min: Math.min(...o), max: Math.max(...o) }];
    })
  ) as Record<CalibrationTier, { mean: number; min: number; max: number }>;
  const ordered =
    byTier.excelente.mean > byTier.regular.mean &&
    byTier.regular.mean > byTier.malo.mean &&
    byTier.excelente.min > byTier.malo.max;

  const perCompetency = Object.fromEntries(
    KEYS.map((k, idx) => [k, mean(answered.map((r) => Math.abs(r.diffs![idx])))])
  );

  console.log("\nResumen");
  console.log(`  Respondidos:                  ${answered.length}/${rows.length}`);
  console.log(`  Competencias dentro de ±1:    ${(withinOne * 100).toFixed(0)} % (mínimo ${MIN_WITHIN_ONE * 100} %)`);
  console.log(`  Competencias exactas:         ${(exact * 100).toFixed(0)} %`);
  console.log(`  Sesgo medio (obtenido−esperado): ${bias >= 0 ? "+" : ""}${bias.toFixed(2)}  (positivo = indulgente)`);
  console.log(`  Error medio por competencia:  ${KEYS.map((k) => `${k} ${perCompetency[k].toFixed(2)}`).join(" · ")}`);
  console.log(`  Alertas que coinciden:        ${(alertAgreement * 100).toFixed(0)} % (mínimo ${MIN_ALERT_AGREEMENT * 100} %)`);
  console.log(
    `  Puntaje global por nivel:     ` +
      TIERS.map((t) => `${t} ${byTier[t].mean.toFixed(1)} [${byTier[t].min.toFixed(1)}–${byTier[t].max.toFixed(1)}]`).join(" · ")
  );
  console.log(`  Orden malo < regular < excelente: ${ordered ? "sí" : "NO"}`);

  const passed =
    answered.length === rows.length &&
    withinOne >= MIN_WITHIN_ONE &&
    alertAgreement >= MIN_ALERT_AGREEMENT &&
    ordered;
  console.log(`\nResultado: ${passed ? "APROBADO" : "NO APROBADO"}`);

  if (jsonPath) {
    fs.writeFileSync(
      jsonPath,
      JSON.stringify(
        {
          engine,
          generatedAt: new Date().toISOString(),
          summary: { answered: answered.length, total: rows.length, withinOne, exact, bias, alertAgreement, byTier, ordered, perCompetency, passed },
          cases: rows.map((r) => ({
            id: r.case.id,
            tier: r.case.tier,
            expected: r.case.expected,
            expectedAlerts: r.case.expectedAlerts,
            obtained: r.result,
            overall: r.overall ?? null,
          })),
        },
        null,
        2
      ),
      "utf8"
    );
    console.log(`Reporte guardado en ${jsonPath}`);
  }

  process.exit(passed ? 0 : 1);
}

main().catch((err) => {
  console.error("Error ejecutando la calibración:", err);
  process.exit(1);
});
