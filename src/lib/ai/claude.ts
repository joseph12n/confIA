import { z, type ZodSchema } from "zod";
import type {
  ChatResponse,
  CoachFeedback,
  ScenarioDraft,
  TranscriptTurn,
} from "@/lib/schemas";

export function getClaudeModel(): string {
  return process.env.CLAUDE_MODEL?.trim() || "claude-3-5-haiku-latest";
}

export function isClaudeConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY.trim().length > 0);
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
    throw new Error("La respuesta del modelo no contiene un objeto JSON válido.");
  }

  const slice = cleaned.slice(firstBrace, lastBrace + 1);
  const parsed: unknown = JSON.parse(slice);
  return schema.parse(parsed);
}

export const RawClaudeEvaluatorSchema = z.object({
  rawScores: z.object({
    empathy: z.number().min(0).max(4),
    clarity: z.number().min(0).max(4),
    deescalation: z.number().min(0).max(4),
    resolution: z.number().min(0).max(4),
  }),
  defensiveToneProb: z.number().min(0).max(1),
  noClearRouteProb: z.number().min(0).max(1),
});
export type RawClaudeEvaluatorResult = z.infer<typeof RawClaudeEvaluatorSchema>;

/**
 * Stub Hora 0-1 (Issue Juan Manuel): conectar con Anthropic Messages API (`CLAUDE_MODEL`)
 * usando Tool Use forzado o `parseJsonSafe()` con 1 reintento.
 */
export async function generateCitizenTurn(params: {
  entityName: string;
  tramiteContext: string;
  citizenPersona: string;
  transcript: TranscriptTurn[];
}): Promise<ChatResponse | null> {
  void params;
  if (!isClaudeConfigured()) return null;
  return null;
}

/**
 * Stub Hora 0-1 (Issue Juan Felipe): conectar Evaluador Calibrado con Claude Haiku (JSON estricto).
 */
export async function evaluateWithClaude(params: {
  entityName: string;
  protocolPoints: string[];
  transcript: TranscriptTurn[];
}): Promise<RawClaudeEvaluatorResult | null> {
  void params;
  if (!isClaudeConfigured()) return null;
  return null;
}

/**
 * Stub Hora 0-1 (Issue Juan Felipe): conectar Coach Comparativo con Claude Haiku.
 */
export async function generateCoachFeedback(params: {
  entityName: string;
  protocolPoints: string[];
  transcript: TranscriptTurn[];
}): Promise<CoachFeedback | null> {
  void params;
  if (!isClaudeConfigured()) return null;
  return null;
}

/**
 * Stub Hora 0-1 (Issue Juan Manuel): conectar generador de escenarios con Claude Haiku.
 */
export async function generateScenarioDraft(params: {
  entityName: string;
  sourceContent: string;
  sourceUrl?: string | null;
}): Promise<Omit<ScenarioDraft, "sourceUrl" | "sourceMode"> | null> {
  void params;
  if (!isClaudeConfigured()) return null;
  return null;
}
