import { z } from "zod";
import { callGeminiJson } from "@/lib/ai/gemini-client";
import { buildScenarioGeneratorPrompt } from "@/lib/prompts";
import type { ScenarioDraft } from "@/lib/schemas";

const GeneratedDraftBodySchema = z.object({
  title: z.string().min(3).max(120),
  tramiteContext: z.string().min(10).max(1000),
  citizenPersona: z.string().min(5).max(500),
  initialMessage: z.string().min(5).max(500),
  protocolPoints: z.array(z.string().min(3)).length(3),
});

/**
 * Propiedad de Juan Manuel (#6): transforma contenido oficial (Firecrawl o texto)
 * en un borrador editable de micro-práctica con exactamente 3 puntos de protocolo.
 */
export async function generateScenarioDraft(params: {
  entityName: string;
  sourceContent: string;
}): Promise<Omit<ScenarioDraft, "sourceUrl" | "sourceMode"> | null> {
  return callGeminiJson({
    systemInstruction:
      "Eres diseñador instruccional de Cuidadores de la Confianza (Alcaldía Mayor de Bogotá). Responde únicamente en JSON válido.",
    userPrompt: buildScenarioGeneratorPrompt({
      entityName: params.entityName,
      sourceContent: params.sourceContent,
    }),
    schema: GeneratedDraftBodySchema,
    temperature: 0.35,
  });
}
