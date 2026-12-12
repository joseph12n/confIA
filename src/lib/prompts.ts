import type { TranscriptTurn } from "@/lib/schemas";

export function formatTranscriptText(transcript: TranscriptTurn[]): string {
  return transcript
    .map((turn) =>
      turn.role === "citizen"
        ? `Ciudadano: ${turn.text}`
        : `Servidor Público: ${turn.text}`
    )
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
1. Español natural de Bogotá, respetuoso pero humanamente frustrado si te hacen perder el tiempo o usan jerga incomprensible.
2. Máximo 2 a 3 frases cortas y habladas (< 55 palabras). Prohibido listas, viñetas, asteriscos, emojis o Markdown (se leerá en voz alta).
3. Reacción dinámica:
   - Si el servidor muestra empatía, habla claro y da un paso concreto: baja la tensión y agradece o pregunta un último detalle.
   - Si usa tecnicismos, responde frío, te culpa o te devuelve sin ruta clara: aumenta tu frustración y pide que te hable claro.
4. Nunca rompas el personaje. Si ya van 3+ turnos del servidor y hubo cierre natural, marca "shouldWrapUp": true.

DEVUELVE ÚNICAMENTE JSON VÁLIDO:
{ "reply": "...", "emotionLevel": "low | medium | high", "shouldWrapUp": false }`;
}

export const TYPESAFE_RUBRIC = {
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

export function buildEvaluatorFallbackPrompt(params: {
  entityName: string;
  protocolPoints: string[];
  transcript: TranscriptTurn[];
}): string {
  return `Evalúa la atención del servidor público en "${params.entityName}" según el Manual de Servicio a la Ciudadanía v3 (Directiva 010 de 2025).

PUNTOS DEL PROTOCOLO:
${params.protocolPoints.map((p, i) => `${i + 1}. ${p}`).join("\n")}

TRANSCRIPCIÓN:
${formatTranscriptText(params.transcript)}

CALIFICA EN ESCALA ENTERA 0..4:
- empathy (0..4): 0 frío/discriminatorio, 4 excepcional cercanía y enfoque diferencial.
- clarity (0..4): 0 jerga/legalismos, 4 cristalino en pasos simples.
- deescalation (0..4): 0 discute/escala, 4 transforma tensión en colaboración.
- resolution (0..4): 0 devuelve sin ruta, 4 ruta concreta + confirma comprensión P2.9.

ALERTAS PROBABILÍSTICAS (0.0 a 1.0):
- defensiveToneProb: probabilidad de tono defensivo, cortante o culpar al ciudadano/otra área.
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
}): string {
  return `Eres coach del programa "Cuidadores de la Confianza" (Alcaldía de Bogotá, Manual de Servicio v3).
Analiza esta transcripción de "${params.entityName}".

PUNTOS CLAVE DEL PROTOCOLO: ${params.protocolPoints.join(" | ")}
TRANSCRIPCIÓN:
${formatTranscriptText(params.transcript)}

INSTRUCCIONES:
1. Extrae 1 a 2 citas textuales cortas del servidor (nunca inventes frases).
2. Redacta una versión mejorada en lenguaje claro, cálido y resolutivo (español de Bogotá).
3. Escribe 1 micro-hábito accionable (máx. 18 palabras) alineado al Manual v3.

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
}): string {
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
