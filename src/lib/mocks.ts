import { buildDashboardResponse } from "@/lib/dashboard";
import type {
  ChatRequest,
  ChatResponse,
  CoachFeedback,
  CompetencyScores,
  CreateScenarioRequest,
  CreateScenarioResponse,
  DashboardResponse,
  EntitiesResponse,
  Entity,
  EvaluationEngine,
  GenerateScenarioRequest,
  Scenario,
  ScenarioDraft,
  TranscriptTurn,
} from "@/lib/schemas";
import { buildSeedSessions, SEED_ENTITIES, SEED_SCENARIOS } from "@/lib/seed-data";

interface StoredSession {
  id: string;
  entityId: string;
  scenarioId: string;
  serverName: string;
  scores: CompetencyScores;
  defensiveToneProb: number;
  noClearRouteProb: number;
  evaluationEngine: EvaluationEngine;
  participantKey?: string | null;
  createdAt: string;
}

interface MockStore {
  entities: Entity[];
  scenarios: Scenario[];
  sessions: StoredSession[];
}

declare global {
  var __confiaMockStore: MockStore | undefined;
}

function createInitialStore(): MockStore {
  const now = Date.now();
  const seedSessions = buildSeedSessions().map((s) => ({
    id: s.id,
    entityId: s.entityId,
    scenarioId: s.scenarioId,
    serverName: s.serverName,
    scores: s.scores,
    defensiveToneProb: s.defensiveToneProb,
    noClearRouteProb: s.noClearRouteProb,
    evaluationEngine: s.evaluationEngine,
    participantKey: s.participantKey,
    createdAt: new Date(now - s.daysAgo * 86_400_000).toISOString(),
  }));

  return {
    entities: [...SEED_ENTITIES],
    scenarios: [...SEED_SCENARIOS],
    sessions: seedSessions,
  };
}

export function getMockStore(): MockStore {
  if (!globalThis.__confiaMockStore) {
    globalThis.__confiaMockStore = createInitialStore();
  }
  return globalThis.__confiaMockStore;
}

export function getMockEntitiesResponse(): EntitiesResponse {
  const store = getMockStore();
  return {
    entities: store.entities,
    scenarios: store.scenarios,
    source: "mock",
  };
}

export function getMockChatResponse(input: ChatRequest): ChatResponse {
  const serverTurns = input.transcript.filter((t) => t.role === "server");
  const lastServerText = serverTurns.at(-1)?.text ?? "";
  const lower = lastServerText.toLowerCase();

  const usesJargon =
    lower.includes("acto administrativo") ||
    lower.includes("subsanación") ||
    lower.includes("competencia funcional") ||
    lower.includes("no es acá");

  const showsEmpathyAndClarity =
    lower.includes("entiendo") ||
    lower.includes("con gusto") ||
    lower.includes("paso") ||
    lower.includes("claro") ||
    lower.includes("ventanilla") ||
    lower.includes("radicado");

  if (serverTurns.length >= 3) {
    return {
      reply: showsEmpathyAndClarity
        ? "Ahora sí le entendí perfecto, muchas gracias por explicarme sin vueltas. Ya me voy tranquilo con ese dato."
        : "Bueno, todavía me queda una duda con lo que me dice, pero ya tengo que irme. Ojalá esta vez sí me reciban bien el papel.",
      emotionLevel: showsEmpathyAndClarity ? "low" : "medium",
      shouldWrapUp: true,
    };
  }

  if (usesJargon) {
    return {
      reply:
        "Discúlpeme, pero con esas palabras tan enredadas quedo en las mismas. Dígame en español sencillo qué papel traigo y a dónde voy.",
      emotionLevel: "high",
      shouldWrapUp: false,
    };
  }

  if (serverTurns.length === 1) {
    return {
      reply: showsEmpathyAndClarity
        ? "Le agradezco que me escuche con calma. Entonces, exactamente, ¿qué soporte debo entregar hoy y cuánto se demora la respuesta?"
        : "Sí, pero es que llevo horas dando vueltas. ¿Usted me confirma si este trámite sí se radica acá o me va a mandar a otro piso?",
      emotionLevel: showsEmpathyAndClarity ? "medium" : "high",
      shouldWrapUp: false,
    };
  }

  return {
    reply: showsEmpathyAndClarity
      ? "Listo, eso sí suena claro. ¿Con ese radicado puedo consultar después o me confirman por algún número?"
      : "Sigo preocupado porque no quiero perder el viaje otra vez. ¿Me puede confirmar paso a paso qué sigue?",
    emotionLevel: showsEmpathyAndClarity ? "low" : "medium",
    shouldWrapUp: false,
  };
}

/**
 * Contexto de práctica desde el store en memoria. Sin fallback silencioso:
 * devuelve null si el escenario (o su entidad) no existe.
 */
export function findMockPracticeContext(
  scenarioId: string
): { entity: Entity; scenario: Scenario } | null {
  const store = getMockStore();
  const scenario = store.scenarios.find((s) => s.id === scenarioId);
  if (!scenario) return null;
  const entity = store.entities.find((e) => e.id === scenario.entityId);
  return entity ? { entity, scenario } : null;
}

function readServerSignals(transcript: TranscriptTurn[]) {
  const serverText = transcript
    .filter((t) => t.role === "server")
    .map((t) => t.text)
    .join(" ")
    .toLowerCase();

  return {
    hasWarmth:
      /buenos días|buenas tardes|con gusto|entiendo|disculpe|tranquil|ayudar/.test(
        serverText
      ),
    hasClarity:
      /paso|copia|ventanilla|documento|hoy|sencillo|radicado|primer piso/.test(
        serverText
      ),
    hasConfirmation:
      /quedó claro|le queda claro|alguna duda|confirmar|entiende/.test(serverText),
    hasDefensive:
      /no es mi culpa|no me toca|reglamento|así es el sistema|espere su turno/.test(
        serverText
      ),
  };
}

/**
 * Evaluador heurístico local (palabras clave, sin IA) para desarrollo y demos sin
 * llaves. Devuelve puntajes crudos 0..4 igual que Gemini; quien lo use
 * debe reportarlo como motor "mock".
 */
export function evaluateHeuristically(transcript: TranscriptTurn[]): {
  rawScores: CompetencyScores;
  defensiveToneProb: number;
  noClearRouteProb: number;
} {
  const { hasWarmth, hasClarity, hasConfirmation, hasDefensive } =
    readServerSignals(transcript);

  const empathy = hasWarmth ? 4 : 2;
  const clarity = hasClarity ? 3 : 2;

  let deescalation = 2;
  if (hasDefensive) deescalation = 1;
  else if (hasWarmth) deescalation = 3;

  let resolution = 1;
  if (hasConfirmation) resolution = 4;
  else if (hasClarity) resolution = 3;

  return {
    // Rúbrica 0..4 entera, igual que Gemini: `scaleRawScore` solo debe recibir
    // niveles de la rúbrica (1.0/3.3/5.5/7.8/10.0), no valores fraccionarios.
    rawScores: {
      empathy,
      clarity,
      deescalation,
      resolution,
    },
    defensiveToneProb: hasDefensive ? 0.72 : 0.12,
    noClearRouteProb: hasConfirmation ? 0.14 : 0.64,
  };
}

/** Coach heurístico que acompaña al evaluador "mock" (cita la primera frase del servidor). */
export function buildHeuristicCoach(
  transcript: TranscriptTurn[],
  entityName: string
): CoachFeedback {
  const { hasConfirmation } = readServerSignals(transcript);
  const firstServerQuote =
    transcript.find((t) => t.role === "server")?.text ??
    "Pase sus documentos para revisar.";

  return {
    summary: hasConfirmation
      ? `Atención cercana y resolutiva en ${entityName}; cerraste confirmando comprensión según el criterio P2.9.`
      : `Buena disposición en ${entityName}, pero faltó confirmar explícitamente con el ciudadano que el paso a seguir quedó claro (P2.9).`,
    comparisons: [
      {
        said: firstServerQuote.slice(0, 140),
        better:
          "Con mucho gusto le ayudo aquí mismo. Para resolver hoy necesita este documento puntual; ¿le queda claro el paso o lo repasamos juntos?",
        why: "Combina trato cálido, lenguaje cotidiano y confirmación P2.9.",
      },
    ],
    microHabit:
      "Antes de despedir al ciudadano, pregunta siempre: '¿Le quedó claro qué sigue y dónde consultar su respuesta?'",
  };
}

/** Registra una sesión evaluada en el store en memoria (modo sin PostgreSQL). */
export function recordMockSession(
  session: Omit<StoredSession, "id" | "createdAt">
): { id: string; createdAt: string } {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  getMockStore().sessions.push({ ...session, id, createdAt });
  return { id, createdAt };
}

export function generateMockScenarioDraft(
  input: GenerateScenarioRequest
): ScenarioDraft {
  const store = getMockStore();
  const entity =
    store.entities.find((e) => e.id === input.entityId) ?? store.entities[0];

  const snippet = input.rawText
    ? input.rawText.slice(0, 140).trim()
    : `Lineamiento oficial consultado para ${entity.name}`;

  return {
    title: `Orientación clara y ruta P2.9 en ${entity.name.split(" ")[0]}`,
    tramiteContext: `Escenario generado automáticamente para ${entity.name} a partir de: "${snippet}...". Un ciudadano requiere guía sin tecnicismos ni devoluciones innecesarias.`,
    citizenPersona:
      "Claudia Marcela Díaz, 54 años, trabajadora independiente, preocupada por perder el turno si le piden un requisito que no comprende.",
    initialMessage:
      "Buenos días, leí la información en la página pero no entiendo qué documento tengo que radicar primero. ¿Me puede explicar sin enredos?",
    protocolPoints: [
      "Saludar con calidez y validar la inquietud sin usar jerga institucional.",
      "Explicar en máximo 3 pasos concretos qué documento presentar y dónde radicar.",
      "Confirmar comprensión ciudadana antes de cerrar la atención (criterio P2.9).",
    ],
    sourceUrl: input.sourceUrl ?? null,
    sourceMode: "mock",
  };
}

export function createMockScenario(
  input: CreateScenarioRequest
): CreateScenarioResponse {
  const store = getMockStore();
  const scenario: Scenario = {
    id: crypto.randomUUID(),
    entityId: input.entityId,
    title: input.title,
    tramiteContext: input.tramiteContext,
    citizenPersona: input.citizenPersona,
    initialMessage: input.initialMessage,
    protocolPoints: input.protocolPoints,
    sourceUrl: input.sourceUrl ?? null,
    createdAt: new Date().toISOString(),
  };

  store.scenarios.unshift(scenario);

  return {
    scenario,
    persistedIn: "mock",
  };
}

export function getMockDashboardResponse(now = new Date()): DashboardResponse {
  const store = getMockStore();
  return buildDashboardResponse({
    source: "mock",
    entities: store.entities,
    scenarioTitles: new Map(store.scenarios.map((s) => [s.id, s.title])),
    sessions: store.sessions,
    now,
  });
}
