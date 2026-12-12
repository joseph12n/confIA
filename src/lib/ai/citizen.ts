import { callGeminiJson } from "@/lib/ai/gemini-client";
import { buildCitizenPrompt, formatTranscriptText } from "@/lib/prompts";
import {
  ChatResponseSchema,
  type ChatResponse,
  type TranscriptTurn,
} from "@/lib/schemas";

export const MAX_CITIZEN_REPLY_WORDS = 55;
export const MIN_SERVER_TURNS_FOR_WRAP_UP = 3;

const LINK_PATTERN = /\[([^\]]+)\]\([^)]*\)/g;
const MARKDOWN_PATTERN = /[`*_~#>]+/g;
const BULLET_PATTERN = /(^|\s)[-•]\s+/g;
const EMOJI_PATTERN =
  /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D\u2B00-\u2BFF]/gu;
const TRAILING_PUNCTUATION = /[\s,;:.\-–—]+$/;

export function sanitizeCitizenReply(raw: string): string {
  return raw
    .replace(LINK_PATTERN, "$1")
    .replace(MARKDOWN_PATTERN, "")
    .replace(BULLET_PATTERN, "$1")
    .replace(EMOJI_PATTERN, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function capReplyWords(
  text: string,
  maxWords: number = MAX_CITIZEN_REPLY_WORDS
): string {
  const words = text.split(" ").filter(Boolean);
  if (words.length <= maxWords) {
    return text;
  }

  const capped = words.slice(0, maxWords).join(" ");
  const lastSentenceEnd = Math.max(
    capped.lastIndexOf(". "),
    capped.lastIndexOf("! "),
    capped.lastIndexOf("? ")
  );

  if (lastSentenceEnd >= Math.floor(capped.length * 0.6)) {
    return capped.slice(0, lastSentenceEnd + 1);
  }

  return capped.replace(TRAILING_PUNCTUATION, "").trim();
}

export async function generateCitizenTurn(params: {
  entityName: string;
  tramiteContext: string;
  citizenPersona: string;
  transcript: TranscriptTurn[];
}): Promise<ChatResponse | null> {
  const serverTurnsCount = params.transcript.filter(
    (turn) => turn.role === "server"
  ).length;

  const response = await callGeminiJson({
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

  if (!response) {
    return null;
  }

  const reply = capReplyWords(sanitizeCitizenReply(response.reply));
  if (!reply) {
    return null;
  }

  return {
    reply,
    emotionLevel: response.emotionLevel,
    shouldWrapUp:
      serverTurnsCount >= MIN_SERVER_TURNS_FOR_WRAP_UP && response.shouldWrapUp,
  };
}
