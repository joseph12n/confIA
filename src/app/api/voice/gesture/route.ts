import { NextResponse } from "next/server";
import { z } from "zod";
import { guardApi } from "@/lib/auth/require";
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
  visualContext: z.string().max(180),
  presenceScore: z.number().int().min(0).max(4).nullable(),
});

const FALLBACK_GESTURE = {
  nonVerbalAction: null,
  expressionLabel: "Cámara activa",
  observation: "",
  visualContext: "",
  presenceScore: null,
} as const;

/**
 * Lectura conductual efímera de un cuadro de cámara (Ley 1581: cero biometría,
 * cero almacenamiento en disco/BD y cero identificación de personas).
 */
export async function POST(req: Request) {
  const guard = await guardApi();
  if (!guard.ok) return guard.response;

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
    systemInstruction: `Observas únicamente lenguaje corporal, presencia en ventanilla y contexto visual general en vivo (Ley 1581: PROHIBIDO identificar personas, estimar edad/etnia o hacer biometría o juicios personales).
Clasifica la actitud observable en una de estas acciones o null si no se distingue persona en el encuadre:
- "open_posture_eye_contact": postura abierta o erguida, mirada hacia cámara y disposición atenta.
- "calm_tone_offer_seat": expresión serena, gesto acogedor o relajado.
- "point_steps_written_guide": gesto explicativo con manos o apoyo visual.
- "rushed_gesture_look_screen": mirada desviada, gesto impaciente, tenso o distraído.
Califica "presenceScore" entero 0..4 según comunicación no verbal observable:
0 = evita cámara, gesto tenso/impaciente o desatento; 2 = neutral correcto; 3 = atento, mirando a cámara con postura abierta; 4 = postura abierta y serena, contacto visual sostenido y gestualidad clara.
Si la imagen está oscura o no se distingue a la persona, responde nonVerbalAction: null, presenceScore: null, expressionLabel: "Encuadre no visible", observation: "Acércate o mejora la iluminación para leer gestos.", visualContext: "".
En "visualContext", resume en 1 frase breve detalles objetivos visibles que percibiría un ciudadano frente a frente en ventanilla (ej. postura, dirección de la mirada, gesto de manos o prenda general visible como chaqueta/camiseta o gafas si se ven con claridad).
Devuelve ÚNICAMENTE JSON válido:
{ "nonVerbalAction": "open_posture_eye_contact | calm_tone_offer_seat | point_steps_written_guide | rushed_gesture_look_screen | null", "expressionLabel": "ej. Serena y atenta (máx 4 palabras)", "observation": "Frase breve y respetuosa (máx 18 palabras)", "visualContext": "Frase corta objetiva del encuadre (máx 20 palabras)", "presenceScore": 3 }`,
    userPrompt:
      "Describe brevemente la postura, contacto visual, gestualidad y apariencia general visible frente a ventanilla en este momento.",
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
