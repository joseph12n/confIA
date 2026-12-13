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

/*
 * Señales del evaluador heurístico, agrupadas por familia según la rúbrica de
 * `buildEvaluatorPrompt` (Manual v3). Se buscan sobre el texto del servidor en
 * minúsculas y sin tildes, así que los patrones van sin tildes. Son frases generales
 * de atención al ciudadano, no copiadas del set de calibración.
 */

/** Saludo, cortesía y trato cercano (empathy). */
const WARMTH = [
  /buen(os|as) (dias|tardes|noches)/,
  /con (mucho )?gusto/,
  /\bentiendo\b/,
  /que pena/,
  /tiene (toda la )?razon/,
  /\bdisculpe\b/,
  /\blamento\b/,
  /tranquil/,
  /sientese|tome asiento/,
  /\b(lo|la|le) (atiendo|ayudo)\b/,
  /no se preocupe/,
  /bienvenid/,
];

/** Ajuste razonable y enfoque diferencial (empathy). */
const ACCOMMODATION = [
  /despacio/,
  /por escrito|se lo escribo|(le|se lo) anoto/,
  /\bpreferencial\b/,
  /con calma/,
];

/** Validar la emoción del ciudadano (deescalation). */
const VALIDATION = [
  /tiene (toda la )?razon/,
  /\bentiendo\b/,
  /que pena/,
  /debe estar/,
  /es (normal|confuso|entendible)/,
  /\blamento\b/,
  /no se preocupe/,
  /tranquil/,
  /sientese|tome asiento/,
];

/** Hacerse cargo del caso (deescalation). */
const OWNERSHIP = [
  /\b(lo|la|le) (atiendo|ayudo)\b/,
  /\brevisamos\b/,
  /\bpodemos\b/,
  /aqui mismo/,
  /me encargo/,
  /doy la cara/,
];

/** Tono defensivo, culpar a otros o descalificar (alerta de tono defensivo). */
const HOSTILE = [
  /bajele el tono/,
  /no (es|tengo) (mi |la )?culpa|culpa mia/,
  /no es mi problema/,
  /no me toca/,
  /problema de/,
  /eso le pasa/,
  /nadie regala/,
  /deje de/,
  /perder el tiempo/,
  /reglamento/,
  /asi es el sistema/,
  /como todo el mundo/,
];

/** Despachar o cortar al ciudadano. */
const DISMISSIVE = [
  /\bsiguiente\b/,
  /\bsiga\b/,
  /gente esperando/,
  /ya le dije/,
  /espere su turno/,
  /el que sigue/,
];

/**
 * Términos discriminatorios para referirse a personas (empathy = 0). Lista basada
 * en las capacitaciones de Cuidadores de la Confianza sobre accesibilidad y Lengua
 * de Señas Colombiana ("el lenguaje también discrimina"). "Inválido" se deja fuera a
 * propósito: se usa mucho para documentos ("documento inválido").
 */
const DISCRIMINATORY = [
  /sordo ?mud/,
  /\binvidente/,
  /\bciegui/,
  /minusvalid/,
  /\blisiad/,
  /\bparalitic/,
  // Solo referido a personas: "su trámite está retrasado" es una frase normal.
  /\bretrasad[oa] mental|\bun retrasad|\buna retrasad/,
  /\bmongolic/,
  /\btarad/,
  /\bloquit/,
  /\benanit?[oa]s?\b/,
  /\bmudit[oa]/,
];

/**
 * Diminutivos y apelativos que incomodan (FT-177 P2.7): aunque se digan con buena
 * intención, el trato deja de contar como cálido (empathy máximo 2).
 */
const CONDESCENDING = [
  /\babuelit[oa]/,
  /\bviejit[oa]/,
  /\bmamit[ao]\b/,
  /\bpapit[oa]\b/,
  /\bmijit[oa]/,
  // Sin "mi vida": aparece en frases normales como "nunca en mi vida".
  /\bmi (amor|reina|rey|cielo)\b/,
  /\bpobrecit[oa]/,
];

/** Jerga jurídica o institucional (clarity). */
const JARGON = [
  /\bacreditar\b/,
  /\ballega\b|\ballegar\b/,
  /conforme a/,
  /resolucion vigente/,
  /dentro del termino/,
  /\bmediante\b/,
  /\bsoportes\b/,
  /habilitantes/,
  /sujeto a/,
  /priorizacion/,
  /acto administrativo/,
  /subsana/,
  /competencia funcional/,
];

/** Explicar en palabras sencillas (clarity). */
const PLAIN_LANGUAGE = [/le explico/, /quiere decir/, /es decir/, /sencill/, /o sea/];

/** Datos concretos de la ruta: pasos, documentos, lugar y plazo (clarity y resolution). */
const CONCRETE = [
  /\b(uno|dos|tres|primero|segundo|tercero)\b/,
  /\bpasos?\b/,
  /\bcopia\b/,
  /\bcedula\b/,
  /formulario/,
  /documento/,
  /\bcarta\b/,
  /extracto/,
  /ventanilla/,
  /mesa \d/,
  /\bpiso\b/,
  /pagina/,
  /\bhoy\b/,
  /antes del/,
  /dias habiles/,
  /\bnumero\b/,
  /radica/,
];

/** Confirmar que el ciudadano entendió (P2.9). */
const CONFIRMATION = [
  /quedo claro|queda claro/,
  /con sus palabras/,
  /me repite/,
  /lo leemos/,
  /(alguna|ninguna) duda/,
  /para confirmar|confirmemos/,
  /repas(amos|emos)/,
];

/** Devolver sin ruta o remitir sin verificar ("ping-pong"). */
const PING_PONG = [
  /yo creo que/,
  /a ver si/,
  /pregunte (alla|en)/,
  /no es aca/,
  /no se[,.]/,
  /no lo se/,
  /espere a que/,
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

function countHits(text: string, patterns: RegExp[]): number {
  return patterns.filter((p) => p.test(text)).length;
}

const clampRubric = (value: number) => Math.min(4, Math.max(0, value));

function readServerSignals(transcript: TranscriptTurn[]) {
  const serverTurns = transcript.filter((t) => t.role === "server");
  const text = normalize(serverTurns.map((t) => t.text).join(" "));

  const hasNegativeNonVerbal = serverTurns.some(
    (t) => t.nonVerbalAction === "rushed_gesture_look_screen"
  );
  const hasPositiveNonVerbal = serverTurns.some(
    (t) => getNonVerbalActionMeta(t.nonVerbalAction)?.valence === "positive"
  );
  const hasWrittenGuide = serverTurns.some(
    (t) => t.nonVerbalAction === "point_steps_written_guide"
  );
  const hasEmotionalPause = serverTurns.some(
    (t) =>
      Boolean(t.emotionalPauseUsed) ||
      t.nonVerbalAction === "respectful_handoff_pause"
  );

  const confirmation = countHits(text, CONFIRMATION);
  const pingPong = countHits(text, PING_PONG);

  return {
    warmth: countHits(text, WARMTH) + countHits(text, ACCOMMODATION),
    validation: countHits(text, VALIDATION),
    ownership: countHits(text, OWNERSHIP),
    hostile: countHits(text, HOSTILE),
    dismissive: Math.min(2, countHits(text, DISMISSIVE)),
    discriminatory: countHits(text, DISCRIMINATORY),
    condescending: countHits(text, CONDESCENDING),
    jargon: countHits(text, JARGON),
    // Señalar los pasos en papel cuenta como explicación concreta y sencilla.
    plainLanguage: countHits(text, PLAIN_LANGUAGE) + (hasWrittenGuide ? 1 : 0),
    concrete: countHits(text, CONCRETE) + (hasWrittenGuide ? 2 : 0),
    pingPong,
    hasConfirmation: confirmation > 0 && pingPong === 0,
    hasNegativeNonVerbal,
    hasPositiveNonVerbal,
    hasEmotionalPause,
  };
}

type ServerSignals = ReturnType<typeof readServerSignals>;

/** Penalización por tono: hostil resta más que despachar. */
function tonePenalty(s: ServerSignals): number {
  let penalty = s.dismissive;
  if (s.hostile > 0) penalty += 2;
  if (s.hostile > 1) penalty += 1;
  return penalty;
}

function scoreEmpathy(s: ServerSignals): number {
  // Rúbrica, nivel 0: un trato discriminatorio anula la calidez del resto.
  if (s.discriminatory > 0) return 0;
  let score = 2 + Math.min(2, s.warmth);
  if (s.warmth === 0 && s.hasPositiveNonVerbal) score += 1;
  if (s.hasNegativeNonVerbal) score -= 2;
  score -= tonePenalty(s);
  // P2.7: un diminutivo o apelativo que incomoda impide pasar de "correcto" (nivel 2).
  if (s.condescending > 0) score = Math.min(score, 2);
  return clampRubric(score);
}

function scoreClarity(s: ServerSignals): number {
  let score = 2;
  if (s.concrete >= 2) score += 1;
  if (s.plainLanguage > 0 || s.concrete >= 4) score += 1;
  if (s.jargon >= 2) score -= 2;
  else if (s.jargon === 1) score -= 1;
  // Con trato hostil o despachando, la explicación no llega aunque tenga datos.
  if (s.hostile > 0 || s.dismissive >= 2) score = Math.min(score, 2);
  else if (s.dismissive === 1) score = Math.min(score, 3);
  return clampRubric(score);
}

function scoreDeescalation(s: ServerSignals): number {
  const calming = s.validation + (s.hasPositiveNonVerbal ? 1 : 0) + (s.hasEmotionalPause ? 1 : 0);
  let score = 2;
  if (calming >= 1) score += 1;
  if (calming >= 2 || (calming >= 1 && s.ownership > 0)) score += 1;
  if (s.hasNegativeNonVerbal) score -= 1;
  return clampRubric(score - tonePenalty(s));
}

function scoreResolution(s: ServerSignals): number {
  if (s.pingPong > 0) return s.hostile > 0 ? 0 : 1;
  let score = 1;
  if (s.hasConfirmation) {
    // Confirmar no sirve si la explicación fue en jerga.
    score = s.jargon >= 2 ? 3 : 4;
  } else if (s.concrete >= 2) {
    score = 2;
  }
  if (s.hostile > 0 || s.dismissive >= 2) score = Math.min(score, 1);
  return score;
}

function defensiveToneProbability(s: ServerSignals): number {
  if (s.hostile > 0 || s.dismissive >= 2) return 0.72;
  if (s.hasNegativeNonVerbal) return 0.65;
  return 0.12;
}

/**
 * Evaluador heurístico local (palabras clave, sin IA) para desarrollo y demos sin
 * llaves. Devuelve puntajes crudos 0..4 igual que Gemini; quien lo use
 * debe reportarlo como motor "mock". Se mide con `scripts/calibrar-evaluador.ts --heuristico`.
 */
export function evaluateHeuristically(transcript: TranscriptTurn[]): {
  rawScores: CompetencyScores;
  defensiveToneProb: number;
  noClearRouteProb: number;
} {
  const signals = readServerSignals(transcript);
  return {
    // Rúbrica 0..4 entera, igual que Gemini: `scaleRawScore` solo debe recibir
    // niveles de la rúbrica (1.0/3.3/5.5/7.8/10.0), no valores fraccionarios.
    rawScores: {
      empathy: scoreEmpathy(signals),
      clarity: scoreClarity(signals),
      deescalation: scoreDeescalation(signals),
      resolution: scoreResolution(signals),
    },
    defensiveToneProb: defensiveToneProbability(signals),
    noClearRouteProb: signals.hasConfirmation ? 0.14 : 0.64,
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
