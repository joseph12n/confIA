import type { TranscriptTurn } from "@/lib/schemas";
import { TYPESAFE_RUBRIC } from "@/lib/prompts";

export interface TypeSafeEvaluationResult {
  rawScores: {
    empathy: number;
    clarity: number;
    deescalation: number;
    resolution: number;
  };
  defensiveToneProb: number;
  noClearRouteProb: number;
}

export function isTypeSafeConfigured(): boolean {
  return Boolean(
    process.env.TYPESAFE_API_KEY?.trim() && process.env.TYPESAFE_API_URL?.trim()
  );
}

/**
 * Stub Hora 0-1 (Issue Juan Felipe): conectar contra `TYPESAFE_API_URL` (Jev)
 * usando `TYPESAFE_RUBRIC.scoreQuestions` (4) y `TYPESAFE_RUBRIC.noulQuestions` (2).
 * Si no está configurado o falla, retorna null para activar el fallback transparente a Claude.
 */
export async function evaluateWithTypeSafe(params: {
  entityName: string;
  protocolPoints: string[];
  transcript: TranscriptTurn[];
}): Promise<TypeSafeEvaluationResult | null> {
  void params;
  if (!isTypeSafeConfigured()) {
    return null;
  }

  // Referencia explícita para evitar unused import antes de la integración en Hora 2.
  void TYPESAFE_RUBRIC;
  return null;
}
