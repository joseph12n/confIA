import { isGeminiConfigured } from "@/lib/ai/gemini-client";
import type { EmotionLevel } from "@/lib/schemas";

const PRIMARY_TTS_MODEL = "gemini-3.8-flash-lite-tts";
const FALLBACK_TTS_MODEL = "gemini-3.1-flash-tts-preview";
const TTS_TIMEOUT_MS = 10_000;

const FEMALE_PERSONA_PATTERN =
  /\b(doña|señora|madre|mamá|mujer|cuidadora|vendedora|usuaria|ciudadana|marta|maría|carmen|rosa|clara|lucía|ana|camila|luisa|andrea)\b/i;
const MALE_PERSONA_PATTERN =
  /\b(don|señor|padre|papá|hombre|pensionado|joven|comerciante|usuario|ciudadano|álvaro|alvaro|carlos|josé|jose|luis|pedro|jorge|roberto)\b/i;

const BRACKET_STAGE_PATTERN = /\[[^\]]{1,120}\]/g;
const ASTERISK_STAGE_PATTERN = /\*[^*\n]{1,120}\*/g;
const UNDERSCORE_STAGE_PATTERN = /(^|\s)_[^_\n]{1,120}_(?=\s|[.,;!?]|$)/g;
const PAREN_CUE_PATTERN = /\([^()]{1,120}\)/g;
const LOOSE_MARKDOWN_PATTERN = /[`*_#]+/g;

const STAGE_CUE_STEMS = [
  "suspir",
  "gesto",
  "mirada",
  "tono",
  "golpe",
  "brazo",
  "voz",
  "pausa",
  "sonr",
  "frunc",
  "ceño",
  "silencio",
  "lenguaje",
  "inclin",
  "asient",
  "muestra",
  "cruza",
  "alza",
  "levant",
  "mano",
  "cabeza",
  "rostro",
  "hombro",
  "niega",
  "enoj",
  "molest",
  "frustra",
  "respira",
  "colombian",
  "actuand",
] as const;

export function stripParentheticalStageCues(text: string): string {
  return text.replace(PAREN_CUE_PATTERN, (match) => {
    const lower = match.toLowerCase();
    return STAGE_CUE_STEMS.some((stem) => lower.includes(stem)) ? " " : match;
  });
}

interface GeminiTtsInlineData {
  mimeType?: string;
  data?: string;
}

interface GeminiTtsResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        inlineData?: GeminiTtsInlineData;
      }>;
    };
  }>;
}

export interface SynthesizedSpeech {
  audio: Buffer;
  mimeType: string;
  voiceName: string;
  model: string;
}

/**
 * Construye un encabezado RIFF/WAV estándar (44 bytes) para PCM lineal de 16 bits.
 */
export function buildWavFromPcm16(
  pcm: Buffer,
  sampleRate = 24_000,
  channels = 1
): Buffer {
  const bitsPerSample = 16;
  const byteRate = sampleRate * channels * (bitsPerSample / 8);
  const blockAlign = channels * (bitsPerSample / 8);
  const header = Buffer.alloc(44);

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]);
}

/** Elige una voz cálida coherente con el perfil del ciudadano. */
export function selectCitizenVoice(citizenPersona?: string): string {
  const text = (citizenPersona ?? "").trim();
  if (!text) return "Aoede";
  if (FEMALE_PERSONA_PATTERN.test(text) && !/\bdon\b/i.test(text)) {
    return "Aoede";
  }
  if (MALE_PERSONA_PATTERN.test(text)) {
    return "Orus";
  }
  return "Aoede";
}

/**
 * Limpia acotaciones escénicas, gesticulaciones narradas (`[...]`, `*...*`, `(...)`)
 * y símbolos Markdown para que el TTS lea únicamente lo que responde la persona.
 */
export function cleanSpeechText(rawText: string): string {
  const withoutBrackets = rawText
    .replace(BRACKET_STAGE_PATTERN, " ")
    .replace(ASTERISK_STAGE_PATTERN, " ")
    .replace(UNDERSCORE_STAGE_PATTERN, "$1 ");

  return stripParentheticalStageCues(withoutBrackets)
    .replace(LOOSE_MARKDOWN_PATTERN, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Devuelve únicamente el texto limpio hablado por el ciudadano, sin instrucciones meta. */
export function buildTtsStylePrompt(text: string): string {
  return cleanSpeechText(text);
}

function parseSampleRateFromMime(mimeType: string): number {
  const match = /rate=(\d+)/i.exec(mimeType);
  const parsed = match ? Number(match[1]) : 24_000;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 24_000;
}

function parseChannelsFromMime(mimeType: string): number {
  const match = /channels=(\d+)/i.exec(mimeType);
  const parsed = match ? Number(match[1]) : 1;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function normalizeAudioPayload(inlineData: GeminiTtsInlineData): {
  audio: Buffer;
  mimeType: string;
} | null {
  if (!inlineData.data) return null;
  const rawBuffer = Buffer.from(inlineData.data, "base64");
  if (rawBuffer.length === 0) return null;

  const mime = (inlineData.mimeType ?? "audio/wav").toLowerCase();
  if (mime.includes("wav")) {
    return { audio: rawBuffer, mimeType: "audio/wav" };
  }
  if (mime.includes("l16") || mime.includes("pcm")) {
    const sampleRate = parseSampleRateFromMime(mime);
    const channels = parseChannelsFromMime(mime);
    return {
      audio: buildWavFromPcm16(rawBuffer, sampleRate, channels),
      mimeType: "audio/wav",
    };
  }
  return { audio: rawBuffer, mimeType: mime.split(";")[0] || "audio/wav" };
}

async function requestGeminiTtsModel(params: {
  model: string;
  apiKey: string;
  prompt: string;
  voiceName: string;
}): Promise<{ ok: true; audio: Buffer; mimeType: string } | { ok: false; retryable: boolean }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TTS_TIMEOUT_MS);

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      params.model
    )}:generateContent`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": params.apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: params.prompt }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: params.voiceName },
            },
          },
        },
      }),
    });

    if (!response.ok) {
      return {
        ok: false,
        retryable: response.status === 404 || response.status === 429 || response.status >= 500,
      };
    }

    const payload = (await response.json()) as GeminiTtsResponse;
    const inlineData = payload.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    const normalized = inlineData ? normalizeAudioPayload(inlineData) : null;
    if (!normalized) {
      return { ok: false, retryable: true };
    }
    return { ok: true, ...normalized };
  } catch {
    return { ok: false, retryable: true };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Sintetiza la respuesta del ciudadano con voz natural vía Gemini TTS.
 * Retorna `null` si falta `GEMINI_API_KEY` o si fallan los modelos para que el
 * cliente degrade limpiamente a Web Speech API.
 */
export async function synthesizeCitizenSpeech(params: {
  text: string;
  citizenPersona?: string;
  emotionLevel?: EmotionLevel;
}): Promise<SynthesizedSpeech | null> {
  if (!isGeminiConfigured()) return null;

  const clean = cleanSpeechText(params.text);
  if (!clean) return null;

  const apiKey = process.env.GEMINI_API_KEY!.trim();
  const voiceName = selectCitizenVoice(params.citizenPersona);
  const prompt = clean;
  const primaryModel = process.env.GEMINI_TTS_MODEL?.trim() || PRIMARY_TTS_MODEL;
  const models =
    primaryModel === FALLBACK_TTS_MODEL
      ? [primaryModel]
      : [primaryModel, FALLBACK_TTS_MODEL];

  for (const model of models) {
    const attempt = await requestGeminiTtsModel({ model, apiKey, prompt, voiceName });
    if (attempt.ok) {
      return {
        audio: attempt.audio,
        mimeType: attempt.mimeType,
        voiceName,
        model,
      };
    }
    if (!attempt.retryable) {
      return null;
    }
  }

  return null;
}
