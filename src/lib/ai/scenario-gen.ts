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

const ValidGeneratedDraftSchema = GeneratedDraftBodySchema.extend({
  valid: z.literal(true),
});

const RejectedGeneratedDraftSchema = z.object({
  valid: z.literal(false),
  reason: z.string().trim().min(10).max(240),
});

export const StrictScenarioGenerationSchema = z.discriminatedUnion("valid", [
  ValidGeneratedDraftSchema,
  RejectedGeneratedDraftSchema,
]);

export type ScenarioGenerationResult =
  | {
      readonly status: "generated";
      readonly draft: Omit<ScenarioDraft, "sourceUrl" | "sourceMode">;
    }
  | { readonly status: "rejected"; readonly reason: string }
  | { readonly status: "unavailable" };

/**
 * Propiedad de Juan Manuel (#6): transforma contenido oficial (Firecrawl o texto)
 * en un borrador editable de micro-práctica con exactamente 3 puntos de protocolo.
 */
export async function generateScenarioDraft(params: {
  entityName: string;
  sourceContent: string;
  enforceTextCoherence?: boolean;
}): Promise<ScenarioGenerationResult> {
  if (params.enforceTextCoherence) {
    const strictResult = await callGeminiJson({
      systemInstruction:
        "Eres diseñador instruccional de Cuidadores de la Confianza (Alcaldía Mayor de Bogotá). Valida coherencia y pertinencia antes de generar. Responde únicamente en JSON válido.",
      userPrompt: buildScenarioGeneratorPrompt({
        entityName: params.entityName,
        sourceContent: params.sourceContent,
        enforceTextCoherence: true,
      }),
      schema: StrictScenarioGenerationSchema,
      temperature: 0.2,
    });

    if (!strictResult) {
      return { status: "unavailable" };
    }
    if (!strictResult.valid) {
      return { status: "rejected", reason: strictResult.reason };
    }

    return {
      status: "generated",
      draft: {
        title: strictResult.title,
        tramiteContext: strictResult.tramiteContext,
        citizenPersona: strictResult.citizenPersona,
        initialMessage: strictResult.initialMessage,
        protocolPoints: strictResult.protocolPoints,
      },
    };
  }

  const draft = await callGeminiJson({
    systemInstruction:
      "Eres diseñador instruccional de Cuidadores de la Confianza (Alcaldía Mayor de Bogotá). Responde únicamente en JSON válido.",
    userPrompt: buildScenarioGeneratorPrompt({
      entityName: params.entityName,
      sourceContent: params.sourceContent,
    }),
    schema: GeneratedDraftBodySchema,
    temperature: 0.35,
  });

  if (!draft) {
    return { status: "unavailable" };
  }

  return { status: "generated", draft };
}
