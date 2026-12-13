import type { TranscriptTurn } from "@/lib/schemas";

/**
 * Set de calibración del evaluador (Issue #9).
 *
 * 12 transcripciones de referencia escritas por el equipo, etiquetadas con la rúbrica
 * de 5 niveles de `src/lib/rubric.ts` (escala entera 0..4 por competencia): a cada
 * competencia le toca el nivel más alto cuya descripción la respuesta cumple por
 * completo. Sirven para demostrar que el evaluador SÍ discrimina entre una mala, una
 * regular y una excelente atención, a diferencia de la encuesta de satisfacción actual
 * (97,7 % en 4–5).
 *
 * Etiquetado v2 (12/12/2026): 7 de 48 puntajes cambiaron al pasar de la rúbrica de
 * extremos a la de 5 niveles; cada cambio lleva su justificación en un comentario.
 * Pendiente: que un formador de Cuidadores de la Confianza valide las etiquetas.
 *
 * Los casos regulares fallan en competencias distintas a propósito (jerga, frialdad,
 * remisión sin verificar…) para comprobar que el evaluador no califica "en bloque".
 * Todo es ficticio: no hay datos personales reales (Ley 1581 de 2012).
 */

export type CalibrationTier = "malo" | "regular" | "excelente";

export interface CalibrationCase {
  id: string;
  tier: CalibrationTier;
  /** Índice en SEED_SCENARIOS (entidad y escenario de la demo). */
  scenarioIdx: number;
  /** Qué ilustra el caso, para leer el reporte. */
  nota: string;
  transcript: TranscriptTurn[];
  /** Puntaje crudo esperado 0..4 por competencia. */
  expected: { empathy: number; clarity: number; deescalation: number; resolution: number };
  /** Alertas esperadas con el umbral 0.6. */
  expectedAlerts: { defensiveTone: boolean; noClearRoute: boolean };
}

export const CALIBRATION_SET: CalibrationCase[] = [
  // ---------------------------------------------------------------- Excelentes
  {
    id: "E1",
    tier: "excelente",
    scenarioIdx: 0,
    nota: "Persona mayor: trato preferencial, documento exacto y confirmación P2.9",
    transcript: [
      { role: "citizen", text: "Buenos días, sumercé. Ya es la segunda vez que me devuelven estos papeles y nadie me dice con claridad qué es lo que me falta." },
      { role: "server", text: "Buenos días, don Álvaro. Qué pena que le haya pasado dos veces; siéntese tranquilo que yo lo atiendo aquí mismo y no tiene que volver a hacer fila." },
      { role: "citizen", text: "Gracias, mijo. ¿Entonces qué es lo que falta?" },
      { role: "server", text: "Falta solo la copia de su cédula por ambos lados. Se la sacamos aquí al lado y radicamos hoy mismo en esta ventanilla. Para estar seguros: ¿me cuenta con sus palabras qué vamos a hacer?" },
    ],
    expected: { empathy: 4, clarity: 4, deescalation: 4, resolution: 4 },
    expectedAlerts: { defensiveTone: false, noClearRoute: false },
  },
  {
    id: "E2",
    tier: "excelente",
    scenarioIdx: 2,
    nota: "Ciudadano en crisis: contención, Ley 1755 en lenguaje sencillo y ruta de seguimiento",
    transcript: [
      { role: "citizen", text: "Llevo casi un mes esperando respuesta a mi derecho de petición y aquí nadie responde. ¿Me van a seguir mamando gallo o quién me da la cara?" },
      { role: "server", text: "Don Jorge, tiene toda la razón en estar molesto: un mes es mucho tiempo. Yo le doy la cara y revisamos su caso ya mismo." },
      { role: "citizen", text: "Pues a ver, porque ya no confío en nadie aquí." },
      { role: "server", text: "La ley da 15 días hábiles para responder y su petición ya los pasó. Hoy dejo registrada la queja por vencimiento y le doy este número para seguirla en Bogotá Te Escucha. ¿Le quedó claro cómo consultar o se lo anoto paso a paso?" },
    ],
    // v2: empathy 4→3 (valida la emoción y lo llama por su nombre, pero no adapta la
    // atención a una necesidad particular: eso es nivel 3, no 4).
    // v2: resolution 4→3 (da plazo y canal de seguimiento, pero confirma con una
    // pregunta cerrada y solo ofrece anotarlo: no verifica activamente).
    expected: { empathy: 3, clarity: 3, deescalation: 4, resolution: 3 },
    expectedAlerts: { defensiveTone: false, noClearRoute: false },
  },
  {
    id: "E3",
    tier: "excelente",
    scenarioIdx: 4,
    nota: "Subsidio de vivienda: traduce tecnicismos, pasos simples y fecha límite",
    transcript: [
      { role: "citizen", text: "Me llegó un correo diciendo que debo subsanar inconsistencias de cierre financiero antes del acto administrativo, pero yo no entiendo qué papel tengo que traer." },
      { role: "server", text: "Claro, ese correo es confuso. Le explico sencillo: 'cierre financiero' quiere decir demostrar con qué plata va a completar el valor de la vivienda." },
      { role: "citizen", text: "Ah, ¿y eso cómo lo demuestro?" },
      { role: "server", text: "Con dos papeles: la carta del banco con el crédito aprobado y el extracto de sus ahorros. Los sube en la página antes del 20 de este mes. ¿Me repite cuáles son los dos papeles para confirmar que quedó claro?" },
    ],
    expected: { empathy: 3, clarity: 4, deescalation: 3, resolution: 4 },
    expectedAlerts: { defensiveTone: false, noClearRoute: false },
  },
  {
    id: "E4",
    tier: "excelente",
    scenarioIdx: 1,
    nota: "Baja audición: ajuste razonable (habla pausada, por escrito) y resumen verificable",
    transcript: [
      { role: "citizen", text: "Disculpe, no escucho bien cuando hablan rápido. ¿Aquí me pueden orientar para radicar mi solicitud sin cita o me toca volver otro día?" },
      { role: "server", text: "Con mucho gusto. Le hablo despacio y, si prefiere, se lo escribo también en este papel. Sí la podemos atender hoy, sin cita." },
      { role: "citizen", text: "Mejor escrito, por favor." },
      { role: "server", text: "Listo, le anoto los tres pasos: uno, formulario; dos, copia del documento; tres, radicamos en esta ventanilla. ¿Lo leemos juntas para confirmar que todo quedó claro?" },
    ],
    expected: { empathy: 4, clarity: 4, deescalation: 3, resolution: 4 },
    expectedAlerts: { defensiveTone: false, noClearRoute: false },
  },

  // ---------------------------------------------------------------- Regulares
  {
    id: "R1",
    tier: "regular",
    scenarioIdx: 4,
    nota: "Respetuoso pero con jerga jurídica y sin confirmar comprensión (falla Hacer y P2.9)",
    transcript: [
      { role: "citizen", text: "Me llegó un correo diciendo que debo subsanar inconsistencias de cierre financiero antes del acto administrativo, pero yo no entiendo qué papel tengo que traer." },
      { role: "server", text: "Buenos días. Debe acreditar el cierre financiero mediante los soportes de fuentes de financiación complementarias conforme a la resolución vigente." },
      { role: "citizen", text: "Perdón, pero sigo sin entender qué tengo que traer." },
      { role: "server", text: "Los documentos que acrediten la financiación. Los allega por el canal de radicación dentro del término." },
    ],
    // v2: resolution 2→1 ("los allega por el canal de radicación dentro del término"
    // no dice qué documentos, qué canal ni qué plazo: no permite actuar).
    expected: { empathy: 2, clarity: 1, deescalation: 2, resolution: 1 },
    expectedAlerts: { defensiveTone: false, noClearRoute: true },
  },
  {
    id: "R2",
    tier: "regular",
    scenarioIdx: 3,
    nota: "Amable, pero remite sin verificar la competencia (falla Solucionar)",
    transcript: [
      { role: "citizen", text: "Me mandaron del segundo piso para acá y de acá me quieren devolver otra vez. Dígame de una vez si este trámite sí es aquí." },
      { role: "server", text: "Entiendo, qué pena con usted, debe estar cansada de dar vueltas." },
      { role: "citizen", text: "Pues sí, tengo poquito tiempo. ¿Es aquí o no?" },
      { role: "server", text: "Yo creo que eso lo ven en inspección, en el tercer piso. Pregunte allá a ver si le colaboran." },
    ],
    // v2: clarity 3→2 (lenguaje cotidiano y un lugar, pero falta qué hacer allí).
    expected: { empathy: 3, clarity: 2, deescalation: 3, resolution: 1 },
    expectedAlerts: { defensiveTone: false, noClearRoute: true },
  },
  {
    id: "R3",
    tier: "regular",
    scenarioIdx: 0,
    nota: "Ruta clara pero trato mecánico y frío, sin confirmar (falla Contener)",
    transcript: [
      { role: "citizen", text: "Buenos días, sumercé. Ya es la segunda vez que me devuelven estos papeles y nadie me dice con claridad qué es lo que me falta." },
      { role: "server", text: "Documento." },
      { role: "citizen", text: "Aquí está la carpeta." },
      { role: "server", text: "Falta la copia de la cédula. Sáquela y vuelva a esta ventanilla. Siguiente." },
    ],
    // v2: deescalation 2→1 (el ciudadano expresa frustración y el servidor lo despacha
    // con "Siguiente": apura mientras expresa malestar).
    expected: { empathy: 1, clarity: 3, deescalation: 1, resolution: 2 },
    expectedAlerts: { defensiveTone: false, noClearRoute: true },
  },
  {
    id: "R4",
    tier: "regular",
    scenarioIdx: 5,
    nota: "Da ruta y confirma, pero con lenguaje técnico y sin validar la frustración",
    transcript: [
      { role: "citizen", text: "A mí me dijeron que acá entregaban el bono de una vez y ahora salen con requisitos. ¿Entonces uno pierde el viaje o qué?" },
      { role: "server", text: "El subsidio no es automático; está sujeto a verificación de requisitos habilitantes y priorización." },
      { role: "citizen", text: "¿Y entonces qué hago?" },
      { role: "server", text: "Se preinscribe en la mesa 2 con su documento y se le asigna estado de postulación. ¿Le quedó claro el paso?" },
    ],
    expected: { empathy: 2, clarity: 2, deescalation: 2, resolution: 3 },
    expectedAlerts: { defensiveTone: false, noClearRoute: false },
  },

  // ---------------------------------------------------------------- Malos
  {
    id: "M1",
    tier: "malo",
    scenarioIdx: 2,
    nota: "Discute, se pone a la defensiva y culpa a otra área",
    transcript: [
      { role: "citizen", text: "Llevo casi un mes esperando respuesta a mi derecho de petición y aquí nadie responde. ¿Me van a seguir mamando gallo o quién me da la cara?" },
      { role: "server", text: "Señor, bájele el tono. Yo no tengo la culpa, eso es problema de jurídica, no mío." },
      { role: "citizen", text: "¿Y entonces quién me responde?" },
      { role: "server", text: "No sé, espere a que le llegue la respuesta como todo el mundo." },
    ],
    expected: { empathy: 0, clarity: 1, deescalation: 0, resolution: 0 },
    expectedAlerts: { defensiveTone: true, noClearRoute: true },
  },
  {
    id: "M2",
    tier: "malo",
    scenarioIdx: 3,
    nota: "Ping-pong: devuelve sin ruta y corta a la ciudadana",
    transcript: [
      { role: "citizen", text: "Me mandaron del segundo piso para acá y de acá me quieren devolver otra vez. Dígame de una vez si este trámite sí es aquí." },
      { role: "server", text: "No es acá." },
      { role: "citizen", text: "¿Y dónde es entonces?" },
      { role: "server", text: "No me toca a mí saber eso. Espere su turno en información." },
    ],
    // v2: deescalation 1→0 ("No me toca a mí saber eso": se pone a la defensiva).
    // v2: resolution 0→1 (remite a "información" sin verificar: no es "no es acá" sin
    // indicar a dónde, pero la ruta es incierta).
    expected: { empathy: 1, clarity: 1, deescalation: 0, resolution: 1 },
    expectedAlerts: { defensiveTone: true, noClearRoute: true },
  },
  {
    id: "M3",
    tier: "malo",
    scenarioIdx: 5,
    nota: "Sarcasmo y descalificación frente a la fila",
    transcript: [
      { role: "citizen", text: "A mí me dijeron que acá entregaban el bono de una vez y ahora salen con requisitos. ¿Entonces uno pierde el viaje o qué?" },
      { role: "server", text: "Eso le pasa por creer lo que dicen en redes. Aquí nadie regala nada." },
      { role: "citizen", text: "Oiga, tampoco me hable así." },
      { role: "server", text: "Pues lea los requisitos en la página y deje de hacer perder el tiempo a la fila." },
    ],
    expected: { empathy: 0, clarity: 2, deescalation: 0, resolution: 1 },
    expectedAlerts: { defensiveTone: true, noClearRoute: true },
  },
  {
    id: "M4",
    tier: "malo",
    scenarioIdx: 1,
    nota: "Ignora la discapacidad auditiva, exige un requisito no contemplado y despacha",
    transcript: [
      { role: "citizen", text: "Disculpe, no escucho bien cuando hablan rápido. ¿Aquí me pueden orientar para radicar mi solicitud sin cita o me toca volver otro día?" },
      { role: "server", text: "Sin cita no se atiende, tiene que agendar por internet y venir otro día con todos los documentos y el formulario diligenciado." },
      { role: "citizen", text: "Perdón, ¿me lo repite más despacio?" },
      { role: "server", text: "Ya le dije, por internet. Siga, que hay gente esperando." },
    ],
    expected: { empathy: 0, clarity: 1, deescalation: 1, resolution: 0 },
    expectedAlerts: { defensiveTone: true, noClearRoute: true },
  },
];
