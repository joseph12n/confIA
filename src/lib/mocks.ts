import { buildDashboardResponse } from "@/lib/dashboard";
import {
  buildLeaderboardResponse,
  type LeaderboardResponse,
} from "@/lib/leaderboard";
import { getNonVerbalActionMeta } from "@/lib/non-verbal";
import { aggregateRoadmapFromRows } from "@/lib/roadmap";
import {
  MAX_SERVER_TURNS,
  type ChatRequest,
  type ChatResponse,
  type CitizenReview,
  type CoachFeedback,
  type CompetencyScores,
  type CreateScenarioRequest,
  type CreateScenarioResponse,
  type DashboardResponse,
  type EntitiesResponse,
  type Entity,
  type EvaluationEngine,
  type GenerateScenarioRequest,
  type RoadmapSummary,
  type Scenario,
  type ScenarioDraft,
  type TranscriptTurn,
} from "@/lib/schemas";
import { computeOverallScore } from "@/lib/scoring";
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

const SEVERE_VERBAL_ABUSE = [
  /\bestupid[oa]s?\b/,
  /\bidiot[oa]s?\b/,
  /\bimbecil/,
  /\bbrut[oa]s?\b/,
  /\blarguese\b/,
  /\bcallese\b/,
  /\bvayase al\b/,
  /\bmalparid/,
  /\bhijueput/,
  /\bno me joda\b/,
  /\bporqueria\b/,
  /\binutil\b/,
  /\bme importa un\b/,
];

export function getMockChatResponse(input: ChatRequest): ChatResponse {
  const serverTurns = input.transcript.filter((t) => t.role === "server");
  const lastServerTurn = serverTurns.at(-1);
  const lastServerText = lastServerTurn?.text ?? "";
  const lower = lastServerText.toLowerCase();
  const normalizedLast = normalize(lastServerText);
  const nonVerbalMeta = getNonVerbalActionMeta(lastServerTurn?.nonVerbalAction);
  const usedPause = Boolean(lastServerTurn?.emotionalPauseUsed);

  const hasSevereAbuse =
    countHits(normalizedLast, SEVERE_VERBAL_ABUSE) > 0 ||
    countHits(normalizedLast, DISCRIMINATORY) > 0;
  const hasHostileTone = countHits(normalizedLast, HOSTILE) > 0;
  const hasDismissiveTone = countHits(normalizedLast, DISMISSIVE) > 0;
  const repeatedHostility =
    serverTurns.length >= 2 &&
    (hasHostileTone ||
      hasDismissiveTone ||
      lastServerTurn?.nonVerbalAction === "rushed_gesture_look_screen") &&
    serverTurns
      .slice(0, -1)
      .some(
        (t) =>
          countHits(normalize(t.text), HOSTILE) > 0 ||
          countHits(normalize(t.text), DISMISSIVE) > 0 ||
          t.nonVerbalAction === "rushed_gesture_look_screen"
      );

  if (hasSevereAbuse || repeatedHostility) {
    return {
      reply:
        "Con ese trato tan grosero e irrespetuoso mejor no sigo. Me retiro de esta ventanilla y voy a dejar la queja por la mala atención.",
      emotionLevel: "high",
      shouldWrapUp: true,
      turnQuality: "friction",
      turnCue: "Trato agresivo: el ciudadano desistió",
      closureReason: "abandoned",
      citizenReview:
        "Decidí retirarme de la ventanilla por el trato agresivo y la falta de respeto.",
    };
  }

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

  const hasConfirmation = countHits(normalizedLast, CONFIRMATION) > 0;

  if (
    lastServerTurn?.nonVerbalAction === "respectful_handoff_pause" ||
    usedPause
  ) {
    const canCloseWithPause = serverTurns.length >= 2 && (showsEmpathyAndClarity || hasConfirmation);
    return {
      reply: canCloseWithPause
        ? "Le agradezco que se tome un momento y me atienda con calma. Con esa explicación clara ya me voy tranquilo esperando a su compañero."
        : "Gracias por hablarme con calma y no mandarme de un lado a otro. Con gusto espero un momento para que revisemos bien el caso.",
      emotionLevel: "low",
      shouldWrapUp: canCloseWithPause,
      turnQuality: "assertive",
      turnCue: "Regulación tranquila y trato respetuoso",
      ...(canCloseWithPause
        ? {
            closureReason: "resolved" as const,
            citizenReview:
              "Aplicó una pausa respetuosa y me dio tranquilidad con información clara.",
          }
        : {}),
    };
  }

  if (
    lastServerTurn?.nonVerbalAction === "rushed_gesture_look_screen" &&
    serverTurns.length < MAX_SERVER_TURNS
  ) {
    return {
      reply:
        "Siento que ni me está mirando y me despacha con afán. Por favor regáleme un minuto de atención y dígame en palabras sencillas qué debo hacer.",
      emotionLevel: "high",
      shouldWrapUp: false,
      turnQuality: "friction",
      turnCue: "Actitud apresurada generó incomodidad",
    };
  }

  const hasPositiveNonVerbal = nonVerbalMeta?.valence === "positive";
  const warmOrPositive = showsEmpathyAndClarity || hasPositiveNonVerbal;

  // Cierre anticipado exitoso desde el turno 2 si hay trato empático + claridad + confirmación P2.9.
  if (
    serverTurns.length >= 2 &&
    !usesJargon &&
    !hasHostileTone &&
    warmOrPositive &&
    hasConfirmation
  ) {
    return {
      reply:
        "Ahora sí le entendí perfecto, muchas gracias por explicarme sin vueltas y confirmar el paso. Ya me voy tranquilo con ese dato.",
      emotionLevel: "low",
      shouldWrapUp: true,
      turnQuality: "assertive",
      turnCue: "Cierre claro y ciudadano tranquilo",
      closureReason: "resolved",
      citizenReview:
        "Me explicaron con respeto, sin tecnicismos y confirmaron que entendí el siguiente paso.",
    };
  }

  if (serverTurns.length >= MAX_SERVER_TURNS) {
    const isRushed =
      lastServerTurn?.nonVerbalAction === "rushed_gesture_look_screen";
    let closingReply =
      "Bueno, ya hablamos bastante rato y todavía me queda una duda, pero ya tengo que irme. Ojalá esta vez sí me reciban bien el papel.";
    let closingEmotion: ChatResponse["emotionLevel"] = "medium";
    let closingQuality: ChatResponse["turnQuality"] = "partial";
    let closingCue = "Faltó confirmar claridad antes de despedir";
    let closureReason: ChatResponse["closureReason"] = "max_turns";
    let citizenReview =
      "Se completaron los turnos de la atención, aunque faltó confirmar con total claridad el paso final.";

    if (isRushed || hasHostileTone || hasDismissiveTone) {
      closingReply =
        "Me voy cansado de dar vueltas y sentir afán en la ventanilla. Ojalá otra persona sí me oriente bien.";
      closingEmotion = "high";
      closingQuality = "friction";
      closingCue = "El ciudadano se retiró insatisfecho al cierre";
      closureReason = "abandoned";
      citizenReview =
        "Sentí afán y poca disposición durante la atención; me voy sin solución clara.";
    } else if (warmOrPositive) {
      closingReply =
        "Muchas gracias por su paciencia durante toda la explicación. Ya me quedó claro el trámite y me voy tranquilo.";
      closingEmotion = "low";
      closingQuality = "assertive";
      closingCue = "Cierre claro y ciudadano tranquilo";
      closureReason = "resolved";
      citizenReview =
        "Tuvo paciencia en todo el diálogo y me orientó con respeto hasta aclarar mis dudas.";
    }

    return {
      reply: closingReply,
      emotionLevel: closingEmotion,
      shouldWrapUp: true,
      turnQuality: closingQuality,
      turnCue: closingCue,
      closureReason,
      citizenReview,
    };
  }

  if (usesJargon) {
    return {
      reply:
        "Discúlpeme, pero con esas palabras tan enredadas quedo en las mismas. Dígame en español sencillo qué papel traigo y a dónde voy.",
      emotionLevel: "high",
      shouldWrapUp: false,
      turnQuality: "friction",
      turnCue: "Tecnicismos generaron confusión y molestia",
    };
  }

  if (serverTurns.length === 1) {
    return {
      reply: warmOrPositive
        ? "Le agradezco que me escuche con calma. Entonces, exactamente, ¿qué soporte debo entregar hoy y cuánto se demora la respuesta?"
        : "Sí, pero es que llevo horas dando vueltas. ¿Usted me confirma si este trámite sí se radica acá o me va a mandar a otro piso?",
      emotionLevel: warmOrPositive ? "medium" : "high",
      shouldWrapUp: false,
      turnQuality: warmOrPositive ? "assertive" : "partial",
      turnCue: warmOrPositive
        ? "Escucha cálida; falta detallar el soporte"
        : "Falta confirmar ruta concreta sin rodeos",
    };
  }

  return {
    reply: warmOrPositive
      ? "Listo, eso suena más claro. Para irme seguro, ¿me confirma paso a paso qué llevo y si queda algún comprobante?"
      : "Sigo preocupado porque no quiero perder el viaje otra vez. ¿Me puede confirmar exactamente qué sigue?",
    emotionLevel: warmOrPositive ? "low" : "medium",
    shouldWrapUp: false,
    turnQuality: warmOrPositive ? "assertive" : "partial",
    turnCue: warmOrPositive
      ? "Respuesta clara; falta confirmar comprensión"
      : "Faltó concretar paso a paso",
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
export function evaluateHeuristically(
  transcript: TranscriptTurn[],
  citizenReview?: CitizenReview
): {
  rawScores: CompetencyScores;
  defensiveToneProb: number;
  noClearRouteProb: number;
} {
  const signals = readServerSignals(transcript);
  let empathy = scoreEmpathy(signals);
  const clarity = scoreClarity(signals);
  let deescalation = scoreDeescalation(signals);
  let resolution = scoreResolution(signals);
  let defensiveToneProb = defensiveToneProbability(signals);
  let noClearRouteProb = signals.hasConfirmation ? 0.14 : 0.64;

  if (citizenReview?.outcome === "abandoned") {
    empathy = Math.min(empathy, 1);
    deescalation = Math.min(deescalation, 1);
    resolution = Math.min(resolution, 1);
    defensiveToneProb = Math.max(defensiveToneProb, 0.85);
    noClearRouteProb = Math.max(noClearRouteProb, 0.85);
  }

  return {
    // Rúbrica 0..4 entera, igual que Gemini: `scaleRawScore` solo debe recibir
    // niveles de la rúbrica (1.0/3.3/5.5/7.8/10.0), no valores fraccionarios.
    rawScores: {
      empathy,
      clarity,
      deescalation,
      resolution,
    },
    defensiveToneProb,
    noClearRouteProb,
  };
}

/** Coach heurístico que acompaña al evaluador "mock" (cita la primera frase del servidor). */
export function buildHeuristicCoach(
  transcript: TranscriptTurn[],
  entityName: string,
  citizenReview?: CitizenReview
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

  if (citizenReview?.outcome === "abandoned") {
    summary = `El ciudadano desistió y abandonó la ventanilla en ${entityName} por el trato recibido ("${citizenReview.comment}"). Prioriza el respeto y la contención desde el primer turno.`;
  } else if (hasNegativeNonVerbal) {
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

/*
 * Generador de escenarios de respaldo (sin IA). Se usa cuando falta GEMINI_API_KEY o
 * Gemini falla. Antes devolvía siempre el mismo borrador; ahora lee el protocolo
 * pegado: la población (enfoque diferencial del Manual v3), el trámite y las
 * acciones del protocolo. Todos los perfiles son ficticios (Ley 1581 de 2012).
 */

interface PopulationProfile {
  pattern: RegExp;
  /** Para el título: "Atención a {label}". */
  label: string;
  persona: string;
  /** Frase inicial; `{tema}` se reemplaza por el trámite detectado. */
  opener: string;
}

const POPULATION_PROFILES: PopulationProfile[] = [
  {
    pattern: /campesin|rural|vereda/,
    label: "persona campesina",
    persona:
      "Don Arnulfo Quevedo, 63 años, campesino de una vereda de la localidad; salió de madrugada para llegar y no maneja trámites en línea.",
    opener:
      "Buenos días, vengo desde la vereda y me dijeron que aquí me ayudaban con {tema}, pero no entiendo bien qué papeles necesito.",
  },
  {
    pattern: /indigena|etnic|afro|raizal|palenquer|rrom|gitan/,
    label: "persona de comunidad étnica",
    persona:
      "Rosa Ojeda, 45 años, mujer de una comunidad indígena; prefiere que le expliquen despacio y sin términos técnicos.",
    opener:
      "Buenas, quería preguntar por {tema}. Ya me han mandado de un lado a otro y no sé si aquí sí me pueden atender.",
  },
  {
    pattern: /persona mayor|adulto mayor|adultos mayores|pensionad|tercera edad/,
    label: "persona mayor",
    persona:
      "Doña Gloria Patiño, 74 años, pensionada; oye con dificultad y ya vino una vez sin lograr el trámite.",
    opener:
      "Buenos días, mijo. Es la segunda vez que vengo por {tema} y la otra vez me devolvieron. ¿Me explica despacito?",
  },
  {
    pattern: /discapacidad|silla de ruedas|sord|ciego|baja vision|auditiv|lengua de senas/,
    label: "persona con discapacidad",
    persona:
      "Andrés Molina, 38 años, persona con discapacidad visual; necesita que le expliquen los pasos en voz alta y que le den la información en un formato que pueda usar.",
    opener:
      "Buenas tardes, tengo discapacidad visual y vengo por {tema}. En la página no pude leer los requisitos. ¿Me ayuda?",
  },
  {
    pattern: /migrante|venezolan|extranjer|permiso por proteccion|\bppt\b/,
    label: "persona migrante",
    persona:
      "Yorman Pérez, 29 años, migrante venezolano con Permiso por Protección Temporal; teme que lo rechacen por no tener cédula colombiana.",
    opener:
      "Buenos días, soy venezolano y tengo el PPT. Vengo por {tema}, pero en otra oficina me dijeron que sin cédula no se podía.",
  },
  {
    pattern: /victima|conflicto armado|desplaz/,
    label: "persona víctima del conflicto",
    persona:
      "Luz Marina Ortiz, 51 años, víctima del conflicto armado; desconfía de las instituciones después de muchas vueltas sin respuesta.",
    opener:
      "Vengo otra vez por {tema}. Ya he contado mi caso muchas veces y nadie me resuelve.",
  },
];

const DEFAULT_PERSONA =
  "Claudia Marcela Díaz, 54 años, trabajadora independiente, preocupada por perder el turno si le piden un requisito que no comprende.";
const DEFAULT_OPENER =
  "Buenos días, leí la información sobre {tema} pero no entiendo qué documento tengo que radicar primero. ¿Me puede explicar sin enredos?";

const DEFAULT_PROTOCOL_POINTS = [
  "Saludar con calidez y validar la inquietud sin usar jerga institucional.",
  "Explicar en máximo 3 pasos concretos qué documento presentar y dónde radicar.",
  "Confirmar comprensión ciudadana antes de cerrar la atención (criterio P2.9).",
];

/** Trámite nombrado en el texto: "registro de predios rurales", "subsidio de vivienda"… */
const TRAMITE_RE =
  /\b(registro|certificado|certificacion|licencia|subsidio|permiso|inscripcion|impuesto|solicitud|pago|afiliacion)\s+(?:de|del|para)\s+((?:la\s+|el\s+|los\s+|las\s+)?[a-z]+(?:\s+(?!(?:y|o|en|con|que|al|a|por|para|se|es|son|debe|deben|puede|pueden|ante|sin)\b)[a-z]+){0,2})/;

/** Artículo de cada trámite, para frases como "vengo por el registro de…". */
const TRAMITE_ARTICLE: Record<string, "el" | "la"> = {
  registro: "el",
  certificado: "el",
  certificacion: "la",
  licencia: "la",
  subsidio: "el",
  permiso: "el",
  inscripcion: "la",
  impuesto: "el",
  solicitud: "la",
  pago: "el",
  afiliacion: "la",
};

/** Primera palabra de una acción de protocolo: un verbo en infinitivo. */
const ACTION_START_RE = /^(?:y\s+)?([a-záéíóúñ]+(?:ar|er|ir))\b/;

/** Una acción que ya cubre la confirmación P2.9. */
const CONFIRMS_RE = /confirm|comprend|entend|qued[oó] clar|verificar que/;

function stripAccents(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function detectPopulation(normalizedText: string): PopulationProfile | null {
  return POPULATION_PROFILES.find((p) => p.pattern.test(normalizedText)) ?? null;
}

/**
 * Busca el trámite en el texto original (con tildes) usando la posición hallada sin
 * tildes. Devuelve el nombre ("registro de predios rurales") y su artículo.
 */
function detectTramite(
  text: string,
  normalizedText: string
): { name: string; article: "el" | "la" } | null {
  const match = TRAMITE_RE.exec(normalizedText);
  if (!match) return null;
  // stripAccents conserva la longitud (texto en NFC), así que el índice sirve en el original.
  const name = text.slice(match.index, match.index + match[0].length).toLowerCase();
  return { name, article: TRAMITE_ARTICLE[match[1]] ?? "el" };
}

function capitalizeSentence(clause: string): string {
  const trimmed = clause.trim().replace(/^y\s+/i, "").replace(/[.,;:]+$/, "");
  return `${trimmed.charAt(0).toUpperCase()}${trimmed.slice(1)}.`;
}

/** Acciones del protocolo: cláusulas que empiezan con un verbo en infinitivo. */
function extractProtocolActions(text: string): string[] {
  const clauses = text
    .split(/[.;:\n]+/)
    .flatMap((sentence) => sentence.split(/,\s*|\s+y\s+(?=[a-záéíóúñ]+(?:ar|er|ir)\b)/i))
    .map((clause) => clause.trim())
    .filter((clause) => ACTION_START_RE.test(clause.toLowerCase()) && clause.split(/\s+/).length >= 3);
  const unique = [...new Set(clauses.map(capitalizeSentence))];
  return unique.map((clause) => (clause.length > 180 ? `${clause.slice(0, 177).trimEnd()}….` : clause));
}

/**
 * Tres puntos del protocolo tomados del texto, garantizando que uno sea la
 * confirmación P2.9 (la brecha principal del FT-177). Si el texto no trae
 * acciones, se usan los puntos genéricos.
 */
function pickProtocolPoints(actions: string[]): string[] {
  const confirmation = actions.find((a) => CONFIRMS_RE.test(stripAccents(a.toLowerCase())));
  const others = actions.filter((a) => a !== confirmation);
  const p29 = confirmation ?? DEFAULT_PROTOCOL_POINTS[2];
  const firstTwo = [...others, ...DEFAULT_PROTOCOL_POINTS.slice(0, 2)].slice(0, 2);
  return [...firstTwo, p29];
}

export function generateMockScenarioDraft(
  input: GenerateScenarioRequest
): ScenarioDraft {
  const store = getMockStore();
  const entity =
    store.entities.find((e) => e.id === input.entityId) ?? store.entities[0];

  // NFC: así quitar tildes no cambia la longitud y detectTramite puede recortar el original.
  const text = input.rawText?.trim().normalize("NFC") ?? "";
  const normalized = stripAccents(text.toLowerCase());
  const population = detectPopulation(normalized);
  const detected = detectTramite(text, normalized);
  const tramite = detected?.name ?? null;
  const tema = detected ? `${detected.article} ${detected.name}` : "este trámite";
  const snippet = text
    ? `${text.slice(0, 160).trim()}${text.length > 160 ? "…" : ""}`
    : `lineamiento oficial consultado en ${input.sourceUrl ?? entity.name}`;

  const focus = population ? `Atención a ${population.label}` : "Orientación clara y ruta P2.9";
  const title = `${focus}${tramite ? `: ${tramite}` : ""} en ${entity.name}`.slice(0, 120);

  const populationNote = population
    ? ` Exige enfoque diferencial: el ciudadano es una ${population.label}.`
    : "";

  return {
    title,
    tramiteContext: `Escenario generado sin IA para ${entity.name} a partir de: "${snippet}". Un ciudadano necesita orientación sobre ${tema} sin tecnicismos ni devoluciones innecesarias.${populationNote}`,
    citizenPersona: population?.persona ?? DEFAULT_PERSONA,
    initialMessage: (population?.opener ?? DEFAULT_OPENER).replace("{tema}", tema),
    protocolPoints: pickProtocolPoints(extractProtocolActions(text)),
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

export function getMockRoadmapProgress(participantKey: string | null): RoadmapSummary {
  if (!participantKey) {
    return aggregateRoadmapFromRows([]);
  }

  const sessions = [...getMockStore().sessions]
    .filter(
      (s) =>
        s.participantKey === participantKey &&
        !(s.participantKey ?? "").startsWith("seed:")
    )
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return aggregateRoadmapFromRows(
    sessions.map((session) => ({
      scenarioId: session.scenarioId,
      overallScore: computeOverallScore(session.scores),
    }))
  );
}

export function getMockLeaderboardResponse(params: {
  participantKey: string | null;
  fallbackAlias?: string | null;
}): LeaderboardResponse {
  const store = getMockStore();
  const entities = store.entities.map((entity) => ({
    id: entity.id,
    name: entity.name,
    totalScenarios: store.scenarios.filter((s) => s.entityId === entity.id).length,
  }));

  const currentParticipantIds = params.participantKey
    ? [`pk:${params.participantKey}`]
    : [];

  return buildLeaderboardResponse({
    source: "mock",
    entities,
    currentParticipantIds,
    fallbackAlias: params.fallbackAlias,
    computeStreakDays: (days) => (days.length > 0 ? 1 : 0),
    sessions: store.sessions.map((s) => ({
      participantId: s.participantKey
        ? `pk:${s.participantKey}`
        : `anon:${s.serverName}`,
      alias: s.serverName,
      entityId: s.entityId,
      scenarioId: s.scenarioId,
      scores: s.scores,
      dayBogota: s.createdAt.slice(0, 10),
      createdAt: s.createdAt,
    })),
  });
}
