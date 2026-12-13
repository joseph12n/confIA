import { NextResponse } from "next/server";
import { z } from "zod";
import { guardApi } from "@/lib/auth/require";
import { synthesizeCitizenSpeech } from "@/lib/ai/tts";
import { EmotionLevelSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const NO_STORE = { "Cache-Control": "no-store" } as const;

const TtsRequestSchema = z.object({
  text: z.string().trim().min(1).max(600),
  citizenPersona: z.string().max(300).optional(),
  emotionLevel: EmotionLevelSchema.optional(),
});

/**
 * Síntesis efímera de voz humana bogotana mediante Gemini TTS (Ley 1581:
 * cero almacenamiento en base ni en disco). Devuelve `204` cuando falta la API
 * key o falla el modelo para que el cliente use Web Speech API como respaldo.
 */
export async function POST(req: Request) {
  const guard = await guardApi();
  if (!guard.ok) return guard.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Cuerpo JSON inválido." },
      { status: 400, headers: NO_STORE }
    );
  }

  const parsed = TtsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Texto inválido para síntesis de voz." },
      { status: 400, headers: NO_STORE }
    );
  }

  const result = await synthesizeCitizenSpeech({
    text: parsed.data.text,
    citizenPersona: parsed.data.citizenPersona,
    emotionLevel: parsed.data.emotionLevel,
  });

  if (!result) {
    return new NextResponse(null, { status: 204, headers: NO_STORE });
  }

  return new NextResponse(new Uint8Array(result.audio), {
    status: 200,
    headers: {
      "Content-Type": result.mimeType,
      "Cache-Control": "no-store",
      "X-ConfIA-TTS-Voice": result.voiceName,
      "X-ConfIA-TTS-Model": result.model,
    },
  });
}
