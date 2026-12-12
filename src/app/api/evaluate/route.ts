import { NextResponse } from "next/server";
import {
  evaluateWithClaudeFallback,
  generateCoachFeedback,
} from "@/lib/ai/claude";
import { evaluateWithTypeSafe } from "@/lib/ai/typesafe";
import { evaluateMockSession, getMockStore } from "@/lib/mocks";
import {
  EvaluateRequestSchema,
  EvaluateResponseSchema,
  type CoachFeedback,
  type EvaluationEngine,
} from "@/lib/schemas";
import {
  computeOverallScore,
  isAlertActive,
  scaleRawScore,
} from "@/lib/scoring";

export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const body: unknown = await req.json();
    const parsed = EvaluateRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Solicitud inválida para /api/evaluate.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const store = getMockStore();
    const entity =
      store.entities.find((e) => e.id === parsed.data.entityId) ??
      store.entities[0];
    const scenario =
      store.scenarios.find((s) => s.id === parsed.data.scenarioId) ??
      store.scenarios[0];

    // Fail-Soft Parallelism: si falla el Coach cualitativo, nunca se pierden los 4 puntajes.
    const [evalSettled, coachSettled] = await Promise.allSettled([
      (async (): Promise<{
        engine: EvaluationEngine;
        rawScores: {
          empathy: number;
          clarity: number;
          deescalation: number;
          resolution: number;
        };
        defensiveToneProb: number;
        noClearRouteProb: number;
      } | null> => {
        const tsResult = await evaluateWithTypeSafe({
          entityName: entity.name,
          protocolPoints: scenario.protocolPoints,
          transcript: parsed.data.transcript,
        });
        if (tsResult) {
          return { engine: "typesafe", ...tsResult };
        }

        const claudeFallback = await evaluateWithClaudeFallback({
          entityName: entity.name,
          protocolPoints: scenario.protocolPoints,
          transcript: parsed.data.transcript,
        });
        if (claudeFallback) {
          return { engine: "claude_fallback", ...claudeFallback };
        }

        return null;
      })(),
      generateCoachFeedback({
        entityName: entity.name,
        protocolPoints: scenario.protocolPoints,
        transcript: parsed.data.transcript,
      }),
    ]);

    const evalResult =
      evalSettled.status === "fulfilled" ? evalSettled.value : null;

    if (!evalResult) {
      // Arranque Hora 0-1: respuesta determinística mock validada por Zod y registrada en store.
      const mockEval = evaluateMockSession(parsed.data);
      return NextResponse.json(EvaluateResponseSchema.parse(mockEval), {
        headers: { "Cache-Control": "no-store" },
      });
    }

    const scores = {
      empathy: scaleRawScore(evalResult.rawScores.empathy),
      clarity: scaleRawScore(evalResult.rawScores.clarity),
      deescalation: scaleRawScore(evalResult.rawScores.deescalation),
      resolution: scaleRawScore(evalResult.rawScores.resolution),
    };

    const coachFeedback: CoachFeedback =
      coachSettled.status === "fulfilled" && coachSettled.value
        ? coachSettled.value
        : {
            summary:
              "Evaluación cuantitativa completada. El detalle del coach no estuvo disponible en este intento.",
            comparisons: [],
            microHabit:
              "Cierra cada atención confirmando en lenguaje sencillo qué paso sigue para el ciudadano.",
            degraded: true,
          };

    const payload = EvaluateResponseSchema.parse({
      sessionId: crypto.randomUUID(),
      entityId: entity.id,
      entityName: entity.name,
      scenarioId: scenario.id,
      scenarioTitle: scenario.title,
      serverName: parsed.data.serverName,
      overallScore: computeOverallScore(scores),
      scores,
      flags: {
        defensiveToneProb: evalResult.defensiveToneProb,
        defensiveToneActive: isAlertActive(evalResult.defensiveToneProb),
        noClearRouteProb: evalResult.noClearRouteProb,
        noClearRouteActive: isAlertActive(evalResult.noClearRouteProb),
      },
      evaluationEngine: evalResult.engine,
      feedback: coachFeedback,
      createdAt: new Date().toISOString(),
      persistedIn: "mock",
    });

    return NextResponse.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "No fue posible evaluar la sesión de práctica." },
      { status: 500 }
    );
  }
}
