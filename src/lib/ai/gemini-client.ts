import type { ZodSchema } from "zod";

const GEMINI_TIMEOUT_MS = 12_000;

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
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

/**
 * Cliente único para Google Gemini API (JSON estricto + Zod + máximo 1 reintento).
 * Retorna `null` si `GEMINI_API_KEY` no está configurada o si fallan ambos intentos,
 * permitiendo degradación limpia hacia mocks/fallbacks.
 * Solo se reintenta ante errores transitorios; un 4xx es permanente y devuelve `null`
 * de inmediato para no gastar el presupuesto de tiempo del request.
 */
export async function callGeminiJson<T>(params: {
  systemInstruction: string;
  userPrompt: string;
  schema: ZodSchema<T>;
  temperature?: number;
}): Promise<T | null> {
  if (!isGeminiConfigured()) {
    return null;
  }

  const apiKey = process.env.GEMINI_API_KEY!.trim();
  const model = getGeminiModel();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: params.systemInstruction }],
          },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text:
                    attempt === 0
                      ? params.userPrompt
                      : `${params.userPrompt}\n\nIMPORTANTE: Devuelve ÚNICAMENTE un objeto JSON válido que cumpla exactamente el esquema solicitado.`,
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: params.temperature ?? 0.3,
          },
        }),
      });

      if (!response.ok) {
        if (!isRetryableStatus(response.status)) {
          // 400/401/403/404: el segundo intento fallaría igual.
          console.error(
            `[gemini-client] HTTP ${response.status}: error permanente, no se reintenta.`
          );
          return null;
        }
        console.error(
          `[gemini-client] HTTP ${response.status}: error transitorio (intento ${attempt + 1}/2).`
        );
        continue;
      }

      const data = (await response.json()) as GeminiGenerateContentResponse;
      const rawText =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? "")
          .join("") ?? "";

      if (!rawText) {
        console.error(
          `[gemini-client] Respuesta sin texto en el intento ${attempt + 1}/2.`
        );
        continue;
      }

      return parseJsonSafe(rawText, params.schema);
    } catch (err) {
      // El abort lo decide la señal, no el tipo de error que lance `fetch`.
      const cause = controller.signal.aborted
        ? `timeout de ${GEMINI_TIMEOUT_MS / 1000}s`
        : describeFailure(err);
      console.error(`[gemini-client] Intento ${attempt + 1}/2 falló: ${cause}`);
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}
