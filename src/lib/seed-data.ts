import type {
  CoachFeedback,
  CompetencyScores,
  Entity,
  EvaluationEngine,
  Scenario,
  TranscriptTurn,
} from "@/lib/schemas";
import { computeOverallScore, isAlertActive } from "@/lib/scoring";

export interface SeedSessionRecord {
  id: string;
  entityId: string;
  scenarioId: string;
  serverName: string;
  weekLabel: "Semana 1" | "Semana 2" | "Semana 3" | "Semana 4";
  daysAgo: number;
  transcript: TranscriptTurn[];
  scores: CompetencyScores;
  defensiveToneProb: number;
  noClearRouteProb: number;
  evaluationEngine: EvaluationEngine;
  feedback: CoachFeedback;
}

export const SEED_ENTITIES: Entity[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    slug: "red-cade",
    name: "Red CADE (SuperCADE)",
    description:
      "Secretaría General — Red de atención presencial multitrámite. Referente operativo en protocolos (96%) y socialización de la Directiva 010 de 2025.",
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    slug: "alcaldias-locales",
    name: "Alcaldías Locales",
    description:
      "Secretaría Distrital de Gobierno — Puntos de atención local priorizados en FT-177 (65% en confirmación P2.9 y 77% en enfoque diferencial).",
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    slug: "secretaria-habitat",
    name: "Secretaría Distrital del Hábitat",
    description:
      "Entidad priorizada en FT-177 (IDSC 59,4%) enfocada en subsidios de vivienda, lenguaje claro y prevención de devoluciones.",
  },
];

export const SEED_SCENARIOS: Scenario[] = [
  {
    id: "22222222-2222-4222-8222-222222222201",
    entityId: "11111111-1111-4111-8111-111111111101",
    title: "Persona mayor con devolución de documentos en SuperCADE",
    tramiteContext:
      "Un adulto mayor llega al módulo de atención del SuperCADE CAD después de que en otra ventanilla le devolvieron una carpeta de solicitud sin explicarle claramente qué documento faltaba ni cómo subsanarlo.",
    citizenPersona:
      "Don Álvaro Restrepo, 72 años, pensionado, cansado de hacer fila desde las 6:30 a. m. y preocupado por perder el turno.",
    initialMessage:
      "Buenos días, sumercé. Ya es la segunda vez que me devuelven estos papeles y nadie me dice con claridad qué es lo que me falta.",
    protocolPoints: [
      "Saludo cordial, trato digno y atención preferencial por ser persona mayor (Manual v3).",
      "Explicar en lenguaje claro el documento exacto que falta sin usar códigos internos.",
      "Confirmar comprensión y siguiente paso concreto antes de despedir (criterio P2.9).",
    ],
    sourceUrl: "https://secretariageneral.gov.co/node/33347/",
  },
  {
    id: "22222222-2222-4222-8222-222222222202",
    entityId: "11111111-1111-4111-8111-111111111101",
    title: "Persona migrante o con discapacidad solicitando ruta de atención",
    tramiteContext:
      "Ciudadana con baja audición y estatus migratorio en regularización solicita orientación sobre inscripción en servicios distritales y teme no ser atendida sin cita previa.",
    citizenPersona:
      "Marisol Peña, 34 años, madre cabeza de hogar, habla pausado y pide que le expliquen paso a paso sin tecnicismos.",
    initialMessage:
      "Disculpe, no escucho bien cuando hablan rápido. ¿Aquí me pueden orientar para radicar mi solicitud sin cita o me toca volver otro día?",
    protocolPoints: [
      "Aplicar enfoque diferencial y ajustes razonables de comunicación clara y pausada.",
      "Evitar exigir requisitos no contemplados o devolver sin verificar ruta disponible.",
      "Entregar resumen verificable y confirmar que la ciudadana comprendió el paso a seguir.",
    ],
    sourceUrl: "https://bogota.gov.co/sdqs/crear-peticion",
  },
  {
    id: "22222222-2222-4222-8222-222222222203",
    entityId: "11111111-1111-4111-8111-111111111102",
    title: "Ciudadano en crisis por demora de respuesta en Alcaldía Local",
    tramiteContext:
      "Ciudadano radica derecho de petición por ocupación indebida del espacio público frente a su negocio y han pasado 18 días hábiles sin respuesta formal según Ley 1755 de 2015.",
    citizenPersona:
      "Jorge Eliécer Mora, 49 años, comerciante de Kennedy, voz alterada y desconfianza hacia las entidades locales.",
    initialMessage:
      "Llevo casi un mes esperando respuesta a mi derecho de petición y aquí nadie responde. ¿Me van a seguir mamando gallo o quién me da la cara?",
    protocolPoints: [
      "Contener la tensión emocional sin ponerse a la defensiva ni culpar a otras áreas.",
      "Consultar estado del radicado y explicar términos reales de Ley 1755 en lenguaje sencillo.",
      "Dar ruta de seguimiento con número de radicado/SDQS y confirmar claridad (P2.9).",
    ],
    sourceUrl: "https://www.gobiernobogota.gov.co/",
  },
  {
    id: "22222222-2222-4222-8222-222222222204",
    entityId: "11111111-1111-4111-8111-111111111102",
    title: "Queja por fila y ping-pong entre ventanillas locales",
    tramiteContext:
      "Vecina de Suba fue remitida tres veces entre ventanilla de correspondencia, inspección y orientación sin recibir competencia institucional clara.",
    citizenPersona:
      "Lucía Sarmiento, 41 años, cuidadora, tiene permiso laboral corto y necesita resolver hoy mismo.",
    initialMessage:
      "Me mandaron del segundo piso para acá y de acá me quieren devolver otra vez. Dígame de una vez si este trámite sí es aquí.",
    protocolPoints: [
      "Validar la molestia causada por la remisión previa y asumir acompañamiento resolutivo.",
      "Verificar competencia exacta antes de redirigir al ciudadano.",
      "Confirmar lugar, horario y documento exacto para evitar un nuevo reproceso.",
    ],
    sourceUrl: "https://www.gobiernobogota.gov.co/",
  },
  {
    id: "22222222-2222-4222-8222-222222222205",
    entityId: "11111111-1111-4111-8111-111111111103",
    title: "Trámite de subsidio de vivienda explicado con tecnicismos en Hábitat",
    tramiteContext:
      "Joven trabajadora independiente consulta por el estado de su postulación al subsidio distrital de vivienda y recibió un correo previo lleno de siglas jurídicas.",
    citizenPersona:
      "Paula Andrea Torres, 29 años, confundida por términos como 'subsanación resolutiva' y 'cierre financiero'.",
    initialMessage:
      "Me llegó un correo diciendo que debo subsanar inconsistencias de cierre financiero antes del acto administrativo, pero yo no entiendo qué papel tengo que traer.",
    protocolPoints: [
      "Traducir siglas y tecnicismos jurídicos a lenguaje cotidiano y cercano (eje Hacer).",
      "Listar paso a paso los soportes necesarios sin abrumar.",
      "Confirmar explícitamente qué entendió la ciudadana y fecha límite real (P2.9).",
    ],
    sourceUrl: "https://www.habitatbogota.gov.co/",
  },
  {
    id: "22222222-2222-4222-8222-222222222206",
    entityId: "11111111-1111-4111-8111-111111111103",
    title: "Ciudadano inconforme en feria territorial de vivienda",
    tramiteContext:
      "Durante una jornada territorial de la Secretaría del Hábitat, un ciudadano reclama porque en redes le dijeron que el subsidio era automático y descubre que debe cumplir requisitos previos.",
    citizenPersona:
      "Héctor Fabio Gómez, 55 años, conductor, frustrado por información errónea recibida por terceros.",
    initialMessage:
      "A mí me dijeron que acá entregaban el bono de una vez y ahora salen con requisitos. ¿Entonces uno pierde el viaje o qué?",
    protocolPoints: [
      "Mantener serenidad, empatía y no desacreditar al ciudadano frente a la fila.",
      "Explicar con transparencia el criterio de acceso y las alternativas disponibles.",
      "Cerrar con ruta concreta de preinscripción y verificar comprensión del ciudadano.",
    ],
    sourceUrl: "https://www.habitatbogota.gov.co/",
  },
  {
    id: "22222222-2222-4222-8222-222222222207",
    entityId: "11111111-1111-4111-8111-111111111102",
    title:
      "Persona campesina o de comunidad étnica solicita orientación en Alcaldía Local",
    tramiteContext:
      "Una lideresa de una vereda de la localidad llega a la Alcaldía Local para preguntar por apoyos y rutas de atención para su comunidad. Recibió información contradictoria por teléfono y teme que la devuelvan a otra sede.",
    citizenPersona:
      "Rosa Elena, 46 años, habitante de zona rural y lideresa comunitaria; habla pausado, pide explicaciones sencillas y necesita una ruta escrita para compartir con su comunidad.",
    initialMessage:
      "Buenos días, vengo de la vereda y me dijeron que aquí podía preguntar por los apoyos para mi comunidad. No sé si este trámite es acá o me toca ir a otra entidad.",
    protocolPoints: [
      "Reconocer el enfoque diferencial, étnico y territorial sin estereotipos ni suposiciones sobre la comunidad (Manual v3).",
      "Verificar la competencia de la entidad y entregar una ruta concreta, sin devolver a la ciudadana sin alternativa.",
      "Confirmar en lenguaje sencillo qué entendió y cómo compartirá la información con su comunidad (P2.9).",
    ],
    sourceUrl: "https://www.gobiernobogota.gov.co/",
  },
];

interface RawSeedBlueprint {
  entityIdx: number;
  scenarioIdx: number;
  serverName: string;
  weekLabel: "Semana 1" | "Semana 2" | "Semana 3" | "Semana 4";
  daysAgo: number;
  scores: CompetencyScores;
  defensiveToneProb: number;
  noClearRouteProb: number;
  engine: EvaluationEngine;
}

// 29 sesiones en 4 semanas: Semana 4 intencionalmente liviana (3 sesiones)
// para que una práctica en vivo durante la demo mueva visiblemente la curva.
const SESSION_BLUEPRINTS: RawSeedBlueprint[] = [
  // Semana 1 (9 sesiones) — línea base con brechas iniciales FT-177
  { entityIdx: 0, scenarioIdx: 0, serverName: "Camila Rojas — Red CADE", weekLabel: "Semana 1", daysAgo: 26, scores: { empathy: 7.4, clarity: 7.2, deescalation: 7.6, resolution: 7.0 }, defensiveToneProb: 0.14, noClearRouteProb: 0.25, engine: "gemini" },
  { entityIdx: 0, scenarioIdx: 1, serverName: "Andrés Mejía — Red CADE", weekLabel: "Semana 1", daysAgo: 25, scores: { empathy: 7.8, clarity: 7.3, deescalation: 7.5, resolution: 7.1 }, defensiveToneProb: 0.12, noClearRouteProb: 0.22, engine: "gemini" },
  { entityIdx: 0, scenarioIdx: 0, serverName: "Natalia Vélez — Red CADE", weekLabel: "Semana 1", daysAgo: 24, scores: { empathy: 7.5, clarity: 7.6, deescalation: 7.4, resolution: 6.9 }, defensiveToneProb: 0.16, noClearRouteProb: 0.30, engine: "gemini" },
  { entityIdx: 1, scenarioIdx: 2, serverName: "Diego Castillo — Alcaldía Kennedy", weekLabel: "Semana 1", daysAgo: 26, scores: { empathy: 5.9, clarity: 6.2, deescalation: 5.5, resolution: 5.2 }, defensiveToneProb: 0.64, noClearRouteProb: 0.68, engine: "gemini" },
  { entityIdx: 1, scenarioIdx: 3, serverName: "Laura Pineda — Alcaldía Suba", weekLabel: "Semana 1", daysAgo: 24, scores: { empathy: 6.4, clarity: 6.0, deescalation: 6.1, resolution: 5.5 }, defensiveToneProb: 0.42, noClearRouteProb: 0.65, engine: "gemini" },
  { entityIdx: 1, scenarioIdx: 2, serverName: "Carlos Niño — Alcaldía Engativá", weekLabel: "Semana 1", daysAgo: 23, scores: { empathy: 6.1, clarity: 6.5, deescalation: 5.8, resolution: 5.7 }, defensiveToneProb: 0.58, noClearRouteProb: 0.54, engine: "gemini" },
  { entityIdx: 2, scenarioIdx: 4, serverName: "Sofía Herrera — Hábitat", weekLabel: "Semana 1", daysAgo: 25, scores: { empathy: 5.8, clarity: 4.8, deescalation: 6.0, resolution: 5.1 }, defensiveToneProb: 0.35, noClearRouteProb: 0.72, engine: "gemini" },
  { entityIdx: 2, scenarioIdx: 5, serverName: "Julián Ortiz — Hábitat", weekLabel: "Semana 1", daysAgo: 23, scores: { empathy: 5.5, clarity: 5.1, deescalation: 5.4, resolution: 4.9 }, defensiveToneProb: 0.62, noClearRouteProb: 0.69, engine: "gemini" },
  { entityIdx: 2, scenarioIdx: 4, serverName: "Tatiana Cruz — Hábitat", weekLabel: "Semana 1", daysAgo: 22, scores: { empathy: 6.0, clarity: 5.3, deescalation: 6.2, resolution: 5.4 }, defensiveToneProb: 0.31, noClearRouteProb: 0.59, engine: "gemini" },

  // Semana 2 (9 sesiones) — mejora progresiva en claridad y contención
  { entityIdx: 0, scenarioIdx: 1, serverName: "Camila Rojas — Red CADE", weekLabel: "Semana 2", daysAgo: 19, scores: { empathy: 8.1, clarity: 7.9, deescalation: 8.0, resolution: 7.6 }, defensiveToneProb: 0.09, noClearRouteProb: 0.18, engine: "gemini" },
  { entityIdx: 0, scenarioIdx: 0, serverName: "Andrés Mejía — Red CADE", weekLabel: "Semana 2", daysAgo: 18, scores: { empathy: 8.3, clarity: 8.0, deescalation: 7.9, resolution: 7.7 }, defensiveToneProb: 0.11, noClearRouteProb: 0.15, engine: "gemini" },
  { entityIdx: 0, scenarioIdx: 1, serverName: "Natalia Vélez — Red CADE", weekLabel: "Semana 2", daysAgo: 16, scores: { empathy: 7.9, clarity: 7.8, deescalation: 8.1, resolution: 7.4 }, defensiveToneProb: 0.10, noClearRouteProb: 0.21, engine: "gemini" },
  { entityIdx: 1, scenarioIdx: 2, serverName: "Diego Castillo — Alcaldía Kennedy", weekLabel: "Semana 2", daysAgo: 19, scores: { empathy: 6.8, clarity: 6.9, deescalation: 6.6, resolution: 6.1 }, defensiveToneProb: 0.38, noClearRouteProb: 0.49, engine: "gemini" },
  { entityIdx: 1, scenarioIdx: 3, serverName: "Laura Pineda — Alcaldía Suba", weekLabel: "Semana 2", daysAgo: 17, scores: { empathy: 7.0, clarity: 6.7, deescalation: 6.9, resolution: 6.2 }, defensiveToneProb: 0.28, noClearRouteProb: 0.61, engine: "gemini" },
  { entityIdx: 1, scenarioIdx: 2, serverName: "Carlos Niño — Alcaldía Engativá", weekLabel: "Semana 2", daysAgo: 15, scores: { empathy: 6.7, clarity: 7.1, deescalation: 6.5, resolution: 6.4 }, defensiveToneProb: 0.34, noClearRouteProb: 0.44, engine: "gemini" },
  { entityIdx: 2, scenarioIdx: 4, serverName: "Sofía Herrera — Hábitat", weekLabel: "Semana 2", daysAgo: 18, scores: { empathy: 6.4, clarity: 5.9, deescalation: 6.6, resolution: 6.0 }, defensiveToneProb: 0.24, noClearRouteProb: 0.55, engine: "gemini" },
  { entityIdx: 2, scenarioIdx: 5, serverName: "Julián Ortiz — Hábitat", weekLabel: "Semana 2", daysAgo: 17, scores: { empathy: 6.2, clarity: 6.0, deescalation: 6.3, resolution: 5.8 }, defensiveToneProb: 0.41, noClearRouteProb: 0.63, engine: "gemini" },
  { entityIdx: 2, scenarioIdx: 4, serverName: "Tatiana Cruz — Hábitat", weekLabel: "Semana 2", daysAgo: 15, scores: { empathy: 6.7, clarity: 6.3, deescalation: 6.8, resolution: 6.1 }, defensiveToneProb: 0.22, noClearRouteProb: 0.47, engine: "gemini" },

  // Semana 3 (8 sesiones) — consolidación de hábito
  { entityIdx: 0, scenarioIdx: 0, serverName: "Camila Rojas — Red CADE", weekLabel: "Semana 3", daysAgo: 12, scores: { empathy: 8.6, clarity: 8.5, deescalation: 8.4, resolution: 8.2 }, defensiveToneProb: 0.06, noClearRouteProb: 0.12, engine: "gemini" },
  { entityIdx: 0, scenarioIdx: 1, serverName: "Andrés Mejía — Red CADE", weekLabel: "Semana 3", daysAgo: 10, scores: { empathy: 8.4, clarity: 8.2, deescalation: 8.5, resolution: 8.0 }, defensiveToneProb: 0.08, noClearRouteProb: 0.14, engine: "gemini" },
  { entityIdx: 1, scenarioIdx: 3, serverName: "Laura Pineda — Alcaldía Suba", weekLabel: "Semana 3", daysAgo: 12, scores: { empathy: 7.4, clarity: 7.3, deescalation: 7.5, resolution: 6.8 }, defensiveToneProb: 0.19, noClearRouteProb: 0.36, engine: "gemini" },
  { entityIdx: 1, scenarioIdx: 2, serverName: "Diego Castillo — Alcaldía Kennedy", weekLabel: "Semana 3", daysAgo: 10, scores: { empathy: 7.2, clarity: 7.4, deescalation: 7.1, resolution: 6.6 }, defensiveToneProb: 0.25, noClearRouteProb: 0.41, engine: "gemini" },
  { entityIdx: 1, scenarioIdx: 3, serverName: "Carlos Niño — Alcaldía Engativá", weekLabel: "Semana 3", daysAgo: 9, scores: { empathy: 7.5, clarity: 7.2, deescalation: 7.3, resolution: 6.9 }, defensiveToneProb: 0.21, noClearRouteProb: 0.33, engine: "gemini" },
  { entityIdx: 2, scenarioIdx: 4, serverName: "Sofía Herrera — Hábitat", weekLabel: "Semana 3", daysAgo: 11, scores: { empathy: 7.0, clarity: 6.8, deescalation: 7.1, resolution: 6.5 }, defensiveToneProb: 0.18, noClearRouteProb: 0.38, engine: "gemini" },
  { entityIdx: 2, scenarioIdx: 5, serverName: "Julián Ortiz — Hábitat", weekLabel: "Semana 3", daysAgo: 9, scores: { empathy: 6.9, clarity: 6.6, deescalation: 7.0, resolution: 6.3 }, defensiveToneProb: 0.27, noClearRouteProb: 0.42, engine: "gemini" },
  { entityIdx: 2, scenarioIdx: 4, serverName: "Tatiana Cruz — Hábitat", weekLabel: "Semana 3", daysAgo: 8, scores: { empathy: 7.2, clarity: 6.9, deescalation: 7.1, resolution: 6.7 }, defensiveToneProb: 0.16, noClearRouteProb: 0.31, engine: "gemini" },

  // Semana 4 (solo 3 sesiones — liviana para mover la gráfica en la demo en vivo)
  { entityIdx: 0, scenarioIdx: 0, serverName: "Camila Rojas — Red CADE", weekLabel: "Semana 4", daysAgo: 3, scores: { empathy: 8.8, clarity: 8.7, deescalation: 8.6, resolution: 8.4 }, defensiveToneProb: 0.05, noClearRouteProb: 0.10, engine: "gemini" },
  { entityIdx: 1, scenarioIdx: 2, serverName: "Diego Castillo — Alcaldía Kennedy", weekLabel: "Semana 4", daysAgo: 2, scores: { empathy: 7.6, clarity: 7.5, deescalation: 7.4, resolution: 7.0 }, defensiveToneProb: 0.17, noClearRouteProb: 0.29, engine: "gemini" },
  { entityIdx: 2, scenarioIdx: 4, serverName: "Sofía Herrera — Hábitat", weekLabel: "Semana 4", daysAgo: 1, scores: { empathy: 7.3, clarity: 7.1, deescalation: 7.2, resolution: 6.8 }, defensiveToneProb: 0.15, noClearRouteProb: 0.27, engine: "gemini" },
];

export function buildSeedSessions(referenceNow = new Date()): SeedSessionRecord[] {
  return SESSION_BLUEPRINTS.map((bp, index) => {
    const entity = SEED_ENTITIES[bp.entityIdx];
    const scenario = SEED_SCENARIOS[bp.scenarioIdx];
    const suffix = String(index + 1).padStart(2, "0");
    const overall = computeOverallScore(bp.scores);
    const hasAlert =
      isAlertActive(bp.defensiveToneProb) || isAlertActive(bp.noClearRouteProb);

    const transcript: TranscriptTurn[] = [
      { role: "citizen", text: scenario.initialMessage },
      {
        role: "server",
        text: "Buenos días, con mucho gusto le reviso su caso aquí mismo para no hacerle perder más tiempo. ¿Me permite ver su soporte por favor?",
      },
      {
        role: "citizen",
        text: "Sí claro, aquí está. Solo necesito saber qué me falta exactamente y cuándo queda listo.",
      },
      {
        role: "server",
        text: "Le falta únicamente la copia legible del documento de soporte y con eso radicamos hoy en ventanilla 3. ¿Le quedó claro este paso o repetimos algún dato?",
      },
    ];

    const feedback: CoachFeedback = {
      summary:
        overall >= 7.5
          ? `Buena contención y lenguaje claro en ${entity.name}; confirma la ruta sin reprocesos.`
          : `Atención respetuosa en ${entity.name}, con oportunidad de reforzar la confirmación final P2.9 y evitar tecnicismos.`,
      comparisons: [
        {
          said: "Con eso radicamos hoy en ventanilla 3.",
          better:
            "Con esa copia radicamos hoy mismo en la ventanilla 3 del primer piso y le entregamos su número de seguimiento. ¿Le queda claro este paso?",
          why: hasAlert
            ? "Evita dejar al ciudadano sin confirmación explícita P2.9."
            : "Da ruta exacta y confirma comprensión antes de cerrar.",
        },
      ],
      microHabit:
        "Cierra cada atención preguntando: '¿Le quedó claro el siguiente paso y dónde reclamar su respuesta?'",
    };

    // Guardamos daysAgo para calcular createdAt determinista en seed y mocks
    void referenceNow;
    return {
      id: `33333333-3333-4333-8333-3333333333${suffix}`,
      entityId: entity.id,
      scenarioId: scenario.id,
      serverName: bp.serverName,
      weekLabel: bp.weekLabel,
      daysAgo: bp.daysAgo,
      transcript,
      scores: bp.scores,
      defensiveToneProb: bp.defensiveToneProb,
      noClearRouteProb: bp.noClearRouteProb,
      evaluationEngine: bp.engine,
      feedback,
    };
  });
}
