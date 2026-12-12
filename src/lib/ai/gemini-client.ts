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
        continue;
      }

      const data = (await response.json()) as GeminiGenerateContentResponse;
      const rawText =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? "")
          .join("") ?? "";

      if (!rawText) {
        continue;
      }

      return parseJsonSafe(rawText, params.schema);
    } catch {
      // Reintenta una sola vez ante timeout, JSON malformado o error Zod.
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}
