import type { CompetencyKey, CompetencyScores } from "@/lib/schemas";

/**
 * Umbral binario oficial para activar alertas de riesgo en evaluación calibrada.
 */
export const ALERT_THRESHOLD = 0.6;

/**
 * Fórmula única de escalamiento: convierte puntaje calibrado [0..4] a [1.0..10.0].
 * Invariante definida en el plan maestro: Math.round((1 + (raw / 4) * 9) * 10) / 10
 */
export function scaleRawScore(raw: number): number {
  const clamped = Math.min(4, Math.max(0, raw));
  return Math.round((1 + (clamped / 4) * 9) * 10) / 10;
}

export function isAlertActive(probability: number): boolean {
  return probability >= ALERT_THRESHOLD;
}

export function computeOverallScore(scores: CompetencyScores): number {
  const sum =
    scores.empathy +
    scores.clarity +
    scores.deescalation +
    scores.resolution;
  return Math.round((sum / 4) * 10) / 10;
}

export type ScoreBand = "positive" | "intermediate" | "critical";

export function getScoreBand(score: number): ScoreBand {
  if (score >= 7.5) return "positive";
  if (score >= 5.0) return "intermediate";
  return "critical";
}

export const COMPETENCY_META: Record<
  CompetencyKey,
  {
    axis: string;
    label: string;
    shortLabel: string;
    description: string;
    colorHex: string;
  }
> = {
  empathy: {
    axis: "Contener",
    label: "Empatía y trato digno",
    shortLabel: "Empatía",
    description:
      "Valida emociones sin prejuicios y aplica enfoque diferencial e incluyente (Manual v3).",
    colorHex: "#1E3A8A",
  },
  clarity: {
    axis: "Hacer",
    label: "Lenguaje claro e incluyente",
    shortLabel: "Claridad",
    description:
      "Voz activa, palabras cotidianas, sin legalismos ni jerga interna.",
    colorHex: "#059669",
  },
  deescalation: {
    axis: "Reaccionar",
    label: "Manejo de tensión",
    shortLabel: "Desescalamiento",
    description:
      "Contención emocional ante ciudadanos inconformes sin actitud defensiva.",
    colorHex: "#D97706",
  },
  resolution: {
    axis: "Solucionar",
    label: "Orientación y confirmación P2.9",
    shortLabel: "Resolución P2.9",
    description:
      "Entrega ruta concreta y confirma con el ciudadano que la información quedó clara.",
    colorHex: "#0F172A",
  },
};
