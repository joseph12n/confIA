import { NextResponse } from "next/server";
import { z } from "zod";
import { guardApi } from "@/lib/auth/require";
import {
  callGeminiMultimodalJson,
  isGeminiConfigured,
} from "@/lib/ai/gemini-client";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const NO_STORE = { "Cache-Control": "no-store" } as const;

const TranscribeRequestSchema = z.object({
  audioBase64: z.string().min(32).max(3_000_000),
  mimeType: z.enum([
    "audio/webm",
    "audio/webm;codecs=opus",
    "audio/ogg",
    "audio/ogg;codecs=opus",
    "audio/mp4",
    "audio/wav",
  ]),
});

const TranscribeResultSchema = z.object({
  transcript: z.string().max(1500),
});

/**
 * Transcripción efímera de respaldo en español de Colombia (Ley 1581: no guarda
 * ni registra el audio). Se activa en el cliente cuando Web Speech API falla o
 * el navegador no soporta dictado nativo.
 */
export async function POST(req: Request) {
  const guard = await guardApi();
  if (!guard.ok) return guard.response;

  if (!isGeminiConfigured()) {
    return NextResponse.json(
      { error: "Transcripción de voz en servidor no disponible sin GEMINI_API_KEY." },
      { status: 503, headers: NO_STORE }
    );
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

  const parsed = TranscribeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Audio inválido o demasiado extenso." },
      { status: 400, headers: NO_STORE }
    );
  }

  const baseMimeType = parsed.data.mimeType.split(";")[0];

  const result = await callGeminiMultimodalJson({
    systemInstruction:
      'Transcribe literalmente en español de Colombia lo que dice la persona servidora pública en el audio. Si solo hay silencio o ruido sin palabras claras, devuelve {"transcript": ""}. Nunca inventes frases ni agregues explicaciones. Devuelve ÚNICAMENTE JSON válido: {"transcript": "..."}.',
    userPrompt: "Transcribe este audio de ventanilla de atención ciudadana.",
    inlineData: {
      mimeType: baseMimeType,
      data: parsed.data.audioBase64,
    },
    schema: TranscribeResultSchema,
    temperature: 0.1,
  });

  if (!result) {
    return NextResponse.json(
      { error: "No pudimos transcribir el audio. Puedes escribir tu respuesta." },
      { status: 502, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    { transcript: result.transcript.trim() },
    { status: 200, headers: NO_STORE }
  );
}
