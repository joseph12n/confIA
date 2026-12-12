import type {
  ChatRequest,
  ChatResponse,
  CompetencyKey,
  CreateScenarioRequest,
  CreateScenarioResponse,
  DashboardResponse,
  EntitiesResponse,
  Entity,
  EntityComparison,
  EvaluateRequest,
  EvaluateResponse,
  GenerateScenarioRequest,
  Scenario,
  ScenarioDraft,
  WeeklyPoint,
} from "@/lib/schemas";
import {
  COMPETENCY_META,
  computeOverallScore,
  isAlertActive,
  scaleRawScore,
} from "@/lib/scoring";
import { buildSeedSessions, SEED_ENTITIES, SEED_SCENARIOS } from "@/lib/seed-data";

interface StoredSession {
  id: string;
  entityId: string;
  scenarioId: string;
  serverName: string;
  weekLabel: string;
  scores: {
    empathy: number;
    clarity: number;
    deescalation: number;
    resolution: number;
  };
  defensiveToneProb: number;
  noClearRouteProb: number;
  evaluationEngine: "typesafe" | "claude_fallback";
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
    weekLabel: s.weekLabel,
    scores: s.scores,
    defensiveToneProb: s.defensiveToneProb,
    noClearRouteProb: s.noClearRouteProb,
    evaluationEngine: s.evaluationEngine,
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

export function evaluateMockSession(input: EvaluateRequest): EvaluateResponse {
  const store = getMockStore();
  const entity =
    store.entities.find((e) => e.id === input.entityId) ?? store.entities[0];
  const scenario =
    store.scenarios.find((s) => s.id === input.scenarioId) ?? store.scenarios[0];

  const serverText = input.transcript
    .filter((t) => t.role === "server")
    .map((t) => t.text)
    .join(" ")
    .toLowerCase();

  const hasWarmth =
    /buenos días|buenas tardes|con gusto|entiendo|disculpe|tranquil|ayudar/.test(
      serverText
    );
  const hasClarity =
    /paso|copia|ventanilla|documento|hoy|sencillo|radicado|primer piso/.test(
      serverText
    );
  const hasConfirmation =
    /quedó claro|le queda claro|alguna duda|confirmar|entiende/.test(serverText);
  const hasDefensive =
    /no es mi culpa|no me toca|reglamento|así es el sistema|espere su turno/.test(
      serverText
    );

  const scores = {
    empathy: scaleRawScore(hasWarmth ? 3.4 : 2.3),
    clarity: scaleRawScore(hasClarity ? 3.3 : 2.1),
    deescalation: scaleRawScore(hasDefensive ? 1.5 : hasWarmth ? 3.2 : 2.5),
    resolution: scaleRawScore(hasConfirmation ? 3.6 : hasClarity ? 2.6 : 1.7),
  };

  const defensiveToneProb = hasDefensive ? 0.72 : 0.12;
  const noClearRouteProb = hasConfirmation ? 0.14 : 0.64;

  const firstServerQuote =
    input.transcript.find((t) => t.role === "server")?.text ??
    "Pase sus documentos para revisar.";

  const createdAt = new Date().toISOString();
  const sessionId = crypto.randomUUID();

  store.sessions.push({
    id: sessionId,
    entityId: entity.id,
    scenarioId: scenario.id,
    serverName: input.serverName,
    weekLabel: "Semana 4",
    scores,
    defensiveToneProb,
    noClearRouteProb,
    evaluationEngine: "claude_fallback",
    createdAt,
  });

  return {
    sessionId,
    entityId: entity.id,
    entityName: entity.name,
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    serverName: input.serverName,
    overallScore: computeOverallScore(scores),
    scores,
    flags: {
      defensiveToneProb,
      defensiveToneActive: isAlertActive(defensiveToneProb),
      noClearRouteProb,
      noClearRouteActive: isAlertActive(noClearRouteProb),
    },
    evaluationEngine: "claude_fallback",
    feedback: {
      summary: hasConfirmation
        ? `Atención cercana y resolutiva en ${entity.name}; cerraste confirmando comprensión según el criterio P2.9.`
        : `Buena disposición en ${entity.name}, pero faltó confirmar explícitamente con el ciudadano que el paso a seguir quedó claro (P2.9).`,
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
    },
    createdAt,
    persistedIn: "mock",
  };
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

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10;
}

export function getMockDashboardResponse(): DashboardResponse {
  const store = getMockStore();
  const weeks = ["Semana 1", "Semana 2", "Semana 3", "Semana 4"];

  const weeklyEvolution: WeeklyPoint[] = weeks.map((week) => {
    const group = store.sessions.filter((s) => s.weekLabel === week);
    const empathy = avg(group.map((s) => s.scores.empathy));
    const clarity = avg(group.map((s) => s.scores.clarity));
    const deescalation = avg(group.map((s) => s.scores.deescalation));
    const resolution = avg(group.map((s) => s.scores.resolution));
    return {
      week,
      sessions: group.length,
      empathy,
      clarity,
      deescalation,
      resolution,
      average: avg([empathy, clarity, deescalation, resolution]),
    };
  });

  const entityComparison: EntityComparison[] = store.entities.map((entity) => {
    const group = store.sessions.filter((s) => s.entityId === entity.id);
    const empathy = avg(group.map((s) => s.scores.empathy));
    const clarity = avg(group.map((s) => s.scores.clarity));
    const deescalation = avg(group.map((s) => s.scores.deescalation));
    const resolution = avg(group.map((s) => s.scores.resolution));
    const alerts = group.filter(
      (s) =>
        isAlertActive(s.defensiveToneProb) || isAlertActive(s.noClearRouteProb)
    ).length;

    return {
      entityId: entity.id,
      slug: entity.slug,
      entityName: entity.name,
      sessions: group.length,
      empathy,
      clarity,
      deescalation,
      resolution,
      average: avg([empathy, clarity, deescalation, resolution]),
      alertRatePercent:
        group.length === 0 ? 0 : Math.round((alerts / group.length) * 100),
    };
  });

  const sortedSessions = [...store.sessions].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const latest = sortedSessions[0] ?? null;

  const totalAlerts = store.sessions.filter(
    (s) =>
      isAlertActive(s.defensiveToneProb) || isAlertActive(s.noClearRouteProb)
  ).length;

  const overallAverage = avg(
    store.sessions.map((s) => computeOverallScore(s.scores))
  );

  // Determinar brecha prioritaria real de las sesiones actuales
  const compKeys: CompetencyKey[] = [
    "empathy",
    "clarity",
    "deescalation",
    "resolution",
  ];
  let worstEntity = entityComparison[0];
  let worstKey: CompetencyKey = "resolution";
  let worstScore = 10;

  for (const ent of entityComparison) {
    for (const key of compKeys) {
      if (ent.sessions > 0 && ent[key] < worstScore) {
        worstScore = ent[key];
        worstKey = key;
        worstEntity = ent;
      }
    }
  }

  const latestEntity = latest
    ? store.entities.find((e) => e.id === latest.entityId)
    : null;
  const latestScenario = latest
    ? store.scenarios.find((s) => s.id === latest.scenarioId)
    : null;

  return {
    generatedAt: new Date().toISOString(),
    source: "mock",
    latestPractice: latest
      ? {
          sessionId: latest.id,
          serverName: latest.serverName,
          entityName: latestEntity?.name ?? "Entidad Distrital",
          scenarioTitle: latestScenario?.title ?? "Práctica de ventanilla",
          overallScore: computeOverallScore(latest.scores),
          evaluationEngine: latest.evaluationEngine,
          hasActiveAlert:
            isAlertActive(latest.defensiveToneProb) ||
            isAlertActive(latest.noClearRouteProb),
          createdAt: latest.createdAt,
        }
      : null,
    kpis: {
      totalSessions: store.sessions.length,
      overallAverage,
      activeEntities: store.entities.length,
      alertRatePercent:
        store.sessions.length === 0
          ? 0
          : Math.round((totalAlerts / store.sessions.length) * 100),
    },
    weeklyEvolution,
    entityComparison,
    priorityGap: {
      competency: worstKey,
      label: COMPETENCY_META[worstKey].label,
      axis: COMPETENCY_META[worstKey].axis,
      averageScore: worstScore,
      entityName: worstEntity?.entityName ?? "Secretaría Distrital del Hábitat",
      recommendation:
        worstKey === "resolution"
          ? "Reforzar confirmación explícita P2.9 al cierre de cada atención para evitar devoluciones y reprocesos."
          : "Reforzar micro-prácticas de 2 minutos enfocadas en lenguaje cotidiano y contención emocional.",
    },
  };
}
