import { callGeminiJson } from "@/lib/ai/gemini-client";
import { stripParentheticalStageCues } from "@/lib/ai/tts";
import { buildCitizenPrompt, formatTranscriptText } from "@/lib/prompts";
import {
  ChatResponseSchema,
  MAX_SERVER_TURNS,
  type ChatResponse,
  type ConversationClosureReason,
  type EmotionLevel,
  type TranscriptTurn,
  type TurnQuality,
} from "@/lib/schemas";

const EMOTION_TO_TURN_QUALITY: Record<EmotionLevel, TurnQuality> = {
  low: "assertive",
  medium: "partial",
  high: "friction",
};

const DEFAULT_TURN_CUES: Record<TurnQuality, string> = {
  assertive: "Respuesta clara y empática",
  partial: "Faltó concretar el siguiente paso",
  friction: "Tono tenso: el ciudadano se incomodó",
};

export function resolveTurnQuality(
  explicit: TurnQuality | undefined,
  emotionLevel: EmotionLevel
): TurnQuality {
  return explicit ?? EMOTION_TO_TURN_QUALITY[emotionLevel];
}

export function sanitizeTurnCue(
  rawCue: string | undefined,
  turnQuality: TurnQuality
): string {
  const cleaned = rawCue ? sanitizeCitizenReply(rawCue).slice(0, 100).trim() : "";
  return cleaned.length > 0 ? cleaned : DEFAULT_TURN_CUES[turnQuality];
}

export const MAX_CITIZEN_REPLY_WORDS = 55;
export const MIN_SERVER_TURNS_FOR_ABANDONED = 1;
export const MIN_SERVER_TURNS_FOR_RESOLVED = 2;
export const MIN_SERVER_TURNS_FOR_WRAP_UP = MIN_SERVER_TURNS_FOR_RESOLVED;

const DEFAULT_CITIZEN_REVIEWS: Record<ConversationClosureReason, string> = {
  abandoned:
    "Decidí retirarme de la ventanilla porque el trato fue hostil y no recibí atención respetuosa.",
  resolved:
    "Me atendieron con respeto, en lenguaje claro y confirmando el paso a seguir.",
  max_turns:
    "Se completó el tiempo máximo de la conversación en ventanilla.",
};

function sanitizeCitizenReview(
  rawReview: string | undefined,
  reason: ConversationClosureReason
): string {
  const cleaned = rawReview
    ? sanitizeCitizenReply(rawReview).slice(0, 220).trim()
    : "";
  return cleaned.length >= 5 ? cleaned : DEFAULT_CITIZEN_REVIEWS[reason];
}

const MARKDOWN_PATTERN = /[`*_~#>]+/g;
const BRACKET_STAGE_PATTERN = /\[[^\]]*\]/g;
const ASTERISK_STAGE_PATTERN = /\*[^*\n]{1,120}\*/g;
const BULLET_PATTERN = /(^|\s)[-•]\s+/g;
const EMOJI_PATTERN = /\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}]|\uFE0F|\u200D/gu;
const TRAILING_CHARS = new Set([
  " ",
  "\t",
  "\n",
  ",",
  ";",
  ":",
  ".",
  "-",
  "–",
  "—",
]);

function stripLinkSyntax(text: string): string {
  let output = "";
  let index = 0;

  while (index < text.length) {
    const labelStart = text.indexOf("[", index);
    if (labelStart === -1) {
      return output + text.slice(index);
    }

    const labelEnd = text.indexOf("]", labelStart + 1);
    const urlStart = labelEnd === -1 ? -1 : text.indexOf("(", labelEnd + 1);
    const urlEnd = urlStart === -1 ? -1 : text.indexOf(")", urlStart + 1);
    const isLink = labelEnd !== -1 && urlStart === labelEnd + 1 && urlEnd !== -1;

    if (!isLink) {
      output += text.slice(index, labelStart + 1);
      index = labelStart + 1;
      continue;
    }

    output += text.slice(index, labelStart) + text.slice(labelStart + 1, labelEnd);
    index = urlEnd + 1;
  }

  return output;
}

function stripTrailingPunctuation(text: string): string {
  let end = text.length;
  while (end > 0 && TRAILING_CHARS.has(text[end - 1])) {
    end -= 1;
  }
  return text.slice(0, end);
}

export function sanitizeCitizenReply(raw: string): string {
  const withoutStages = stripLinkSyntax(raw)
    .replace(BRACKET_STAGE_PATTERN, " ")
    .replace(ASTERISK_STAGE_PATTERN, " ");

  return stripParentheticalStageCues(withoutStages)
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

  return stripTrailingPunctuation(capped).trim();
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
    userPrompt: `Turno actual del servidor: ${serverTurnsCount} de ${MAX_SERVER_TURNS}.\nHISTORIAL DE CONVERSACIÓN:\n${formatTranscriptText(
      params.transcript
    )}\n\nResponde ahora como el ciudadano en máximo 1-2 frases directas y habladas (< 45 palabras) en JSON válido.`,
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

  const turnQuality = resolveTurnQuality(
    response.turnQuality,
    response.emotionLevel
  );
  const turnCue = sanitizeTurnCue(response.turnCue, turnQuality);

  const reachedMaxTurns = serverTurnsCount >= MAX_SERVER_TURNS;
  const allowAbandonedEarly =
    serverTurnsCount >= MIN_SERVER_TURNS_FOR_ABANDONED &&
    response.shouldWrapUp &&
    response.closureReason === "abandoned";
  const allowResolvedOrLaterClosure =
    serverTurnsCount >= MIN_SERVER_TURNS_FOR_RESOLVED && response.shouldWrapUp;

  const shouldWrapUp =
    reachedMaxTurns || allowAbandonedEarly || allowResolvedOrLaterClosure;

  let closureReason: ConversationClosureReason | undefined;
  if (shouldWrapUp) {
    if (response.closureReason) {
      closureReason = response.closureReason;
    } else if (response.emotionLevel === "high") {
      closureReason = "abandoned";
    } else if (response.emotionLevel === "low") {
      closureReason = "resolved";
    } else {
      closureReason = reachedMaxTurns ? "max_turns" : "resolved";
    }
  }

  const citizenReview =
    shouldWrapUp && closureReason
      ? sanitizeCitizenReview(response.citizenReview, closureReason)
      : undefined;

  return {
    reply,
    emotionLevel: response.emotionLevel,
    shouldWrapUp,
    turnQuality,
    turnCue,
    ...(closureReason ? { closureReason } : {}),
    ...(citizenReview ? { citizenReview } : {}),
  };
}
