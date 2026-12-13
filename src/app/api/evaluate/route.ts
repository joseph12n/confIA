import { NextResponse } from "next/server";
import { evaluateWithGemini, generateCoachFeedback } from "@/lib/ai/evaluator";
import { isGeminiConfigured } from "@/lib/ai/gemini-client";
import { guardApi } from "@/lib/auth/require";
import { resolvePracticeContext, type PracticeContext } from "@/lib/catalog";
import {
  buildHeuristicCoach,
  evaluateHeuristically,
  recordMockSession,
} from "@/lib/mocks";
import {
  PARTICIPANT_COOKIE,
  participantCookieOptions,
  resolveParticipant,
} from "@/lib/participant";
import { insertPracticeSession } from "@/lib/repository";
import {
  EvaluateRequestSchema,
  EvaluateResponseSchema,
  type CameraSummaryInput,
  type CitizenReview,
  type CoachFeedback,
  type CompetencyScores,
  type EvaluateRequest,
  type EvaluateResponse,
  type EvaluationEngine,
  type NonVerbalAssessment,
  type TranscriptTurn,
} from "@/lib/schemas";
import {
  computeOverallScore,
  isAlertActive,
  scaleRawScore,
} from "@/lib/scoring";

export const maxDuration = 30;

const NO_STORE = { "Cache-Control": "no-store" };

type StorageSource = PracticeContext["source"];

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
  citizenReview?: CitizenReview;
}

interface SessionToSave {
  entityId: string;
  scenarioId: string;
  serverName: string;
  scores: CompetencyScores;
  defensiveToneProb: number;
  noClearRouteProb: number;
  evaluationEngine: EvaluationEngine;
  participantKey?: string | null;
}

const DEGRADED_COACH: CoachFeedback = {
  summary:
    "Evaluación cuantitativa completada. El detalle del coach no estuvo disponible en este intento.",
  comparisons: [],
  microHabit:
    "Cierra cada atención confirmando en lenguaje sencillo qué paso sigue para el ciudadano.",
  degraded: true,
};

function errorResponse(status: number, error: string, extra?: object) {
  return NextResponse.json({ error, ...extra }, { status });
}

/** Lee y valida el cuerpo. Devuelve los datos o una respuesta 400 lista para enviar. */
async function parseRequest(
  req: Request
): Promise<{ data: EvaluateRequest } | { response: NextResponse }> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return { response: errorResponse(400, "El cuerpo de la solicitud no es JSON válido.") };
  }

  const parsed = EvaluateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return {
      response: errorResponse(400, "Solicitud inválida para /api/evaluate.", {
        issues: parsed.error.flatten(),
      }),
    };
  }
  return { data: parsed.data };
}

/**
 * Evaluador cuantitativo: Gemini y, si no hay llave o falla, el heurístico local
 * (motor "mock", nunca disfrazado de Gemini). Nunca lanza ni devuelve null.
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
  return { engine: "mock", ...evaluateHeuristically(input.transcript, input.citizenReview) };
}

/** Coach de Gemini; si no responde, el heurístico (motor mock) o el mensaje degradado. */
function pickFeedback(
  coach: PromiseSettledResult<CoachFeedback | null>,
  engine: EvaluationEngine,
  transcript: TranscriptTurn[],
  entityName: string,
  citizenReview?: CitizenReview
): CoachFeedback {
  if (coach.status === "fulfilled" && coach.value) return coach.value;
  if (coach.status === "rejected") {
    console.error("[/api/evaluate] Coach cualitativo falló:", coach.reason);
  }
  return engine === "mock"
    ? buildHeuristicCoach(transcript, entityName, citizenReview)
    : DEGRADED_COACH;
}

/**
 * Fail-Soft Parallelism: evaluador y coach en paralelo; si falla el coach, nunca se
 * pierden los 4 puntajes.
 */
async function evaluateAndCoach(input: EvaluatorInput) {
  const [evalSettled, coachSettled] = await Promise.allSettled([
    runQuantitativeEvaluation(input),
    generateCoachFeedback(input),
  ]);

  let evalResult: QuantitativeResult;
  if (evalSettled.status === "fulfilled") {
    evalResult = evalSettled.value;
  } else {
    console.error("[/api/evaluate] Evaluación cuantitativa falló:", evalSettled.reason);
    evalResult = {
      engine: "mock",
      ...evaluateHeuristically(input.transcript, input.citizenReview),
    };
  }

  const feedback = pickFeedback(
    coachSettled,
    evalResult.engine,
    input.transcript,
    input.entityName,
    input.citizenReview
  );
  return { evalResult, feedback };
}

function scaleScores(raw: CompetencyScores): CompetencyScores {
  return {
    empathy: scaleRawScore(raw.empathy),
    clarity: scaleRawScore(raw.clarity),
    deescalation: scaleRawScore(raw.deescalation),
    resolution: scaleRawScore(raw.resolution),
  };
}

/**
 * Persistencia: PostgreSQL si el escenario vive allí; si falla, la evaluación no se
 * pierde (queda en memoria y la respuesta lo dice con persistedIn: "mock").
 */
async function persistSession(
  source: StorageSource,
  session: SessionToSave,
  transcript: TranscriptTurn[],
  feedback: CoachFeedback,
  userId: string | null
): Promise<{ id: string; createdAt: string; persistedIn: StorageSource }> {
  if (source === "database") {
    try {
      const saved = await insertPracticeSession({ ...session, transcript, feedback, userId });
      return { ...saved, persistedIn: "database" };
    } catch (err) {
      console.error("[/api/evaluate] No se pudo guardar la sesión en PostgreSQL:", err);
      // Un `user_id` que ya no existe (típico después de `pnpm db:reset`, que vacía
      // `users` por CASCADE) rompe la FK 23503 y la práctica se perdería en silencio.
      // Reintentamos una vez sin usuario, dejando traza de lo que pasó.
      if (userId) {
        try {
          const saved = await insertPracticeSession({
            ...session,
            transcript,
            feedback,
            userId: null,
          });
          console.error(
            "[/api/evaluate] Sesión guardada sin user_id: el usuario ya no existe en la base."
          );
          return { ...saved, persistedIn: "database" };
        } catch (retryErr) {
          console.error("[/api/evaluate] Reintento sin user_id también falló:", retryErr);
        }
      }
    }
  }
  return { ...recordMockSession(session), persistedIn: "mock" };
}

function buildNonVerbalAssessment(
  cameraSummary: CameraSummaryInput | undefined,
  transcript: TranscriptTurn[]
): NonVerbalAssessment {
  const visualCues = transcript
    .map((turn) => turn.visualCue?.trim() ?? "")
    .filter((cue) => cue.length > 0);
  const signals = Array.from(
    new Set([...(cameraSummary?.highlights ?? []), ...visualCues])
  ).slice(0, 4);

  if (!cameraSummary?.enabled) {
    return {
      cameraUsed: false,
      score: null,
      expressionLabel: "No activada",
      summary:
        "Activa la cámara en vivo en la próxima práctica para calificar también contacto visual, postura y gesticulación (sin grabación, Ley 1581).",
      signals: [],
    };
  }

  const rawScore = cameraSummary.averagePresenceRaw;
  const score = rawScore !== null ? scaleRawScore(rawScore) : null;
  const expressionLabel =
    cameraSummary.dominantExpression?.trim() || "Cámara en vivo activa";
  const summary =
    score !== null
      ? `Durante ${cameraSummary.samplesCount} lectura(s) en directo predominó una presencia "${expressionLabel.toLowerCase()}" frente al ciudadano.`
      : "La cámara estuvo encendida durante la práctica, pero no capturó suficientes cuadros claros con iluminación.";

  return {
    cameraUsed: true,
    score,
    expressionLabel,
    summary,
    signals,
  };
}

export async function POST(req: Request) {
  const guard = await guardApi();
  if (!guard.ok) return guard.response;

  const request = await parseRequest(req);
  if ("response" in request) return request.response;
  const { entityId, scenarioId, serverName, transcript, cameraSummary, citizenReview } =
    request.data;
  const participant = resolveParticipant(req);
  const userId = guard.user?.id ?? null;

  try {
    // Sin fallback silencioso: escenario inexistente o de otra entidad → 404.
    const context = await resolvePracticeContext(entityId, scenarioId);
    if (!context) {
      return errorResponse(404, "El escenario no existe o no pertenece a la entidad indicada.");
    }
    const { entity, scenario } = context;

    const { evalResult, feedback } = await evaluateAndCoach({
      entityName: entity.name,
      protocolPoints: scenario.protocolPoints,
      transcript,
      citizenReview,
    });
    const scores = scaleScores(evalResult.rawScores);

    const saved = await persistSession(
      context.source,
      {
        entityId: entity.id,
        scenarioId: scenario.id,
        serverName,
        scores,
        defensiveToneProb: evalResult.defensiveToneProb,
        noClearRouteProb: evalResult.noClearRouteProb,
        evaluationEngine: evalResult.engine,
        participantKey: participant.key,
      },
      transcript,
      feedback,
      userId
    );

    const payload: EvaluateResponse = EvaluateResponseSchema.parse({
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
      nonVerbalAssessment: buildNonVerbalAssessment(cameraSummary, transcript),
      ...(citizenReview ? { citizenReview } : {}),
      createdAt: saved.createdAt,
      persistedIn: saved.persistedIn,
    });

    const response = NextResponse.json(payload, { headers: NO_STORE });
    if (participant.isNew) {
      response.cookies.set({
        name: PARTICIPANT_COOKIE,
        value: participant.key,
        ...participantCookieOptions(),
      });
    }
    return response;
  } catch (err) {
    console.error("[/api/evaluate] Error inesperado:", err);
    return errorResponse(500, "No fue posible evaluar la sesión de práctica.");
  }
}
