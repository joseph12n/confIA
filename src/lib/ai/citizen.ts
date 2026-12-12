import { callGeminiJson } from "@/lib/ai/gemini-client";
import { buildCitizenPrompt, formatTranscriptText } from "@/lib/prompts";
import {
  ChatResponseSchema,
  type ChatResponse,
  type TranscriptTurn,
} from "@/lib/schemas";

/**
 * Propiedad de Juan Manuel (#5): genera el siguiente turno del ciudadano bogotano
 * usando Gemini API + Zod. Retorna null si no hay GEMINI_API_KEY para usar mock local.
 */
export async function generateCitizenTurn(params: {
  entityName: string;
  tramiteContext: string;
  citizenPersona: string;
  transcript: TranscriptTurn[];
}): Promise<ChatResponse | null> {
  const serverTurnsCount = params.transcript.filter(
    (t) => t.role === "server"
  ).length;

  return callGeminiJson({
    systemInstruction: buildCitizenPrompt({
      entityName: params.entityName,
      tramiteContext: params.tramiteContext,
      citizenPersona: params.citizenPersona,
    }),
    userPrompt: `Turnos previos del servidor: ${serverTurnsCount}.\nHISTORIAL DE CONVERSACIÓN:\n${formatTranscriptText(
      params.transcript
    )}\n\nResponde ahora como el ciudadano en máximo 2-3 frases habladas (< 55 palabras) en JSON válido.`,
    schema: ChatResponseSchema,
    temperature: 0.45,
  });
}
