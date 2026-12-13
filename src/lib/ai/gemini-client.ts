import type { ZodSchema } from "zod";

const GEMINI_TIMEOUT_MS = 12_000;

/** Tope de tokens de salida por llamada: acota generaciones largas. */
const DEFAULT_MAX_OUTPUT_TOKENS = 800;

/** Presupuesto de tokens por proceso; al agotarse se degrada a mock. */
const DEFAULT_TOKEN_BUDGET = 50_000;

let tokensUsed = 0;
let budgetWarningLogged = false;

function positiveNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Presupuesto de tokens configurado (`GEMINI_TOKEN_BUDGET`), 50k por defecto. */
export function getGeminiTokenBudget(): number {
  return positiveNumber(process.env.GEMINI_TOKEN_BUDGET, DEFAULT_TOKEN_BUDGET);
}

/** Tokens consumidos en este proceso, para logs y reportes de estado. */
export function getGeminiTokensUsed(): number {
  return tokensUsed;
}

/** Reinicia el contador; pensado para pruebas. */
export function resetGeminiTokenCounter(): void {
  tokensUsed = 0;
  budgetWarningLogged = false;
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
}

export function isGeminiConfigured(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0
  );
}

/**
 * Limpia code fences Markdown, recorta al bloque JSON `{...}` y valida con Zod.
 */
export function parseJsonSafe<T>(raw: string, schema: ZodSchema<T>): T {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("La respuesta de Gemini no contiene un objeto JSON válido.");
  }

  const slice = cleaned.slice(firstBrace, lastBrace + 1);
  const parsed: unknown = JSON.parse(slice);
  return schema.parse(parsed);
}

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
}

/**
 * Errores transitorios que sí valen el reintento único: cuota por minuto (429) y
 * caídas o saturación del proveedor (5xx). Un 4xx no cambia entre intentos.
 */
function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

/**
 * Describe la causa de un fallo para los logs, sin exponer prompts, transcripciones
 * ni contenido del ciudadano.
 */
function describeFailure(err: unknown): string {
  const compact = (text: string): string => text.replace(/\s+/g, " ").slice(0, 200);
  if (err instanceof Error) {
    if (err.name === "AbortError") {
      return `timeout de ${GEMINI_TIMEOUT_MS / 1000}s`;
    }
    return `${err.name}: ${compact(err.message)}`;
  }
  return compact(String(err));
}

function logAttempt(attempt: number, reason: string): void {
  console.error(`[gemini-client] Intento ${attempt + 1}/2 falló: ${reason}`);
}

/** Resultado de un intento: seguir, reintentar, o detenerse sin más intentos. */
type AttemptOutcome =
  | { status: "success"; text: string; totalTokens: number }
  | { status: "retry"; reason: string }
  | { status: "stop"; reason: string };

function extractText(data: GeminiGenerateContentResponse): string {
  return (
    data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("") ?? ""
  );
}

export interface GeminiInlineData {
  mimeType: string;
  data: string;
}

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

/**
 * Un intento completo contra Gemini. No lanza: traduce cualquier fallo a un
 * resultado, para que quien orquesta decida si reintenta o se detiene.
 */
async function requestOnce(params: {
  url: string;
  apiKey: string;
  systemInstruction: string;
  userPrompt: string;
  inlineData?: GeminiInlineData;
  temperature: number;
  isRetry: boolean;
}): Promise<AttemptOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  const userParts: GeminiPart[] = [
    {
      text: params.isRetry
        ? `${params.userPrompt}\n\nIMPORTANTE: Devuelve ÚNICAMENTE un objeto JSON válido que cumpla exactamente el esquema solicitado.`
        : params.userPrompt,
    },
  ];
  if (params.inlineData) {
    userParts.push({ inlineData: params.inlineData });
  }

  try {
    const response = await fetch(params.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": params.apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: params.systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts: userParts,
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: params.temperature,
          maxOutputTokens: positiveNumber(
            process.env.GEMINI_MAX_OUTPUT_TOKENS,
            DEFAULT_MAX_OUTPUT_TOKENS
          ),
        },
      }),
    });

    if (!response.ok) {
      const kind: "retry" | "stop" = isRetryableStatus(response.status)
        ? "retry"
        : "stop";
      return {
        status: kind,
        reason:
          kind === "retry"
            ? `HTTP ${response.status}: error transitorio`
            : `HTTP ${response.status}: error permanente, no se reintenta`,
      };
    }

    const data = (await response.json()) as GeminiGenerateContentResponse;
    const text = extractText(data);
    if (!text) {
      return { status: "retry", reason: "respuesta sin texto" };
    }
    return {
      status: "success",
      text,
      totalTokens: data.usageMetadata?.totalTokenCount ?? 0,
    };
  } catch (err) {
    // El abort lo decide la señal, no el tipo de error que lance `fetch`.
    const reason = controller.signal.aborted
      ? `timeout de ${GEMINI_TIMEOUT_MS / 1000}s`
      : describeFailure(err);
    return { status: "retry", reason };
  } finally {
    clearTimeout(timer);
  }
}

async function executeGeminiJson<T>(params: {
  systemInstruction: string;
  userPrompt: string;
  inlineData?: GeminiInlineData;
  schema: ZodSchema<T>;
  temperature?: number;
}): Promise<T | null> {
  if (!isGeminiConfigured()) {
    return null;
  }

  const budget = getGeminiTokenBudget();
  if (tokensUsed >= budget) {
    if (!budgetWarningLogged) {
      console.error(
        `[gemini-client] Presupuesto agotado (${tokensUsed}/${budget} tokens): se degrada a mock hasta reiniciar el proceso.`
      );
      budgetWarningLogged = true;
    }
    return null;
  }

  const apiKey = process.env.GEMINI_API_KEY!.trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    getGeminiModel()
  )}:generateContent`;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const outcome = await requestOnce({
      url,
      apiKey,
      systemInstruction: params.systemInstruction,
      userPrompt: params.userPrompt,
      inlineData: params.inlineData,
      temperature: params.temperature ?? 0.3,
      isRetry: attempt > 0,
    });

    if (outcome.status === "stop") {
      logAttempt(attempt, outcome.reason);
      return null;
    }

    if (outcome.status === "retry") {
      logAttempt(attempt, outcome.reason);
      continue;
    }

    tokensUsed += outcome.totalTokens;
    console.error(
      `[gemini-usage] +${outcome.totalTokens} tokens (acumulado ${tokensUsed}/${budget})`
    );

    try {
      return parseJsonSafe(outcome.text, params.schema);
    } catch (err) {
      logAttempt(attempt, describeFailure(err));
    }
  }

  return null;
}

/**
 * Cliente único para Google Gemini API (JSON estricto + Zod + máximo 1 reintento).
 * Retorna `null` si `GEMINI_API_KEY` no está configurada o si fallan ambos intentos,
 * permitiendo degradación limpia hacia mocks/fallbacks.
 */
export async function callGeminiJson<T>(params: {
  systemInstruction: string;
  userPrompt: string;
  schema: ZodSchema<T>;
  temperature?: number;
}): Promise<T | null> {
  return executeGeminiJson(params);
}

/**
 * Variante multimodal efímera (audio/imagen en memoria) sobre el mismo cliente,
 * presupuesto de tokens y esquema Zod estricto.
 */
export async function callGeminiMultimodalJson<T>(params: {
  systemInstruction: string;
  userPrompt: string;
  inlineData: GeminiInlineData;
  schema: ZodSchema<T>;
  temperature?: number;
}): Promise<T | null> {
  return executeGeminiJson(params);
}
