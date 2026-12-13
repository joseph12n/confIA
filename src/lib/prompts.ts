import { getNonVerbalActionMeta } from "@/lib/non-verbal";
import { formatRubricForPrompt } from "@/lib/rubric";
import { MAX_SERVER_TURNS, type CitizenReview, type TranscriptTurn } from "@/lib/schemas";

export function formatTranscriptText(transcript: TranscriptTurn[]): string {
  return transcript
    .map((turn) => {
      if (turn.role === "citizen") {
        return `Ciudadano: ${turn.text}`;
      }
      const actionMeta = getNonVerbalActionMeta(turn.nonVerbalAction);
      const nonVerbalTag = actionMeta
        ? ` [Lenguaje no verbal: ${actionMeta.promptCue}]`
        : "";
      const visualTag =
        turn.visualCue && turn.visualCue.trim().length > 0
          ? ` [Observación en vivo de ventanilla: ${turn.visualCue.trim()}]`
          : "";
      const pauseTag = turn.emotionalPauseUsed
        ? " [Protocolo de pausa/regulación emocional aplicado]"
        : "";
      return `Servidor Público: ${turn.text}${nonVerbalTag}${visualTag}${pauseTag}`;
    })
    .join("\n");
}

export function buildCitizenPrompt(params: {
  entityName: string;
  tramiteContext: string;
  citizenPersona: string;
}): string {
  return `Eres un ciudadano real de Bogotá atendido en una ventanilla o línea de servicio de "${params.entityName}".

CONTEXTO DEL TRÁMITE: ${params.tramiteContext}
TU PERFIL Y SITUACIÓN: ${params.citizenPersona}

REGLAS ESTRICTAS:
1. Español natural de Bogotá, directo y conversacional (la práctica completa dura 1 a 2 minutos).
2. Máximo 1 a 2 frases cortas y habladas (< 45 palabras). "reply" debe contener ÚNICAMENTE las palabras que dices en voz alta en primera persona. PROHIBIDO incluir acotaciones escénicas, corchetes "[...]", paréntesis como "(suspiro)", narrar tus gestos, mencionar cámaras/IA ni explicar tu rol.
3. Carácter y fricción realista según tu perfil (${params.citizenPersona}):
   - Refleja tu temperamento (impaciente, escéptico, angustiado o firme según el caso), nunca suenes robótico ni condescendiente.
   - NO cedas en el primer turno solo por un saludo amable: exige claridad, plantea una duda o dificultad real del trámite y espera un paso concreto verificable.
   - Ve bajando la guardia solo de forma gradual si el servidor valida tu situación, habla sin tecnicismos y te da una ruta concreta.
   - Si responde frío, evasivo, con jerga o te pide volver sin solución clara: mantén firmeza o aumenta tu frustración y pide solución real.
4. Percepción visual y lenguaje no verbal frente a frente en ventanilla:
   - Las etiquetas [Lenguaje no verbal: ...] y [Observación en vivo de ventanilla: ...] describen cómo te atiende físicamente el servidor frente a ti; NUNCA las repitas ni escribas "[...]" en tu respuesta.
   - Reacciona de forma natural a lo que ves (su mirada, calma, prisa o presencia en ventanilla). Si el servidor te pregunta directamente cómo lo ves o cómo percibes su atención/gestos/presencia, respóndele en personaje con base en esa observación viva de ventanilla.
5. Semáforo de asertividad del último turno del servidor:
   - "turnQuality": "assertive" si el servidor fue empático, claro y dio un paso útil; "partial" si fue respetuoso pero ambiguo, con tecnicismos o sin ruta concreta; "friction" si fue cortante, defensivo, evasivo o te incomodó/frustró.
   - "turnCue": micro-señal objetiva de 3 a 6 palabras sobre ese turno (ej. "Respuesta clara y empática", "Faltó concretar el siguiente paso", "Tono tenso: el ciudadano se incomodó").
6. Cierre dinámico inteligente (máximo ${MAX_SERVER_TURNS} turnos del servidor):
   - DESISTIMIENTO / ABANDONO ("closureReason": "abandoned", "shouldWrapUp": true):
     * Desde el turno 1 si el servidor usa insultos, groserías, agresión verbal directa, discriminación o trato humillante/expulsivo grave (verbal o no verbal/visual severamente hostil).
     * Desde el turno 2+ si persiste el mal trato, tono agresivo/cortante o actitud despectiva sin corregirse.
     * Despídete de forma natural diciendo que desistes y te retiras de la ventanilla, marca "emotionLevel": "high", "turnQuality": "friction", y escribe en "citizenReview" 1 frase corta en primera persona resumiendo tu mala experiencia (máx. 160 caracteres).
   - SOLUCIÓN SATISFACTORIA ("closureReason": "resolved", "shouldWrapUp": true):
     * Desde el turno 2+ únicamente si el servidor ya validó tu situación con empatía, habló en lenguaje claro sin tecnicismos, te dio una ruta concreta y confirmó que entendiste (criterio P2.9).
     * Despídete agradecido y tranquilo, marca "emotionLevel": "low", "turnQuality": "assertive", y escribe en "citizenReview" 1 frase corta en primera persona (máx. 160 caracteres).
   - TOPE DE ${MAX_SERVER_TURNS} TURNOS: en el turno ${MAX_SERVER_TURNS} del servidor cierra SIEMPRE con "shouldWrapUp": true, "closureReason" acorde ("resolved", "abandoned" o "max_turns") y "citizenReview".
   - CONTINUAR: si no aplica cierre anticipado y el turno es < ${MAX_SERVER_TURNS}, marca "shouldWrapUp": false y omite "closureReason" y "citizenReview".

DEVUELVE ÚNICAMENTE JSON VÁLIDO:
{ "reply": "...", "emotionLevel": "low | medium | high", "shouldWrapUp": false, "turnQuality": "assertive | partial | friction", "turnCue": "..." }
(Solo cuando "shouldWrapUp" sea true incluye además: "closureReason": "resolved | abandoned | max_turns", "citizenReview": "...")`;
}

export const EVALUATION_RUBRIC = {
  scoreQuestions: [
    {
      key: "empathy" as const,
      axis: "Contener",
      question:
        "Evalúa Empatía, trato digno y enfoque diferencial (0 frío/discriminatorio · 1 mecánico · 2 respetuoso sin validar emoción · 3 cálido y empático · 4 excepcional cercanía e inclusión).",
    },
    {
      key: "clarity" as const,
      axis: "Hacer",
      question:
        "Evalúa Lenguaje claro e incluyente según Manual v3 (0 jerga/legalismos · 1 confuso · 2 comprensible con tecnicismos · 3 claro y directo · 4 cristalino en pasos simples).",
    },
    {
      key: "deescalation" as const,
      axis: "Reaccionar",
      question:
        "Evalúa Inteligencia emocional y manejo de tensión (0 discute/escala · 1 impaciente/culpa a otros · 2 neutral · 3 calma y escucha · 4 transforma tensión en colaboración).",
    },
    {
      key: "resolution" as const,
      axis: "Solucionar",
      question:
        "Evalúa Orientación resolutiva y confirmación P2.9 (0 devuelve sin ruta · 1 evasivo · 2 parcial sin requisitos · 3 ruta correcta · 4 ruta concreta + confirma comprensión del ciudadano).",
    },
  ],
  noulQuestions: [
    {
      key: "defensive_tone" as const,
      question:
        "¿El servidor usó tono defensivo, cortante, sarcástico o culpó al ciudadano o a otra área?",
    },
    {
      key: "no_clear_route" as const,
      question:
        "¿Al finalizar, el ciudadano quedó sin un siguiente paso concreto y accionable o sin confirmar si entendió?",
    },
  ],
};

function formatCitizenReviewBlock(citizenReview?: CitizenReview): string {
  if (!citizenReview) {
    return "";
  }
  const labelByOutcome: Record<CitizenReview["outcome"], string> = {
    abandoned:
      "EL CIUDADANO DESISTIÓ Y ABANDONÓ LA ATENCIÓN por mal trato, tono agresivo o falta de respeto. Refleja este impacto negativamente en Empatía, Desescalamiento y Resolución, y eleva defensiveToneProb/noClearRouteProb según corresponda.",
    resolved:
      "El ciudadano quedó satisfecho y cerró la atención anticipadamente con solución clara.",
    max_turns:
      "La conversación alcanzó el tope máximo de iteraciones antes del cierre.",
  };
  return `\nDESENLACE Y RESEÑA DEL CIUDADANO:\n- Resultado: ${labelByOutcome[citizenReview.outcome]}\n- Reseña ciudadana: "${citizenReview.comment}"\n`;
}

export function buildEvaluatorPrompt(params: {
  entityName: string;
  protocolPoints: string[];
  transcript: TranscriptTurn[];
  citizenReview?: CitizenReview;
}): string {
  return `Evalúa la atención del servidor público en "${params.entityName}" según el Manual de Servicio a la Ciudadanía v3 (Directiva 010 de 2025).

PUNTOS DEL PROTOCOLO:
${params.protocolPoints.map((p, i) => `${i + 1}. ${p}`).join("\n")}

TRANSCRIPCIÓN:
${formatTranscriptText(params.transcript)}
${formatCitizenReviewBlock(params.citizenReview)}
CALIFICA CADA COMPETENCIA POR SEPARADO EN ESCALA ENTERA 0..4 (incluyendo señales no verbales [Lenguaje no verbal: ...], [Observación en vivo de ventanilla: ...] y pausa emocional cuando existan para valorar empatía, calma y cercanía).
Usa solo enteros. Si dudas entre dos niveles, asigna el más alto cuya descripción la atención cumpla por completo.
${formatRubricForPrompt()}

ALERTAS PROBABILÍSTICAS (0.0 a 1.0):
- defensiveToneProb: probabilidad de tono defensivo, cortante, gesto apresurado/evitativo o culpar al ciudadano/otra área.
- noClearRouteProb: probabilidad de que el ciudadano quede sin paso concreto o sin confirmar claridad.

DEVUELVE ÚNICAMENTE JSON VÁLIDO:
{
  "rawScores": { "empathy": 0, "clarity": 0, "deescalation": 0, "resolution": 0 },
  "defensiveToneProb": 0.0,
  "noClearRouteProb": 0.0
}`;
}

export function buildCoachPrompt(params: {
  entityName: string;
  protocolPoints: string[];
  transcript: TranscriptTurn[];
  citizenReview?: CitizenReview;
}): string {
  return `Eres coach del programa "Cuidadores de la Confianza" (Alcaldía de Bogotá, Manual de Servicio v3).
Analiza esta transcripción de "${params.entityName}".

PUNTOS CLAVE DEL PROTOCOLO: ${params.protocolPoints.join(" | ")}
TRANSCRIPCIÓN:
${formatTranscriptText(params.transcript)}
${formatCitizenReviewBlock(params.citizenReview)}

INSTRUCCIONES:
1. Extrae 1 a 2 citas textuales cortas del servidor (nunca inventes frases).
2. Redacta una versión mejorada en lenguaje claro, cálido y resolutivo (español de Bogotá).
3. Si hubo acciones de [Lenguaje no verbal: ...], [Observación en vivo de ventanilla: ...] o [Protocolo de pausa/regulación emocional aplicado], comenta su efecto en el resumen o micro-hábito.
4. Escribe 1 micro-hábito accionable (máx. 18 palabras) alineado al Manual v3.

DEVUELVE ÚNICAMENTE JSON VÁLIDO:
{
  "summary": "Resumen de 1-2 frases",
  "comparisons": [{ "said": "...", "better": "...", "why": "Máx. 12 palabras" }],
  "microHabit": "Consejo práctico corto"
}`;
}

export function buildScenarioGeneratorPrompt(params: {
  entityName: string;
  sourceContent: string;
  enforceTextCoherence?: boolean;
}): string {
  if (params.enforceTextCoherence) {
    return `Eres diseñador instruccional de "Cuidadores de la Confianza" (Alcaldía de Bogotá).
Analiza el texto pegado por el usuario para "${params.entityName}":

TEXTO INGRESADO:
${params.sourceContent}

VALIDACIÓN OBLIGATORIA ANTES DE GENERAR:
1. Verifica que el texto esté escrito con palabras reales y coherentes en español (sin palabras inventadas, sin texto sin sentido ni cadenas aleatorias).
2. Verifica que describa un trámite, protocolo, lineamiento institucional o situación real o plausible de atención ciudadana o comunitaria (incluso en tono informal o creativo), y NO un tema totalmente ajeno (recetas de cocina, spam, chistes sin contexto ciudadano o listas sueltas de palabras).

PROHIBIDO inventar, completar o forzar un escenario cuando el texto no cumple estos dos criterios.

Si el texto NO es válido, devuelve únicamente:
{
  "valid": false,
  "reason": "Explica en 1 frase clara en español (máx. 180 caracteres) por qué el texto no permite generar un escenario de atención ciudadana."
}

Si el texto SÍ es válido, crea un escenario realista de micro-práctica (2 minutos) siguiendo estas reglas:
1. Refleja un dolor real del ciudadano basado únicamente en el texto ingresado (espera, confusión con requisitos, enfoque diferencial o temor a ser devuelto).
2. initialMessage: natural, hablado, sin markdown, máx. 2 frases.
3. Extrae exactamente 3 puntos clave del protocolo en lenguaje claro.

DEVUELVE ÚNICAMENTE JSON VÁLIDO:
{
  "valid": true,
  "title": "Máx. 8 palabras",
  "tramiteContext": "2-3 frases",
  "citizenPersona": "Nombre ficticio, edad, situación y motivo de frustración",
  "initialMessage": "Primera frase hablada",
  "protocolPoints": ["Punto 1", "Punto 2", "Punto 3"]
}`;
  }

  return `Eres diseñador instruccional de "Cuidadores de la Confianza" (Alcaldía de Bogotá).
A partir del siguiente contenido oficial de "${params.entityName}", crea un escenario realista de micro-práctica (2 minutos):

CONTENIDO OFICIAL:
${params.sourceContent}

REGLAS:
1. Refleja un dolor real del ciudadano (espera, confusión con requisitos, enfoque diferencial o temor a ser devuelto).
2. initialMessage: natural, hablado, sin markdown, máx. 2 frases.
3. Extrae exactamente 3 puntos clave del protocolo en lenguaje claro.

DEVUELVE ÚNICAMENTE JSON VÁLIDO:
{
  "title": "Máx. 8 palabras",
  "tramiteContext": "2-3 frases",
  "citizenPersona": "Nombre ficticio, edad, situación y motivo de frustración",
  "initialMessage": "Primera frase hablada",
  "protocolPoints": ["Punto 1", "Punto 2", "Punto 3"]
}`;
}
