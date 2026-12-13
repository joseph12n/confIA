import { NextResponse } from "next/server";
import { z } from "zod";
import {
  callGeminiMultimodalJson,
  isGeminiConfigured,
} from "@/lib/ai/gemini-client";
import { NON_VERBAL_ACTION_IDS } from "@/lib/non-verbal";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const NO_STORE = { "Cache-Control": "no-store" } as const;

const GestureRequestSchema = z.object({
  frameBase64: z.string().min(32).max(1_000_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

const GestureResultSchema = z.object({
  nonVerbalAction: z.enum(NON_VERBAL_ACTION_IDS).nullable(),
  expressionLabel: z.string().min(1).max(60),
  observation: z.string().max(180),
});

const FALLBACK_GESTURE = {
  nonVerbalAction: null,
  expressionLabel: "Cámara activa",
  observation: "",
} as const;

/**
 * Lectura conductual efímera de un cuadro de cámara (Ley 1581: cero biometría,
 * cero almacenamiento en disco/BD y cero identificación de personas).
 */
export async function POST(req: Request) {
  if (!isGeminiConfigured()) {
    return NextResponse.json(FALLBACK_GESTURE, { status: 200, headers: NO_STORE });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Cuerpo JSON inválido." },
      { status: 400, headers: NO_STORE }
    );
  }

  const parsed = GestureRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Imagen inválida para análisis conductual." },
      { status: 400, headers: NO_STORE }
    );
  }

  const result = await callGeminiMultimodalJson({
    systemInstruction: `Observas únicamente lenguaje corporal y expresión general en vivo (NO identifiques personas ni emitas juicios biométricos).
Clasifica la actitud observable en una de estas acciones o null si no se distingue:
- "open_posture_eye_contact": postura abierta, mirada hacia cámara y disposición atenta.
- "calm_tone_offer_seat": expresión serena, gesto acogedor o relajado.
- "point_steps_written_guide": gesto explicativo con manos o apoyo visual.
- "rushed_gesture_look_screen": mirada desviada, gesto impaciente, tenso o distraído.
Devuelve ÚNICAMENTE JSON válido:
{ "nonVerbalAction": "open_posture_eye_contact | calm_tone_offer_seat | point_steps_written_guide | rushed_gesture_look_screen | null", "expressionLabel": "ej. Serena y atenta (máx 4 palabras)", "observation": "Frase breve y respetuosa (máx 18 palabras)" }`,
    userPrompt:
      "Describe brevemente la postura, contacto visual y calma aparente en este momento.",
    inlineData: {
      mimeType: parsed.data.mimeType,
      data: parsed.data.frameBase64,
    },
    schema: GestureResultSchema,
    temperature: 0.2,
  });

  return NextResponse.json(result ?? FALLBACK_GESTURE, {
    status: 200,
    headers: NO_STORE,
  });
}
