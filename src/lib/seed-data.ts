import type {
  CoachFeedback,
  CompetencyScores,
  Entity,
  EvaluationEngine,
  Scenario,
  TranscriptTurn,
} from "@/lib/schemas";
import { scaleRawScore } from "@/lib/scoring";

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
  /** Clave anónima del participante demo: el mismo alias reaparece como hábito. */
  participantKey: string;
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
  {
    id: "22222222-2222-4222-8222-222222222208",
    entityId: "11111111-1111-4111-8111-111111111101",
    title: "Consulta telefónica en Línea 195 por radicado SDQS sin respuesta",
    tramiteContext:
      "En atención telefónica de la Red CADE / Línea 195, una ciudadana consulta por un requerimiento radicado en Bogotá Te Escucha (SDQS) hace 12 días hábiles y teme haberlo perdido porque el portal le mostró un estado técnico confuso.",
    citizenPersona:
      "Nubia Esperanza Gil, 44 años, comerciante de Bosa, conectada por llamada mientras trabaja y preocupada por no entender códigos del sistema.",
    initialMessage:
      "Aló, buenos días. Puse una petición en Bogotá Te Escucha hace casi dos semanas y en internet me sale 'en traslado por competencia'. ¿Eso quiere decir que no me van a responder?",
    protocolPoints: [
      "Saludo telefónico cálido y verificación ágil del número SDQS sin transferir a ciegas.",
      "Traducir el estado interno ('en traslado por competencia') a palabras sencillas y fecha límite real.",
      "Confirmar comprensión auditiva y recordar el canal exacto de seguimiento antes de colgar (P2.9).",
    ],
    sourceUrl: "https://bogota.gov.co/sdqs/crear-peticion",
  },
  {
    id: "22222222-2222-4222-8222-222222222209",
    entityId: "11111111-1111-4111-8111-111111111101",
    title: "Reclamo en hora pico por cita vencida y devolución en cadena en SuperCADE",
    tramiteContext:
      "En hora de máxima afluencia en el SuperCADE Américas, un ciudadano perdió su turno de atención porque en recepción le indicaron mal la fila y ahora exige atención inmediata para no perder el permiso laboral.",
    citizenPersona:
      "Mauricio Beltrán, 51 años, operario de mantenimiento, visiblemente molesto por la demora y escéptico ante respuestas protocolarias.",
    initialMessage:
      "Llevaba una hora esperando donde me dijeron en la entrada y ahora me dicen que el turno ya pasó. ¿Quién me responde por el día de trabajo que perdí?",
    protocolPoints: [
      "Contener la molestia con calma, mirada atenta y cero tono defensivo sin culpar a recepción.",
      "Revisar alternativa de atención en el momento o reagendamiento prioritario concreto en ventanilla.",
      "Confirmar hora exacta, módulo y documento necesario verificando que el ciudadano entendió (P2.9).",
    ],
    sourceUrl: "https://secretariageneral.gov.co/node/33347/",
  },
  {
    id: "22222222-2222-4222-8222-222222222210",
    entityId: "11111111-1111-4111-8111-111111111102",
    title: "Seguimiento virtual a petición vencida por ruido e inspección local",
    tramiteContext:
      "A través del canal virtual de la Alcaldía Local, un residente solicita respuesta por una solicitud de control de ruido comercial radicada hace 22 días hábiles sin notificación formal según Ley 1755.",
    citizenPersona:
      "Fernando Galvis, 39 años, docente que trabaja desde casa, exigente con los tiempos legales y frustrado por respuestas automáticas en chat.",
    initialMessage:
      "Buenas tardes. Por este chat siempre me responden lo mismo, pero mi petición por ruido comercial ya pasó los 15 días hábiles de ley. ¿Qué solución concreta me dan hoy?",
    protocolPoints: [
      "Reconocer la demora en canal virtual con lenguaje cercano y evitar respuestas tipo plantilla automática.",
      "Explicar en términos claros la ruta de inspección local y el seguimiento al radicado sin jerga jurídica.",
      "Entregar paso verificable con número de seguimiento y confirmar claridad en el cierre (P2.9).",
    ],
    sourceUrl: "https://www.gobiernobogota.gov.co/",
  },
  {
    id: "22222222-2222-4222-8222-222222222211",
    entityId: "11111111-1111-4111-8111-111111111103",
    title: "Madre cabeza de hogar consultando requisitos de arriendo solidario en canal virtual",
    tramiteContext:
      "Por canal virtual de atención ciudadana de la Secretaría Distrital del Hábitat, una madre cuidadora pregunta cómo postularse al apoyo temporal de arrendamiento sin ser rechazada por un documento incompleto.",
    citizenPersona:
      "Sandra Milena Rodríguez, 33 años, trabajadora informal y madre cuidadora; se conecta desde celular con poca estabilidad y teme equivocarse al cargar archivos.",
    initialMessage:
      "Hola, buenas tardes. Necesito saber exactamente qué papeles debo subir desde el celular para el apoyo de arriendo porque en la página aparecen muchas palabras difíciles.",
    protocolPoints: [
      "Aplicar enfoque diferencial y lenguaje claro adaptado a consulta virtual desde celular (Manual v3 / SEP 2026).",
      "Listar en máximo 3 pasos cotidianos los documentos requeridos y el formato válido.",
      "Confirmar explícitamente qué entendió la ciudadana y dónde validar si el cargue quedó exitoso (P2.9).",
    ],
    sourceUrl: "https://www.habitatbogota.gov.co/",
  },
  {
    id: "22222222-2222-4222-8222-222222222212",
    entityId: "11111111-1111-4111-8111-111111111103",
    title: "Postulante con rechazo por error de radicación documental exigiendo solución hoy",
    tramiteContext:
      "Un ciudadano llega muy alterado al punto de atención de Hábitat porque su postulación al subsidio apareció rechazada por una certificación bancaria vencida que él afirma haber entregado a tiempo.",
    citizenPersona:
      "Óscar Iván Paredes, 47 años, vigilante, salió de turno nocturno para reclamar y desconfía de que su carpeta se pierda otra vez.",
    initialMessage:
      "Yo traje esa carta del banco hace ocho días y ahora me sale rechazada la postulación. No me salga con que me toca empezar todo de cero porque no es justo.",
    protocolPoints: [
      "Validar el cansancio del ciudadano con empatía y contener la tensión sin responsabilizar al usuario.",
      "Verificar si procede subsanación directa sin reiniciar postulación y explicar el documento exacto con fecha vigente.",
      "Entregar constancia clara de radicabilidad, plazo y confirmar comprensión antes de cerrar (P2.9).",
    ],
    sourceUrl: "https://www.habitatbogota.gov.co/",
  },
];

/**
 * DATOS DE DEMOSTRACIÓN — no son evaluaciones reales.
 *
 * Las 29 sesiones semilla se reportan con motor "mock" para que el tablero nunca las
 * presente como evaluadas por Gemini. Los puntajes se definen en la escala cruda de la
 * rúbrica (enteros 0..4) y se escalan con `scaleRawScore`, igual que una evaluación real:
 * cada competencia solo puede valer 1.0 / 3.3 / 5.5 / 7.8 / 10.0. Así una práctica en
 * vivo durante la demo cae en los mismos valores posibles que la curva semilla.
 *
 * La transcripción y el feedback de cada sesión se eligen según su nivel, para que sean
 * coherentes con los puntajes y las alertas (y el coach cite frases que sí aparecen).
 */

type RawScores = [empathy: number, clarity: number, deescalation: number, resolution: number];

interface RawSeedBlueprint {
  entityIdx: number;
  scenarioIdx: number;
  serverName: string;
  weekLabel: "Semana 1" | "Semana 2" | "Semana 3" | "Semana 4";
  daysAgo: number;
  raw: RawScores;
}

// 29 sesiones en 4 semanas: Semana 4 intencionalmente liviana (3 sesiones)
// para que una práctica en vivo durante la demo mueva visiblemente la curva.
// Perfil por entidad alineado con FT-177: Red CADE alta, Alcaldías y Hábitat con brechas
// en Reaccionar y Solucionar (P2.9) que se cierran semana a semana.
const SESSION_BLUEPRINTS: RawSeedBlueprint[] = [
  // Semana 1 (9 sesiones) — línea base
  { entityIdx: 0, scenarioIdx: 0, serverName: "Camila Rojas — Red CADE", weekLabel: "Semana 1", daysAgo: 26, raw: [3, 3, 3, 2] },
  { entityIdx: 0, scenarioIdx: 1, serverName: "Andrés Mejía — Red CADE", weekLabel: "Semana 1", daysAgo: 25, raw: [3, 3, 3, 3] },
  { entityIdx: 0, scenarioIdx: 0, serverName: "Natalia Vélez — Red CADE", weekLabel: "Semana 1", daysAgo: 24, raw: [3, 3, 3, 2] },
  { entityIdx: 1, scenarioIdx: 2, serverName: "Diego Castillo — Alcaldía Kennedy", weekLabel: "Semana 1", daysAgo: 26, raw: [2, 2, 1, 1] },
  { entityIdx: 1, scenarioIdx: 3, serverName: "Laura Pineda — Alcaldía Suba", weekLabel: "Semana 1", daysAgo: 24, raw: [2, 2, 2, 1] },
  { entityIdx: 1, scenarioIdx: 2, serverName: "Carlos Niño — Alcaldía Engativá", weekLabel: "Semana 1", daysAgo: 23, raw: [2, 2, 1, 2] },
  { entityIdx: 2, scenarioIdx: 4, serverName: "Sofía Herrera — Hábitat", weekLabel: "Semana 1", daysAgo: 25, raw: [2, 1, 2, 1] },
  { entityIdx: 2, scenarioIdx: 5, serverName: "Julián Ortiz — Hábitat", weekLabel: "Semana 1", daysAgo: 23, raw: [2, 2, 1, 1] },
  { entityIdx: 2, scenarioIdx: 4, serverName: "Tatiana Cruz — Hábitat", weekLabel: "Semana 1", daysAgo: 22, raw: [2, 1, 2, 2] },

  // Semana 2 (9 sesiones) — mejora progresiva en claridad y contención
  { entityIdx: 0, scenarioIdx: 1, serverName: "Camila Rojas — Red CADE", weekLabel: "Semana 2", daysAgo: 19, raw: [3, 3, 3, 3] },
  { entityIdx: 0, scenarioIdx: 0, serverName: "Andrés Mejía — Red CADE", weekLabel: "Semana 2", daysAgo: 18, raw: [4, 3, 3, 3] },
  { entityIdx: 0, scenarioIdx: 1, serverName: "Natalia Vélez — Red CADE", weekLabel: "Semana 2", daysAgo: 16, raw: [3, 3, 4, 3] },
  { entityIdx: 1, scenarioIdx: 2, serverName: "Diego Castillo — Alcaldía Kennedy", weekLabel: "Semana 2", daysAgo: 19, raw: [3, 2, 2, 2] },
  { entityIdx: 1, scenarioIdx: 3, serverName: "Laura Pineda — Alcaldía Suba", weekLabel: "Semana 2", daysAgo: 17, raw: [3, 2, 3, 2] },
  { entityIdx: 1, scenarioIdx: 2, serverName: "Carlos Niño — Alcaldía Engativá", weekLabel: "Semana 2", daysAgo: 15, raw: [2, 3, 2, 2] },
  { entityIdx: 2, scenarioIdx: 4, serverName: "Sofía Herrera — Hábitat", weekLabel: "Semana 2", daysAgo: 18, raw: [2, 2, 3, 2] },
  { entityIdx: 2, scenarioIdx: 5, serverName: "Julián Ortiz — Hábitat", weekLabel: "Semana 2", daysAgo: 17, raw: [2, 2, 2, 1] },
  { entityIdx: 2, scenarioIdx: 4, serverName: "Tatiana Cruz — Hábitat", weekLabel: "Semana 2", daysAgo: 15, raw: [3, 2, 2, 2] },

  // Semana 3 (8 sesiones) — consolidación de hábito
  { entityIdx: 0, scenarioIdx: 0, serverName: "Camila Rojas — Red CADE", weekLabel: "Semana 3", daysAgo: 12, raw: [4, 4, 3, 3] },
  { entityIdx: 0, scenarioIdx: 1, serverName: "Andrés Mejía — Red CADE", weekLabel: "Semana 3", daysAgo: 10, raw: [4, 3, 4, 3] },
  { entityIdx: 1, scenarioIdx: 3, serverName: "Laura Pineda — Alcaldía Suba", weekLabel: "Semana 3", daysAgo: 12, raw: [3, 3, 3, 2] },
  { entityIdx: 1, scenarioIdx: 2, serverName: "Diego Castillo — Alcaldía Kennedy", weekLabel: "Semana 3", daysAgo: 10, raw: [3, 3, 2, 2] },
  { entityIdx: 1, scenarioIdx: 3, serverName: "Carlos Niño — Alcaldía Engativá", weekLabel: "Semana 3", daysAgo: 9, raw: [3, 3, 3, 2] },
  { entityIdx: 2, scenarioIdx: 4, serverName: "Sofía Herrera — Hábitat", weekLabel: "Semana 3", daysAgo: 11, raw: [3, 2, 3, 2] },
  { entityIdx: 2, scenarioIdx: 5, serverName: "Julián Ortiz — Hábitat", weekLabel: "Semana 3", daysAgo: 9, raw: [2, 3, 3, 2] },
  { entityIdx: 2, scenarioIdx: 4, serverName: "Tatiana Cruz — Hábitat", weekLabel: "Semana 3", daysAgo: 8, raw: [3, 3, 3, 2] },

  // Semana 4 (solo 3 sesiones — liviana para mover la gráfica en la demo en vivo)
  { entityIdx: 0, scenarioIdx: 0, serverName: "Camila Rojas — Red CADE", weekLabel: "Semana 4", daysAgo: 3, raw: [4, 4, 4, 3] },
  { entityIdx: 1, scenarioIdx: 2, serverName: "Diego Castillo — Alcaldía Kennedy", weekLabel: "Semana 4", daysAgo: 2, raw: [3, 3, 3, 3] },
  { entityIdx: 2, scenarioIdx: 4, serverName: "Sofía Herrera — Hábitat", weekLabel: "Semana 4", daysAgo: 1, raw: [3, 3, 3, 3] },
];

// Probabilidad de alerta coherente con la competencia relacionada (umbral 0.6):
// tono defensivo ↔ Reaccionar (deescalation); sin ruta clara ↔ Solucionar (resolution).
const DEFENSIVE_PROB_BY_RAW = [0.82, 0.68, 0.35, 0.14, 0.05];
const NO_ROUTE_PROB_BY_RAW = [0.88, 0.72, 0.46, 0.18, 0.06];

type Tier = "bajo" | "medio" | "alto";

/** Nivel de la sesión según Solucionar (P2.9), que es lo que define el cierre. */
function tierFor(raw: RawScores): Tier {
  const resolution = raw[3];
  if (resolution <= 1) return "bajo";
  if (resolution === 2) return "medio";
  return "alto";
}

const TIER_SCRIPTS: Record<
  Tier,
  { server1: string; citizen2: string; server2: string; feedback: (entityName: string) => CoachFeedback }
> = {
  bajo: {
    server1: "Eso no lo manejamos en esta ventanilla. Tiene que preguntar en otra dependencia.",
    citizen2: "¿Y entonces a dónde voy? Ya me han mandado de un lado a otro toda la mañana.",
    server2: "Yo no le puedo dar más información, así es el procedimiento. Siga, por favor.",
    feedback: (entityName) => ({
      summary: `En ${entityName} el ciudadano quedó sin ruta y la respuesta sonó defensiva; no hubo confirmación P2.9.`,
      comparisons: [
        {
          said: "Eso no lo manejamos en esta ventanilla. Tiene que preguntar en otra dependencia.",
          better:
            "Entiendo que lo han remitido varias veces. Déjeme verificar ya quién lo atiende y le digo exactamente a dónde ir y qué llevar.",
          why: "Valida la molestia y da ruta concreta.",
        },
        {
          said: "Yo no le puedo dar más información, así es el procedimiento.",
          better:
            "Le explico el paso que sigue en palabras sencillas. ¿Le quedó claro a dónde debe ir o lo repasamos?",
          why: "Evita el tono cortante y confirma comprensión.",
        },
      ],
      microHabit: "Antes de remitir a alguien, verifica la competencia y nombra el lugar exacto.",
    }),
  },
  medio: {
    server1:
      "Buenos días. Su solicitud presenta una inconsistencia documental que debe subsanarse conforme al procedimiento.",
    citizen2: "No le entendí bien eso último. ¿Qué es lo que tengo que traer?",
    server2: "Debe allegar el soporte faltante por el canal de radicación dentro del término establecido.",
    feedback: (entityName) => ({
      summary: `Atención respetuosa en ${entityName}, pero con tecnicismos y sin confirmar que el ciudadano entendió (P2.9).`,
      comparisons: [
        {
          said: "Su solicitud presenta una inconsistencia documental que debe subsanarse conforme al procedimiento.",
          better: "A su carpeta le falta un documento. Le digo cuál es y cómo entregarlo hoy mismo.",
          why: "Cambia jerga por palabras cotidianas.",
        },
        {
          said: "Debe allegar el soporte faltante por el canal de radicación dentro del término establecido.",
          better:
            "Traiga la copia del soporte a la ventanilla 3 antes del viernes. ¿Le quedó claro o lo repasamos?",
          why: "Da lugar y fecha, y confirma comprensión.",
        },
      ],
      microHabit: "Traduce cada término técnico a una frase que entendería un vecino.",
    }),
  },
  alto: {
    server1:
      "Buenos días, entiendo su molestia y con gusto le reviso su caso aquí mismo para que no pierda más tiempo.",
    citizen2: "Bueno, gracias. ¿Qué es exactamente lo que me falta?",
    server2:
      "Le falta solo la copia legible del documento de soporte. La radica hoy en la ventanilla 3 del primer piso y le dan un número para consultar. ¿Le quedó claro el paso o lo repasamos?",
    feedback: (entityName) => ({
      summary: `Buena contención y lenguaje claro en ${entityName}; cerraste con ruta concreta y confirmación P2.9.`,
      comparisons: [
        {
          said: "La radica hoy en la ventanilla 3 del primer piso y le dan un número para consultar.",
          better:
            "La radica hoy en la ventanilla 3 del primer piso; con el número que le entregan puede consultar en línea o por la línea 195.",
          why: "Suma el canal de seguimiento al cierre.",
        },
      ],
      microHabit: "Cierra cada atención preguntando: '¿Le quedó claro el siguiente paso?'",
    }),
  },
};

/**
 * Reparto de participantes del seed, calibrado con el programa real
 * (57 % asiste una sola vez, 28 % llega a 3+): 10 participantes con 1 práctica,
 * 2 con 2 y 5 con 3 → 29 sesiones, 17 participantes, 59 % / 29 %.
 */
const SEED_PARTICIPANT_KEYS: string[] = [
  ...Array.from({ length: 10 }, (_, i) => `seed:p${String(i + 1).padStart(2, "0")}`),
  "seed:r01",
  "seed:r01",
  "seed:r02",
  "seed:r02",
  ...["c01", "c02", "c03", "c04", "c05"].flatMap((k) => [
    `seed:${k}`,
    `seed:${k}`,
    `seed:${k}`,
  ]),
];

export function buildSeedSessions(): SeedSessionRecord[] {
  return SESSION_BLUEPRINTS.map((bp, index) => {
    const entity = SEED_ENTITIES[bp.entityIdx];
    const scenario = SEED_SCENARIOS[bp.scenarioIdx];
    const suffix = String(index + 1).padStart(2, "0");
    const [empathy, clarity, deescalation, resolution] = bp.raw;
    const script = TIER_SCRIPTS[tierFor(bp.raw)];

    const transcript: TranscriptTurn[] = [
      { role: "citizen", text: scenario.initialMessage },
      { role: "server", text: script.server1 },
      { role: "citizen", text: script.citizen2 },
      { role: "server", text: script.server2 },
    ];

    return {
      id: `33333333-3333-4333-8333-3333333333${suffix}`,
      entityId: entity.id,
      scenarioId: scenario.id,
      serverName: bp.serverName,
      weekLabel: bp.weekLabel,
      daysAgo: bp.daysAgo,
      transcript,
      scores: {
        empathy: scaleRawScore(empathy),
        clarity: scaleRawScore(clarity),
        deescalation: scaleRawScore(deescalation),
        resolution: scaleRawScore(resolution),
      },
      defensiveToneProb: DEFENSIVE_PROB_BY_RAW[deescalation],
      noClearRouteProb: NO_ROUTE_PROB_BY_RAW[resolution],
      evaluationEngine: "mock" satisfies EvaluationEngine,
      participantKey: SEED_PARTICIPANT_KEYS[index % SEED_PARTICIPANT_KEYS.length],
      feedback: script.feedback(entity.name),
    };
  });
}
