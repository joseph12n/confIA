import type { CompetencyKey, CompetencyScores } from "@/lib/schemas";

/**
 * Umbral binario oficial para activar alertas de riesgo en evaluación calibrada.
 */
export const ALERT_THRESHOLD = 0.6;

/**
 * Puntaje mínimo exigido para superar un nivel del roadmap formativo (escala 1.0–10.0).
 */
export const PASSING_SCORE = 8.0;
export const MAX_SCORE = 10.0;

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

/**
 * Pilares oficiales de habilidades (issue #38), según los tipos de habilidad de
 * docs/insumos-hackaton-govtech.md §1.2: socioemocionales, técnicas y estratégicas.
 *
 * Cada competencia pertenece a un solo pilar. "Estratégicas" no tiene ninguna
 * competencia medida todavía (resolución en primera instancia, lectura del contexto
 * diferencial): se declara sin medir en vez de inventar un puntaje (AGENTS.md, regla
 * de oro). Cuando el evaluador mida una competencia estratégica, basta agregarla aquí.
 */
export type PillarKey = "emotional" | "technical" | "strategic";

export const PILLAR_KEYS: readonly PillarKey[] = ["emotional", "technical", "strategic"];

export const PILLARS: Record<
  PillarKey,
  { label: string; description: string; competencies: readonly CompetencyKey[] }
> = {
  emotional: {
    label: "Habilidades emocionales",
    description: "Trato digno, empatía y manejo de la tensión con el ciudadano.",
    competencies: ["empathy", "deescalation"],
  },
  technical: {
    label: "Habilidades técnicas",
    description: "Lenguaje claro, protocolo del Manual v3 y ruta con confirmación P2.9.",
    competencies: ["clarity", "resolution"],
  },
  strategic: {
    label: "Habilidades estratégicas",
    description:
      "Resolución en primera instancia sin ping-pong y lectura del contexto diferencial. Aún no se mide.",
    competencies: [],
  },
};

/**
 * Puntaje de cada pilar: promedio de sus competencias, en la misma escala de
 * entrada y redondeado a un decimal, como `computeOverallScore`.
 * Un pilar sin competencias medidas devuelve `null`: la UI debe mostrar "Aún no se
 * mide", nunca 0.
 */
export function computePillarScores(
  scores: CompetencyScores
): Record<PillarKey, number | null> {
  const result = {} as Record<PillarKey, number | null>;
  for (const key of PILLAR_KEYS) {
    const competencies = PILLARS[key].competencies;
    if (competencies.length === 0) {
      result[key] = null;
      continue;
    }
    const sum = competencies.reduce((acc, c) => acc + scores[c], 0);
    result[key] = Math.round((sum / competencies.length) * 10) / 10;
  }
  return result;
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
