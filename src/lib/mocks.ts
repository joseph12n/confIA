import { buildDashboardResponse } from "@/lib/dashboard";
import { getNonVerbalActionMeta } from "@/lib/non-verbal";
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
  const lastServerTurn = serverTurns.at(-1);
  const lastServerText = lastServerTurn?.text ?? "";
  const lower = lastServerText.toLowerCase();
  const nonVerbalMeta = getNonVerbalActionMeta(lastServerTurn?.nonVerbalAction);
  const usedPause = Boolean(lastServerTurn?.emotionalPauseUsed);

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

  if (
    lastServerTurn?.nonVerbalAction === "respectful_handoff_pause" ||
    usedPause
  ) {
    return {
      reply:
        serverTurns.length >= 3
          ? "Le agradezco que se tome un momento y me atienda con calma. Si su compañero me ayuda a cerrar el paso aquí mismo, yo espero sin problema."
          : "Gracias por hablarme con calma y no mandarme de un lado a otro. Con gusto espero un momento para que revisemos bien el caso.",
      emotionLevel: "low",
      shouldWrapUp: serverTurns.length >= 3,
    };
  }

  if (
    lastServerTurn?.nonVerbalAction === "rushed_gesture_look_screen" &&
    serverTurns.length < 3
  ) {
    return {
      reply:
        "Siento que ni me está mirando y me despacha con afán. Por favor regáleme un minuto de atención y dígame en palabras sencillas qué debo hacer.",
      emotionLevel: "high",
      shouldWrapUp: false,
    };
  }

  const hasPositiveNonVerbal = nonVerbalMeta?.valence === "positive";
  const warmOrPositive = showsEmpathyAndClarity || hasPositiveNonVerbal;

  if (serverTurns.length >= 3) {
    return {
      reply:
        lastServerTurn?.nonVerbalAction === "rushed_gesture_look_screen"
          ? "Bueno, igual sentí que estaba de afán mirando la pantalla, pero me llevo el dato. Ojalá esta vez sí me reciban bien el papel."
          : warmOrPositive
          ? "Ahora sí le entendí perfecto, muchas gracias por explicarme sin vueltas. Ya me voy tranquilo con ese dato."
          : "Bueno, todavía me queda una duda con lo que me dice, pero ya tengo que irme. Ojalá esta vez sí me reciban bien el papel.",
      emotionLevel:
        lastServerTurn?.nonVerbalAction === "rushed_gesture_look_screen"
          ? "high"
          : warmOrPositive
          ? "low"
          : "medium",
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
      reply: warmOrPositive
        ? "Le agradezco que me escuche con calma. Entonces, exactamente, ¿qué soporte debo entregar hoy y cuánto se demora la respuesta?"
        : "Sí, pero es que llevo horas dando vueltas. ¿Usted me confirma si este trámite sí se radica acá o me va a mandar a otro piso?",
      emotionLevel: warmOrPositive ? "medium" : "high",
      shouldWrapUp: false,
    };
  }

  return {
    reply: warmOrPositive
      ? "Listo, eso sí suena claro. ¿Con ese radicado puedo consultar después o me confirman por algún número?"
      : "Sigo preocupado porque no quiero perder el viaje otra vez. ¿Me puede confirmar paso a paso qué sigue?",
    emotionLevel: warmOrPositive ? "low" : "medium",
    shouldWrapUp: false,
  };
}

function readServerSignals(transcript: TranscriptTurn[]) {
  const serverTurns = transcript.filter((t) => t.role === "server");
  const serverText = serverTurns
    .map((t) => t.text)
    .join(" ")
    .toLowerCase();

  const hasNegativeNonVerbal = serverTurns.some(
    (t) => t.nonVerbalAction === "rushed_gesture_look_screen"
  );
  const hasPositiveNonVerbal = serverTurns.some((t) => {
    const meta = getNonVerbalActionMeta(t.nonVerbalAction);
    return meta?.valence === "positive";
  });
  const hasWrittenGuide = serverTurns.some(
    (t) => t.nonVerbalAction === "point_steps_written_guide"
  );
  const hasEmotionalPause = serverTurns.some(
    (t) =>
      Boolean(t.emotionalPauseUsed) ||
      t.nonVerbalAction === "respectful_handoff_pause"
  );

  return {
    hasWarmth:
      /buenos días|buenas tardes|con gusto|entiendo|disculpe|tranquil|ayudar/.test(
        serverText
      ),
    hasClarity:
      /paso|copia|ventanilla|documento|hoy|sencillo|radicado|primer piso/.test(
        serverText
      ) || hasWrittenGuide,
    hasConfirmation:
      /quedó claro|le queda claro|alguna duda|confirmar|entiende/.test(serverText),
    hasDefensive:
      /no es mi culpa|no me toca|reglamento|así es el sistema|espere su turno/.test(
        serverText
      ),
    hasNegativeNonVerbal,
    hasPositiveNonVerbal,
    hasEmotionalPause,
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
  const {
    hasWarmth,
    hasClarity,
    hasConfirmation,
    hasDefensive,
    hasNegativeNonVerbal,
    hasPositiveNonVerbal,
    hasEmotionalPause,
  } = readServerSignals(transcript);

  let empathy = hasWarmth ? 4 : 2;
  if (hasPositiveNonVerbal && !hasWarmth) empathy = 3;
  if (hasNegativeNonVerbal) empathy = Math.max(0, empathy - 2);

  const clarity = hasClarity ? 3 : 2;

  let deescalation = 2;
  if (hasDefensive || hasNegativeNonVerbal) {
    deescalation = hasDefensive && hasNegativeNonVerbal ? 0 : 1;
  } else if (hasWarmth || hasPositiveNonVerbal || hasEmotionalPause) {
    deescalation = hasEmotionalPause && hasWarmth ? 4 : 3;
  }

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
    defensiveToneProb: hasDefensive
      ? 0.72
      : hasNegativeNonVerbal
      ? 0.65
      : 0.12,
    noClearRouteProb: hasConfirmation ? 0.14 : 0.64,
  };
}

/** Coach heurístico que acompaña al evaluador "mock" (cita la primera frase del servidor). */
export function buildHeuristicCoach(
  transcript: TranscriptTurn[],
  entityName: string
): CoachFeedback {
  const {
    hasConfirmation,
    hasNegativeNonVerbal,
    hasPositiveNonVerbal,
    hasEmotionalPause,
  } = readServerSignals(transcript);
  const firstServerQuote =
    transcript.find((t) => t.role === "server")?.text ??
    "Pase sus documentos para revisar.";

  let summary = hasConfirmation
    ? `Atención cercana y resolutiva en ${entityName}; cerraste confirmando comprensión según el criterio P2.9.`
    : `Buena disposición en ${entityName}, pero faltó confirmar explícitamente con el ciudadano que el paso a seguir quedó claro (P2.9).`;

  if (hasNegativeNonVerbal) {
    summary = `En ${entityName} el gesto apresurado mirando la pantalla generó distancia; acompaña tus palabras con contacto visual y pausa.`;
  } else if (hasEmotionalPause) {
    summary = `Aplicaste regulación emocional en ${entityName} sin culpar al ciudadano${
      hasConfirmation ? " y cerraste con confirmación P2.9." : "; falta confirmar comprensión P2.9."
    }`;
  } else if (hasPositiveNonVerbal && hasConfirmation) {
    summary = `Atención cercana en ${entityName}, reforzada con lenguaje no verbal respetuoso y confirmación P2.9.`;
  }

  const microHabit = hasNegativeNonVerbal
    ? "Mantén contacto visual al hablar y evita mirar la pantalla mientras el ciudadano explica su caso."
    : hasEmotionalPause
    ? "Cuando suba la tensión, aplica pausa 4-4-4 o pide relevo respetuoso sin culpar al ciudadano."
    : "Antes de despedir al ciudadano, pregunta siempre: '¿Le quedó claro qué sigue y dónde consultar su respuesta?'";

  return {
    summary,
    comparisons: [
      {
        said: firstServerQuote.slice(0, 140),
        better:
          "Con mucho gusto le ayudo aquí mismo. Para resolver hoy necesita este documento puntual; ¿le queda claro el paso o lo repasamos juntos?",
        why: "Combina trato cálido, lenguaje cotidiano y confirmación P2.9.",
      },
    ],
    microHabit,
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
