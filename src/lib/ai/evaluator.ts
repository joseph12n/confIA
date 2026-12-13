import { z } from "zod";
import { callGeminiJson } from "@/lib/ai/gemini-client";
import { buildCoachPrompt, buildEvaluatorPrompt } from "@/lib/prompts";
import {
  CoachFeedbackSchema,
  type CitizenReview,
  type CoachFeedback,
  type TranscriptTurn,
} from "@/lib/schemas";

export const RawEvaluatorSchema = z.object({
  rawScores: z.object({
    empathy: z.number().min(0).max(4),
    clarity: z.number().min(0).max(4),
    deescalation: z.number().min(0).max(4),
    resolution: z.number().min(0).max(4),
  }),
  defensiveToneProb: z.number().min(0).max(1),
  noClearRouteProb: z.number().min(0).max(1),
});
export type RawEvaluatorResult = z.infer<typeof RawEvaluatorSchema>;

/**
 * La rúbrica (`src/lib/rubric.ts`) es entera 0..4 y el prompt lo pide, pero el
 * esquema acepta decimales. Se redondea al nivel más cercano para que `scaleRawScore`
 * solo reciba niveles de la rúbrica (1.0 / 3.3 / 5.5 / 7.8 / 10.0).
 */
export function toRubricLevels(result: RawEvaluatorResult): RawEvaluatorResult {
  const toLevel = (value: number) => Math.min(4, Math.max(0, Math.round(value)));
  const { empathy, clarity, deescalation, resolution } = result.rawScores;
  return {
    ...result,
    rawScores: {
      empathy: toLevel(empathy),
      clarity: toLevel(clarity),
      deescalation: toLevel(deescalation),
      resolution: toLevel(resolution),
    },
  };
}

/**
 * Propiedad de Juan Felipe (#9): evaluador cuantitativo calibrado con Gemini
 * (4 competencias 0..4 + 2 probabilidades de alerta), independiente del chat.
 */
export async function evaluateWithGemini(params: {
  entityName: string;
  protocolPoints: string[];
  transcript: TranscriptTurn[];
  citizenReview?: CitizenReview;
}): Promise<RawEvaluatorResult | null> {
  const result = await callGeminiJson({
    systemInstruction:
      "Eres evaluador técnico objetivo del programa Cuidadores de la Confianza (Manual v3, Directiva 010 de 2025). Califica con rigor y devuelve únicamente JSON válido.",
    userPrompt: buildEvaluatorPrompt(params),
    schema: RawEvaluatorSchema,
    temperature: 0.1,
  });
  return result ? toRubricLevels(result) : null;
}

/**
 * Propiedad de Juan Felipe (#10): coach comparativo ejecutado en paralelo con Promise.allSettled.
 */
export async function generateCoachFeedback(params: {
  entityName: string;
  protocolPoints: string[];
  transcript: TranscriptTurn[];
  citizenReview?: CitizenReview;
}): Promise<CoachFeedback | null> {
  return callGeminiJson({
    systemInstruction:
      "Eres coach empático del programa Cuidadores de la Confianza (Alcaldía de Bogotá). Extrae citas textuales reales y devuelve únicamente JSON válido.",
    userPrompt: buildCoachPrompt(params),
    schema: CoachFeedbackSchema,
    temperature: 0.3,
  });
}
