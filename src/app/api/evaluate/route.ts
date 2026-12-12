import { NextResponse } from "next/server";
import { evaluateWithGemini, generateCoachFeedback } from "@/lib/ai/evaluator";
import { isGeminiConfigured } from "@/lib/ai/gemini-client";
import { isDatabaseConfigured } from "@/lib/db";
import {
  buildHeuristicCoach,
  evaluateHeuristically,
  findMockPracticeContext,
  recordMockSession,
} from "@/lib/mocks";
import {
  findPracticeContextInDatabase,
  insertPracticeSession,
} from "@/lib/repository";
import {
  EvaluateRequestSchema,
  EvaluateResponseSchema,
  type CoachFeedback,
  type CompetencyScores,
  type Entity,
  type EvaluationEngine,
  type Scenario,
  type TranscriptTurn,
} from "@/lib/schemas";
import {
  computeOverallScore,
  isAlertActive,
  scaleRawScore,
} from "@/lib/scoring";

export const maxDuration = 30;

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Cookie anónima de participante (issue #34): un UUID opaco que agrupa las
 * prácticas del mismo navegador para medir hábito. Sin firma ni privilegios:
 * conocerlo no da acceso a nada; solo permite que las métricas cuenten retorno.
 */
const PARTICIPANT_COOKIE = "confia_pid";

function readParticipantKey(req: Request): string | null {
  const header = req.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === PARTICIPANT_COOKIE) {
      const value = rest.join("=").trim();
      return value.length > 0 ? value : null;
    }
  }
  return null;
}

type StorageSource = "database" | "mock";

interface PracticeContext {
  entity: Entity;
  scenario: Scenario;
  source: StorageSource;
}

interface QuantitativeResult {
  engine: EvaluationEngine;
  rawScores: CompetencyScores;
  defensiveToneProb: number;
  noClearRouteProb: number;
}

interface EvaluatorInput {
  entityName: string;
  protocolPoints: string[];
  transcript: TranscriptTurn[];
}

const DEGRADED_COACH: CoachFeedback = {
  summary:
    "Evaluación cuantitativa completada. El detalle del coach no estuvo disponible en este intento.",
  comparisons: [],
  microHabit:
    "Cierra cada atención confirmando en lenguaje sencillo qué paso sigue para el ciudadano.",
  degraded: true,
};

/**
 * Busca el escenario primero en PostgreSQL y luego en el store en memoria
 * (escenarios creados en `/entidades` mientras esa ruta no persista en la BD).
 * Sin fallback silencioso: si no existe en ninguno, devuelve null → 404.
 */
async function resolvePracticeContext(scenarioId: string): Promise<PracticeContext | null> {
  if (isDatabaseConfigured()) {
    try {
      const fromDb = await findPracticeContextInDatabase(scenarioId);
      if (fromDb) return { ...fromDb, source: "database" };
    } catch (err) {
      console.error("[/api/evaluate] Error consultando el escenario en PostgreSQL:", err);
    }
  }

  const fromMock = findMockPracticeContext(scenarioId);
  return fromMock ? { ...fromMock, source: "mock" } : null;
}

/**
 * Evaluador cuantitativo: Gemini y, si no hay llave o falla, el heurístico local
 * (motor "mock", nunca disfrazado de Gemini). Nunca devuelve null.
 */
async function runQuantitativeEvaluation(input: EvaluatorInput): Promise<QuantitativeResult> {
  try {
    const gemini = await evaluateWithGemini(input);
    if (gemini) return { engine: "gemini", ...gemini };
    if (isGeminiConfigured()) {
      console.error("[/api/evaluate] Gemini no devolvió una evaluación válida; se usa el evaluador local.");
    }
  } catch (err) {
    console.error("[/api/evaluate] Gemini falló; se usa el evaluador local:", err);
  }

  return { engine: "mock", ...evaluateHeuristically(input.transcript) };
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "El cuerpo de la solicitud no es JSON válido." },
      { status: 400 }
    );
  }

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

  const { entityId, scenarioId, serverName, transcript } = parsed.data;
  const existingParticipantKey = readParticipantKey(req);
  const participantKey = existingParticipantKey ?? crypto.randomUUID();

  try {
    const context = await resolvePracticeContext(scenarioId);
    if (!context) {
      return NextResponse.json(
        { error: "El escenario indicado no existe." },
        { status: 404 }
      );
    }
    if (context.entity.id !== entityId) {
      return NextResponse.json(
        { error: "El escenario no pertenece a la entidad indicada." },
        { status: 404 }
      );
    }

    const { entity, scenario } = context;
    const evaluatorInput: EvaluatorInput = {
      entityName: entity.name,
      protocolPoints: scenario.protocolPoints,
      transcript,
    };

    // Fail-Soft Parallelism: si falla el Coach cualitativo, nunca se pierden los 4 puntajes.
    const [evalSettled, coachSettled] = await Promise.allSettled([
      runQuantitativeEvaluation(evaluatorInput),
      generateCoachFeedback(evaluatorInput),
    ]);

    let evalResult: QuantitativeResult;
    if (evalSettled.status === "fulfilled") {
      evalResult = evalSettled.value;
    } else {
      console.error("[/api/evaluate] Evaluación cuantitativa falló:", evalSettled.reason);
      evalResult = { engine: "mock", ...evaluateHeuristically(transcript) };
    }

    if (coachSettled.status === "rejected") {
      console.error("[/api/evaluate] Coach cualitativo falló:", coachSettled.reason);
    }
    const coachFromAi =
      coachSettled.status === "fulfilled" ? coachSettled.value : null;
    const feedback: CoachFeedback =
      coachFromAi ??
      (evalResult.engine === "mock"
        ? buildHeuristicCoach(transcript, entity.name)
        : DEGRADED_COACH);

    const scores: CompetencyScores = {
      empathy: scaleRawScore(evalResult.rawScores.empathy),
      clarity: scaleRawScore(evalResult.rawScores.clarity),
      deescalation: scaleRawScore(evalResult.rawScores.deescalation),
      resolution: scaleRawScore(evalResult.rawScores.resolution),
    };

    const sessionData = {
      entityId: entity.id,
      scenarioId: scenario.id,
      serverName,
      scores,
      defensiveToneProb: evalResult.defensiveToneProb,
      noClearRouteProb: evalResult.noClearRouteProb,
      evaluationEngine: evalResult.engine,
      participantKey,
    };

    // Persistencia: PostgreSQL si el escenario vive allí; si falla, no se pierde la
    // evaluación (queda en memoria y la respuesta lo dice con persistedIn: "mock").
    let saved: { id: string; createdAt: string };
    let persistedIn: StorageSource = "mock";
    if (context.source === "database") {
      try {
        saved = await insertPracticeSession({ ...sessionData, transcript, feedback });
        persistedIn = "database";
      } catch (err) {
        console.error("[/api/evaluate] No se pudo guardar la sesión en PostgreSQL:", err);
        saved = recordMockSession(sessionData);
      }
    } else {
      saved = recordMockSession(sessionData);
    }

    const payload = EvaluateResponseSchema.parse({
      sessionId: saved.id,
      entityId: entity.id,
      entityName: entity.name,
      scenarioId: scenario.id,
      scenarioTitle: scenario.title,
      serverName,
      overallScore: computeOverallScore(scores),
      scores,
      flags: {
        defensiveToneProb: evalResult.defensiveToneProb,
        defensiveToneActive: isAlertActive(evalResult.defensiveToneProb),
        noClearRouteProb: evalResult.noClearRouteProb,
        noClearRouteActive: isAlertActive(evalResult.noClearRouteProb),
      },
      evaluationEngine: evalResult.engine,
      feedback,
      createdAt: saved.createdAt,
      persistedIn,
    });

    const response = NextResponse.json(payload, { headers: NO_STORE });
    if (!existingParticipantKey) {
      response.cookies.set({
        name: PARTICIPANT_COOKIE,
        value: participantKey,
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }
    return response;
  } catch (err) {
    console.error("[/api/evaluate] Error inesperado:", err);
    return NextResponse.json(
      { error: "No fue posible evaluar la sesión de práctica." },
      { status: 500 }
    );
  }
}
