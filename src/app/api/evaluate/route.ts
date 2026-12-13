import { NextResponse } from "next/server";
import { evaluateWithGemini, generateCoachFeedback } from "@/lib/ai/evaluator";
import { isGeminiConfigured } from "@/lib/ai/gemini-client";
import { readSessionClaims } from "@/lib/auth/session";
import { resolvePracticeContext, type PracticeContext } from "@/lib/catalog";
import {
  buildHeuristicCoach,
  evaluateHeuristically,
  recordMockSession,
} from "@/lib/mocks";
import { insertPracticeSession } from "@/lib/repository";
import {
  EvaluateRequestSchema,
  EvaluateResponseSchema,
  type CoachFeedback,
  type CompetencyScores,
  type EvaluateRequest,
  type EvaluateResponse,
  type EvaluationEngine,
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
 * Cookie anónima de participante (issue #34): UUID opaco que agrupa las
 * prácticas del mismo navegador para medir hábito. Sin firma ni privilegios.
 */
const PARTICIPANT_COOKIE = "confia_pid";

const PARTICIPANT_KEY_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readParticipantKey(req: Request): string | null {
  const header = req.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === PARTICIPANT_COOKIE) {
      const value = rest.join("=").trim();
      // Solo aceptamos un UUID propio: una cookie manipulada o un valor de
      // otra forma (p. ej. `seed:c01`) ensuciaría el KPI de participantes.
      return PARTICIPANT_KEY_RE.test(value) ? value : null;
    }
  }
  return null;
}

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
  return { engine: "mock", ...evaluateHeuristically(input.transcript) };
}

/** Coach de Gemini; si no responde, el heurístico (motor mock) o el mensaje degradado. */
function pickFeedback(
  coach: PromiseSettledResult<CoachFeedback | null>,
  engine: EvaluationEngine,
  transcript: TranscriptTurn[],
  entityName: string
): CoachFeedback {
  if (coach.status === "fulfilled" && coach.value) return coach.value;
  if (coach.status === "rejected") {
    console.error("[/api/evaluate] Coach cualitativo falló:", coach.reason);
  }
  return engine === "mock" ? buildHeuristicCoach(transcript, entityName) : DEGRADED_COACH;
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
    evalResult = { engine: "mock", ...evaluateHeuristically(input.transcript) };
  }

  const feedback = pickFeedback(coachSettled, evalResult.engine, input.transcript, input.entityName);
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
    }
  }
  return { ...recordMockSession(session), persistedIn: "mock" };
}

export async function POST(req: Request) {
  const request = await parseRequest(req);
  if ("response" in request) return request.response;
  const { entityId, scenarioId, serverName, transcript } = request.data;
  const existingParticipantKey = readParticipantKey(req);
  const participantKey = existingParticipantKey ?? crypto.randomUUID();
  let userId: string | null = null;
  try {
    userId = (await readSessionClaims())?.userId ?? null;
  } catch {
    userId = null;
  }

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
        participantKey,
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
      createdAt: saved.createdAt,
      persistedIn: saved.persistedIn,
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
    return errorResponse(500, "No fue posible evaluar la sesión de práctica.");
  }
}
